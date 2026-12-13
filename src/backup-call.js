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
 clearTimeout(b.timer);b.frame=''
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
 dialog('Use backup call?',blank('Both people must accept. Daybloom will briefly buffer encrypted audio and camera images on its server. Expect a short delay and about two frames per second. Your current mic and camera settings stay in effect.'),()=>{
  sound()
  ;(async()=>{
   if(!localTimer)throw Error('This browser does not support audio playback.')
   const keys=await crypto.subtle.generateKey(bridgeCurve,true,['deriveKey'])
   const pub=b64(await crypto.subtle.exportKey('raw',keys.publicKey))
   if(activeCall!==call||bridgePeer()?.call!==peer.call)return
   endBridge()
   bridge={keys,pub,call,tag:peer.tag,dest:peer.call,playing:new Set(),pcm:[],seq:0,after:0,starting:true}
   try{await command('backup',{call,tag:peer.tag,dest:peer.call,pub})}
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
function bridgeCapture(b){
 const mic=localDevices.mic,cam=localDevices.cam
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
 let image=new Uint8Array()
 try{
 if(b.cam!==cam){
  b.cam=cam
  if(b.video)b.video.srcObject=null
  if(cam){
   b.canvas=document.createElement('canvas');b.canvas.width=256;b.canvas.height=160
   b.video=document.createElement('video');b.video.muted=true;b.video.playsInline=true;b.video.srcObject=new MediaStream([cam]);b.video.play().catch(()=>{})
  }
 }
 if(cam&&b.video.readyState>=2){
  b.canvas.getContext('2d').drawImage(b.video,0,0,256,160)
  const jpeg=bin(b.canvas.toDataURL('image/jpeg',.52).split(',')[1])
  if(jpeg.length<22000)image=jpeg
  else b.warning='Camera frame too large. Try lowering the camera resolution.'
 }
 }catch{b.warning='Camera capture failed. Toggle the camera to retry.';b.cam=null}
 const samples=mic?new Int16Array(b.pcm.splice(0)):new Int16Array()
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
  m.cam&&now-(b.frameAt||b.started)>5000?'No incoming video. Ask your partner to toggle their camera.':'Backup connected · Low frame rate'))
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
 if(m.mic&&!m.micLocked&&n&&localTimer.state==='running'){
  const samples=new Int16Array(plain,2,n),buf=localTimer.createBuffer(1,n,12000),channel=buf.getChannelData(0)
  for(let i=0;i<n;i++)channel[i]=samples[i]/32768
  const source=localTimer.createBufferSource()
  source.buffer=buf;source.connect(localTimer.destination)
  const now=localTimer.currentTime
  if(!b.next||b.next<now)b.next=now+.25
  if(b.next-now<1.6){
   b.playing.add(source);source.onended=()=>{source.disconnect();b.playing.delete(source)}
   source.start(b.next);b.next+=buf.duration
  }
 }
 if(m.cam&&!m.camLocked&&plain.byteLength>2+n*2){
  const image=new Uint8Array(plain,2+n*2)
  if(image[0]===255&&image[1]===216){b.frame='data:image/jpeg;base64,'+b64(image);b.frameAt=Date.now()}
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

