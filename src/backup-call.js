// Two-person fallback. Key agreement and media encoding run on the endpoints.
const bridgeCurve={name:'ECDH',namedCurve:'P-256'}
let bridge=null
function bridgePanel(r,members){
 if(members.length!==2)return ''
 const label=r.backup?'Stop backup':r.peerKey?'Accept backup call':'Use backup call'
 return '<div class="gap">'+btn('roomBackup',icon('headphones',16)+label,r.peerKey?'primary':'soft')+'<small class="block" id="backupStatus" role="status">'+(r.backup?r.peerKey?'Backup · Connecting…':'Waiting for the other person to accept…':r.peerKey?'Your partner requested a backup connection.':'For two people when direct calls fail.')+'</small></div>'
}
function bridgePeer(){
 return room?.members.find(m=>m.call&&m.call!==activeCall)
}
function endBridge(){
 const b=bridge;bridge=null
 if(!b)return
 clearTimeout(b.timer);clearTimeout(b.captureTimer);b.frame=''
 b.processor?.disconnect();b.input?.disconnect()
 if(b.video)b.video.srcObject=null
 for(const s of b.playing)try{s.stop()}catch{}
}
async function toggleBridge(){
 if(room.backup){
  await command('backup',{call:activeCall,pub:''})
  return
 }
 const peer=bridgePeer(),call=activeCall
 if(!peer||!onCall())return
 dialog('Use backup call?',blank('Both people must accept. Daybloom will briefly buffer encrypted audio and camera images on its server. Expect a short delay and up to 8 frames per second. Video quality adapts to your connection and may use more mobile data. Your current mic and camera settings stay in effect.'),()=>{
  sound()
  ;(async()=>{
   if(!localTimer)throw Error('This browser does not support audio playback.')
   const keys=await crypto.subtle.generateKey(bridgeCurve,true,['deriveKey'])
   const pub=b64(await crypto.subtle.exportKey('raw',keys.publicKey))
   if(activeCall!==call||bridgePeer()?.call!==peer.call)return
   endBridge()
   bridge={keys,pub,call,tag:peer.tag,dest:peer.call,playing:new Set(),pcm:[],seq:0,after:0,starting:true}
   try{await command('backup',{call,tag:peer.tag,dest:peer.call,pub,multi:true})}
   catch(e){if(bridge?.pub===pub)endBridge();throw e}
   if(bridge?.pub===pub){bridge.starting=false;syncBridge()}
  })().catch(e=>toast(e.message))
 },'Accept')
}
function syncBridge(){
 const b=bridge
 if(!b||b.starting)return false
 if(!onCall()||b.call!==activeCall||b.dest!==bridgePeer()?.call||room.backup!==b.pub||room.members.filter(m=>m.call).length!==2){endBridge();return false}
 if(!room.peerKey){if(b.remote){endBridge();command('backup',{call:activeCall,pub:''}).catch(()=>{})}return false}
 if(b.remote&&room.peerKey!==b.remote){endBridge();return false}
 if(!b.remote){
  b.remote=room.peerKey;b.started=Date.now()
  disconnectPeer(b.dest);connections.delete(b.dest)
  ;(async()=>{
   const peer=await crypto.subtle.importKey('raw',bin(b.remote),bridgeCurve,false,[])
   b.key=await crypto.subtle.deriveKey({name:'ECDH',public:peer},b.keys.privateKey,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
   if(bridge===b)bridgeTick(b)
  })().catch(()=>{endBridge();toast('Could not start backup. Try again.')})
 }
 return true
}
// Keep the same two HTTPS exchanges per second. Collect up to four
// snapshots between exchanges and budget the audio bytes first.
function collectFrames(b,cam){
 if(bridge!==b||localDevices.cam!==cam||b.cam!==cam)return
 const count=b.slow?2:4
 try{
  if(b.video.readyState>=2){
   const c=b.canvas,v=b.video
   const encode=(w,q)=>{
    const h=w*5/8
    if(c.width!==w){c.width=w;c.height=h}
    const sw=v.videoWidth||w,sh=v.videoHeight||h
    const scale=Math.max(w/sw,h/sh)
    c.getContext('2d').drawImage(v,(w-sw*scale)/2,(h-sh*scale)/2,sw*scale,sh*scale)
    return bin(c.toDataURL('image/jpeg',q).split(',')[1])
   }
   let frame=encode(b.slow?320:480,b.slow ? .55 : .72)
   if(frame.length>9900)frame=encode(b.slow?256:400,.48)
   if(frame.length>9900)frame=encode(288,.4)
   if(frame.length<=22000){b.frames.push(frame);if(b.frames.length>count)b.frames.shift()}
  }
 }catch{b.warning='Camera capture interrupted. Retrying…'}
 b.captureTimer=setTimeout(()=>collectFrames(b,cam),500/count)
}
function packFrames(b,limit){
 const frames=b.frames||[]
 b.frames=[]
 if(!frames.length)return new Uint8Array()
 if(!room.multiFrame)return frames.at(-1)
 while(frames.length&&frames.reduce((n,f)=>n+2+f.length,0)>limit)frames.shift()
 if(frames.length<2)return frames[0]||new Uint8Array()
 const out=new Uint8Array(frames.reduce((n,f)=>n+2+f.length,0)),view=new DataView(out.buffer)
 let pos=0
 for(const f of frames){
  view.setUint16(pos,f.length);out.set(f,pos+2);pos+=2+f.length
 }
 return out
}
function showFrames(b,data,delay,duration){
 const frames=[]
 if(data[0]===255&&data[1]===216)frames.push(data)
 else{
  const view=new DataView(data.buffer,data.byteOffset,data.byteLength)
  for(let i=0;i<data.length;){
   if(i+2>data.length||frames.length>=4)return
   const size=view.getUint16(i);i+=2
   if(size<2||size>22000||i+size>data.length||data[i]!==255||data[i+1]!==216)return
   frames.push(data.subarray(i,i+size));i+=size
  }
 }
 const stamp=b.after
 frames.forEach((f,i)=>{
  const at=delay+i*duration/frames.length
  const paint=()=>{
   if(bridge!==b||!bridgePeer()?.cam||bridgePeer()?.camLocked||stamp<b.lastBatch)return
   b.lastBatch=stamp
   b.frame='data:image/jpeg;base64,'+b64(f);b.frameAt=Date.now()
   b.times=(b.times||[]).filter(t=>t>b.frameAt-2000)
   b.times.push(b.frameAt)
   displayBridge(b)
  }
  if(at>0)setTimeout(paint,at);else paint()
 })
}
function bridgeCapture(b){
 const mic=gameSilence()?null:localDevices.mic,cam=gameSilence()?null:localDevices.cam
 b.warning=""
 try{
 if(b.mic!==mic){
  b.input?.disconnect();b.processor?.disconnect();b.mic=mic;b.pcm=[]
  if(mic){
   b.input=localTimer.createMediaStreamSource(new MediaStream([mic]))
   b.processor=localTimer.createScriptProcessor(2048,1,1)
   b.processor.onaudioprocess=e=>{
    if(bridge!==b||localDevices.mic!==mic)return
    const frames=e.inputBuffer.getChannelData(0),step=e.inputBuffer.sampleRate/12000
    for(let i=0;i<frames.length;i+=step)b.pcm.push(Math.round(32767*Math.max(-1,Math.min(1,frames[Math.floor(i)]))))
    if(b.pcm.length>14400)b.pcm.splice(0,b.pcm.length-14400)
   }
   b.input.connect(b.processor);b.processor.connect(localTimer.destination)
  }
 }
 }catch{b.warning='Microphone capture failed. Toggle the mic to retry.';b.mic=null;b.pcm=[]}
 try{
 if(b.cam!==cam){
  clearTimeout(b.captureTimer);b.frames=[];b.cam=cam
  if(b.video)b.video.srcObject=null
  if(cam){
   b.canvas=document.createElement('canvas');b.canvas.width=0
   b.video=document.createElement('video');b.video.muted=true;b.video.playsInline=true;b.video.srcObject=new MediaStream([cam]);b.video.play().catch(()=>{})
   collectFrames(b,cam)
  }
 }
 }catch{b.warning='Camera capture failed. Toggle the camera to retry.';b.cam=null}
 const samples=mic?new Int16Array(b.pcm.splice(0)):new Int16Array()
 const image=cam?packFrames(b,53900-samples.byteLength):new Uint8Array()
 const packet=new Uint8Array(2+samples.byteLength+image.length)
 new DataView(packet.buffer).setUint16(0,samples.length)
 packet.set(new Uint8Array(samples.buffer),2);packet.set(image,2+samples.byteLength)
 return {packet,audio:!!samples.length,video:!!image.length}
}
function displayBridge(b){
 const m=bridgePeer()
 if(!m||!b.remote)return
 const video=$('#v'+m.tag),status=$('#state'+m.tag),info=$('#backupStatus')
 const still=$('#still'+m.tag),now=Date.now()
 if(video){video.hidden=true;if(video.srcObject)video.srcObject=null}
 if(still){
  still.hidden=!(m.cam&&!m.camLocked&&b.frame&&now-b.frameAt<3500)
  if(!still.hidden&&still.src!==b.frame)still.src=b.frame
 }
 b.live=!!b.received&&now-b.received<5000
 const waiting=now-b.started>6000
 if(status)status.textContent=b.live?'Backup':waiting?'No incoming data':'Connecting…'
 if(info)info.textContent=b.error||(!b.live?(waiting?'No data from your partner. Both refresh Daybloom and rejoin the call.':'Checking backup connection…'):
  b.warning||(localTimer.state!=='running'?'Tap Enable sound to hear your partner.':
  !m.mic&&!m.cam?'Backup connected · Your partner’s mic and camera are off.':
  m.mic&&now-(b.heard||b.started)>5000?'No incoming audio. Ask your partner to toggle their mic.':
  m.cam&&now-(b.frameAt||b.started)>5000?'No incoming video. Ask your partner to toggle their camera.':'Backup connected'+(m.cam&&b.times&&now-b.started>3000?' · '+Math.round(b.times.filter(t=>t>now-2000).length/2)+' fps':'')))
 audioHint()
}
async function acceptPacket(b,p){
 if(p.seq<=b.after)return
 const blob=bin(p.body)
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:blob.slice(0,12),additionalData:bytes(b.dest+':'+p.seq)},b.key,blob.slice(12))
 if(bridge!==b)return
 b.after=p.seq
 const m=bridgePeer(),n=new DataView(plain).getUint16(0)
 if(!m||n>14400||2+n*2>plain.byteLength)return
 b.received=Date.now()
 if(m.mic&&!m.micLocked&&n)b.heard=b.received
 let delay=0
 if(m.mic&&!m.micLocked&&n&&localTimer.state==='running'){
  const bus=speakerBus?.ctx.state==='running'?speakerBus:null,output=bus?.ctx||localTimer
  if(b.output!==output){b.output=output;b.next=0}
  const samples=new Int16Array(plain,2,n),buf=output.createBuffer(1,n,12000),channel=buf.getChannelData(0)
  for(let i=0;i<n;i++)channel[i]=samples[i]/32768
  const source=output.createBufferSource()
  source.buffer=buf;source.connect(bus?.input||output.destination)
  const now=output.currentTime
  if(!b.next||b.next<now)b.next=now+.25
  if(b.next-now<1.6){
   b.playing.add(source);source.onended=()=>{source.disconnect();b.playing.delete(source)}
   delay=(b.next-now)*1000
   source.start(b.next);b.next+=buf.duration
  }
 }
 if(m.cam&&!m.camLocked&&plain.byteLength>2+n*2){
  const image=new Uint8Array(plain,2+n*2)
  showFrames(b,image,delay,n?Math.min(800,n/12):500)
 }
}
async function bridgeTick(b){
 if(bridge!==b||!onCall())return
 const start=Date.now()
 try{
  const {packet,audio,video}=bridgeCapture(b),seq=++b.seq,iv=crypto.getRandomValues(new Uint8Array(12))
  // Send an authenticated heartbeat even with both devices off.
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:bytes(b.call+':'+seq)},b.key,packet)
  const payload=new Uint8Array(12+cipher.byteLength)
  payload.set(iv);payload.set(new Uint8Array(cipher),12)
  const body=b64(payload)
  if(bridge!==b)return
  const result=await requestRoom('packet',{call:b.call,dest:b.dest,tag:b.tag,seq,after:b.after,body,audio,video})
  if(bridge!==b)return
  const elapsed=Date.now()-start
  if(elapsed>560){b.slow=true;b.fast=0}
  else if(elapsed<380&&b.slow&&++b.fast>=6)b.slow=false
  b.error=''
  for(const p of result.packets.slice(-3)){
   try{await acceptPacket(b,p)}
   catch(e){b.after=p.seq;b.error=e.name==='OperationError'?'Backup keys changed. Stop backup and accept again.':'Unable to play the incoming media. Retrying…'}
  }
 }catch(e){b.error=e.status===429?'Backup rate limited. Retrying…':e.status===409?'Backup interrupted. Checking call settings…':e.status?'Backup request failed ('+e.status+'). Retrying…':'Backup interrupted ('+e.name+'). Retrying…'}
 if(bridge!==b)return
 displayBridge(b)
 b.timer=setTimeout(()=>bridgeTick(b),b.error?1200:Math.max(30,500-(Date.now()-start)))
}

