let activeCall='',chatDraft='',invitations=[],inboxFetched=0,captureBusy=false,queuedDevice="",chatSending=false
const links=new Map(),localDevices={cam:null,mic:null}
const connections=new Map()
const selfMember=()=>room?.members.find(m=>m.tag===room.me)
const onCall=()=>activeCall&&selfMember()?.call===activeCall
function lobbyInvites(){
 return '<section class="card gap">'+title(icon('mail')+'Room invitations',ib('roomInbox','refresh-cw','Refresh invitations'))+
 (invitations.map(i=>'<div class="line"><div class="grow"><b>'+esc(i.title)+'</b><small class="block">From '+esc(i.sender)+'</small></div>'+btn('roomAccept:'+i.code,'Join','soft')+ib('roomDecline:'+i.code,'x','Decline invitation')+'</div>').join('')||'<p>Invitations sent to your Daybloom username appear here.</p>')+'</section>'
}
let inboxVersion=0
function inviteBell(){
 const count=invitations.length+unreadChats().reduce((n,r)=>n+r.count,0)+missedCalls().length
 return btn('go:Reminders',icon('bell',21)+(count?'<b class="inviteCount">'+(count>99?'99+':count)+'</b>':reminders().length?'<i></i>':''),'ib notification inviteBell',count?'Messages, calls and invitations ('+count+')':'Reminders, messages, calls and room invitations')
}
function updateInvites(items){
 invitations=items
 const bell=$('.inviteBell')
 if(bell)bell.outerHTML=inviteBell()
 const list=$('#inviteList')
 if(list)list.innerHTML=lobbyInvites()
}
async function loadInvites(){
 if(!ready||signedOut||file)return
 const version=++inboxVersion,owner=account
 inboxFetched=Date.now()
 const {invites}=await requestRoom('inbox')
 if(version!==inboxVersion||owner!==account||signedOut||!Array.isArray(invites))return
 if(JSON.stringify(invitations)===JSON.stringify(invites))return
 const fresh=invites.filter(i=>!invitations.some(old=>old.code===i.code))
 updateInvites(invites)
 if(!fresh.length)return
 const text=fresh.length>1?fresh.length+' new study room invitations':'Study room invitation from '+fresh[0].sender
 toast(text+' · Check the bell')
 try{
  const audible=chime('other')
  if(window.Notification?.permission==='granted'){
   const n=new Notification('Daybloom',{body:text,tag:'daybloom-invites',silent:audible||!alertPrefs.volume||!alertPrefs.other})
   n.onclick=()=>{n.close();window.focus();if(!signedOut&&owner===account)goto('Reminders')}
  }
 }catch{}
}
function checkInvites(){
 if(!document.hidden&&Date.now()-inboxFetched>12000)loadInvites().catch(()=>{})
}
setInterval(checkInvites,2000)
document.addEventListener('visibilitychange',checkInvites)
function roomTools(m){
 if(!room.admin||m.host)return ''
 return '<div class="flex moderation">'+['mic','cam'].map((k,i)=>{
 const blocked=m[k+'Locked'],label=i?'camera':'mic'
 return btn((i?'roomCamLock:':'roomMicLock:')+m.tag,icon((i?'video':'mic')+(blocked?'-off':''),15)+(blocked?'Allow '+label:i?'Disable camera':'Mute mic'),blocked?'soft':'outline')
 }).join('')+(room.game?'':btn('roomRemove:'+m.tag,'Kick','outline danger'))+'</div>'
}
function guestList(r){
 return `<section class="card">${title('People · '+r.members.length+'/8',r.admin?btn('roomLock',icon(r.locked?'lock':'lock-keyhole-open',16)+(r.locked?'Unlock':'Lock'),'soft'):'')}
 ${r.admin?btn('roomInvite',icon('user-plus',16)+'Invite a friend','soft'):''}
 ${r.members.map(m=>'<div class="memberLine"><div class="flex"><i class="initial">'+esc(m.alias.slice(0,1).toUpperCase())+'</i><b>'+esc(m.alias)+(m.tag===r.me?' (you)':'')+'</b><small>'+(m.host?'Admin · ':'')+(m.call?'In call':m.active?'Here':'Away')+'</small></div>'+roomTools(m)+'</div>').join('')}
 ${(r.departures||[]).map(x=>'<div class="memberLine"><small>'+esc(x.alias)+' · '+esc(x.reason)+' at '+new Date(x.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+'</small></div>').join('')}
 ${r.admin?r.bans.map(m=>'<div class="line">'+esc(m.alias)+btn('roomRestore:'+m.tag,'Allow back','soft')+'</div>').join(''):''}
 <p>${r.admin?'Lock to restrict entry to invited accounts. Allowing a device never turns it on.':'Join the call to see or hear others. You control when your camera and microphone turn on.'}</p></section>`
}
function chatHtml(r){
 return albumRows(r.chat).map(m=>`<div data-mid="${esc(m.id)}" class="bubble ${m.tag===r.me?'own':''}" ${m.tag!==r.me&&!m.readers?.includes(r.me)?'data-unseen="'+(m.lastId||m.id)+'"':''}><div class="flex"><b>${esc(m.name)}${m.host?' · Admin':''}</b><small>${new Date(m.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</small>${r.admin&&!(m.pictures?.length>1)?ib('roomErase:'+m.id,'x','Remove message','',14):''}</div><div>${chatBody(m.text)}</div>${albumContent(m,true)}${m.tag===r.me?receipt(m.readers?.length,true):''}</div>`).join('')||empty('messages-square','Start the conversation','You can type without joining the call.')
}
// A separate playback bus keeps boost and output changes off the mic and room music.
let speakerBus=null
function speakerButton(small=false){
 const on=!!speakerBus, label=on?'Boost on':'Speaker'
 return '<button type="button" data-action="callSpeaker" aria-label="Speaker boost" title="Speaker boost" aria-pressed="'+on+'" class="'+(small?'ib'+(on?' liveDevice':''):(on?'soft':'outline'))+'">'+icon('volume-2',17)+(small?'':label)+'</button>'
}
function speakerControls(){
 return speakerButton()+(window.navigator?.mediaDevices?.selectAudioOutput&&window.AudioContext?.prototype?.setSinkId?btn('callOutput','Choose output','outline'):'')
}
function refreshSpeaker(){
 for(const el of document.querySelectorAll('[data-action="callSpeaker"]'))el.outerHTML=speakerButton(el.classList.contains('ib'))
}
function routeVoice(p){
 p.voiceNode?.disconnect()
 p.voiceNode=null
 const stream=p.audio.srcObject
 if(speakerBus?.ctx.state==='running'&&stream&&!p.silenced){
  try{
   p.voiceNode=speakerBus.ctx.createMediaStreamSource(stream)
   p.voiceNode.connect(speakerBus.input)
   p.blocked=false
  }catch{p.voiceNode=null;toast('Using normal volume for this caller.')}
 }
 p.audio.muted=!!(p.silenced||p.voiceNode)
 if(!p.audio.muted)playIncoming(p)
}
function speakerOff(){
 const bus=speakerBus
 speakerBus=null
 if(!bus)return
 bus.ctx.onstatechange=null
 for(const p of links.values())routeVoice(p)
 bus.ctx.close().catch(()=>{})
 refreshSpeaker()
}
async function callSpeaker(pick){
 if(!activeCall)return
 if(speakerBus&&!pick){speakerOff();toast('Normal call volume');return}
 const call=activeCall
 const device=pick?await navigator.mediaDevices.selectAudioOutput():null
 if(call!==activeCall)return
 if(speakerBus){await speakerBus.ctx.setSinkId(device.deviceId);toast('Call output changed');return}
 const ctx=new (window.AudioContext||window.webkitAudioContext)()
 try{
  await ctx.resume()
  if(device)await ctx.setSinkId(device.deviceId)
  if(activeCall!==call||speakerBus){ctx.close();return}
  if(ctx.state!=='running')throw Error()
  const input=ctx.createGain(),limit=ctx.createDynamicsCompressor()
  input.gain.value=2
  limit.threshold.value=-6;limit.knee.value=6;limit.ratio.value=12;limit.attack.value=.003;limit.release.value=.15
  input.connect(limit);limit.connect(ctx.destination)
  speakerBus={ctx,input}
  ctx.onstatechange=()=>{
   if(speakerBus?.ctx!==ctx||ctx.state==='closed')return
   for(const p of links.values())routeVoice(p)
  }
  for(const p of links.values())routeVoice(p)
  refreshSpeaker();audioHint()
  toast('Voice boost on · '+(device?'Output selected':'Use your device controls to switch speakers'))
 }catch(e){ctx.close().catch(()=>{});throw e}
}
function callPanel(r){
 const me=selfMember(),joined=onCall(),members=r.members.filter(m=>m.call)
 const deviceButton=(k,i,label)=>gameSilence()?localDevices[k]?btn('roomDevice:'+k,label+' paused · Keep off','outline'):'<small>'+label+' off</small>':me[k+'Locked']?'<small>'+label+' locked by admin</small>':btn('roomDevice:'+k,icon(i+(localDevices[k]?'':'-off'),17)+label+(captureBusy===k?' starting…':queuedDevice===k?' queued…':localDevices[k]?' on':' off'),localDevices[k]?'soft':'outline')
 return `<div class="gather gap ${r.direct?'direct':''}"><section class="card meeting">${title(icon('video')+(r.game?'Game call':'Video call'),'<span class="chip mint">'+members.length+' in call</span>')}
 <div class="tiles ${members.length===1?'solo':''}">${(joined?members:r.members).map((m,i)=>{
 const self=m.tag===r.me
 return `<div class="person shade${i%4}"><span class="avatar">${esc(m.alias.slice(0,1).toUpperCase())}</span>
 ${joined?'<video id="v'+m.tag+'" playsinline muted autoplay></video><img hidden alt="" id="still'+m.tag+'">':''}
 <div class="tileName">${icon(m.mic?'mic':'mic-off',14)}<span>${esc(m.alias)}${self?' (you)':''}</span>${m.host?icon('award',15):''}</div>
 <small id="state${m.tag}">${joined?(self?'':'Connecting…'):m.call?'In call':'In room'}</small>
 ${joined&&!self?'<button class="retryPeer" hidden id="retry'+m.tag+'" data-action="roomRetry:'+m.tag+'">Retry connection</button>':''}</div>`
 }).join('')}</div>
 ${joined?`<div class="flex wrapline mediaButtons">${deviceButton('mic','mic','Mic')}${deviceButton('cam','video','Camera')}${speakerControls()}${btn('lifeBlur','Blur','outline')}${btn('roomHang',icon('phone-off',16)+'Leave call','outline danger')}</div>${bridgePanel(r,members)}<p id="networkHelp" hidden role="status"></p><div id="audioHelp" hidden>${btn('roomAudio','Enable sound','soft')}</div>${r.game?'':'<p>Your call continues across Daybloom sections. Screen sharing also continues until you stop it or leave the room.</p>'}`:
 '<p>Join with your camera and mic off. Direct connections may reveal your network address to other callers. Daybloom uses Cloudflare and Google STUN for network discovery.</p>'+btn('roomCall',icon('video',18)+'Join call','primary')}
 </section>
 ${r.direct||r.game?'':`<section class="card conversation">${title(icon('message-circle')+'Room chat','<small>Last 60</small>')}
 <div id="messages" class="${chatClass()}" role="log" aria-live="polite">${chatHtml(r)}</div>
 ${hubPreview('r'+room.code)}<form id="chatForm">${messageTools('room')}<input aria-label="Message everyone" maxlength="600" placeholder="Message everyone…" autocomplete="off" value="${esc(chatDraft)}"><button type="submit" class="primary" aria-label="Send message">${icon('send-horizontal',18)}</button></form>
 <small>Visible to current and future room members.</small></section>`}</div>`
}
function bindChat(){
 const form=$('#chatForm')
 if(!room||!form||page!=='Study rooms'||typeof form.querySelector!=='function')return
 const input=form.querySelector('input'),list=$('#messages')
 if(!input||!list)return
 list.scrollTop=list.scrollHeight
 input.oninput=()=>{chatDraft=input.value}
 form.onsubmit=async e=>{
  e.preventDefault()
  const message=input.value.trim()
  if(!message||chatSending||roomBusy)return
  let snapshot=chatDraft
  chatSending=true
  try{
   const replying='r'+room.code;await command('message',{text:hubCompose(replying,message)});hubClear(replying)
   if(chatDraft===snapshot){chatDraft='';let next=$('#chatForm input');if(next){next.value='';next.focus({preventScroll:true})}}
  }catch(e){toast(e.message)}finally{chatSending=false}
 }
}
function disconnectPeer(id){
 const p=links.get(id);if(!p)return
 links.delete(id);p.voiceNode?.disconnect();p.pc.close();p.audio.pause();p.audio.srcObject=null;p.audio.remove()
}
function stopTrack(k){
 let old=localDevices[k];localDevices[k]=null
 old?.stop()
 for(let p of links.values())p.senders[k]?.replaceTrack(null).catch(()=>{})
}
function stopCall(inform=true){
 endBridge();queuedDevice='';captureBusy=false
 let id=activeCall;activeCall='';phoneAudio();dockSmall=false;paintDock()
 connections.clear()
 stopTrack('cam');stopTrack('mic')
 for(let key of [...links.keys()])disconnectPeer(key)
 speakerOff()
 if(id&&room&&inform&&!signedOut)requestRoom('call',{call:id,value:false}).catch(()=>{})
}
async function changeDevice(k){
 if(!onCall()||selfMember()[k+'Locked'])return
 if(gameSilence()&&!localDevices[k])return toast("Listen only · "+gameSilence())
 if(captureBusy&&!localDevices[k]){
  if(k!==captureBusy){queuedDevice=queuedDevice===k?'':k;render()}
  return
 }
 if(localDevices[k]){stopTrack(k);render();await command('media',{call:activeCall,device:k,value:false});return}
 if(!navigator.mediaDevices?.getUserMedia)return toast('This browser does not support capture. Try a regular browser tab.')
 const id=activeCall
 captureBusy=k;render()
 let track
 try{
  let media=await navigator.mediaDevices.getUserMedia(k==='cam'?{video:{width:{ideal:640},height:{ideal:400},frameRate:{ideal:30,max:30}}}:{audio:{echoCancellation:true,noiseSuppression:true}})
  track=media.getTracks()[0]
  if(activeCall!==id||!onCall()||selfMember()[k+'Locked']||roomBusy||gameSilence()){track.stop();return}
  await command('media',{call:id,device:k,value:true})
  if(activeCall!==id||!onCall()||selfMember()[k+'Locked']||gameSilence()){track.stop();return}
  localDevices[k]=track
  track.onended=()=>{if(localDevices[k]===track){stopTrack(k);render();command('media',{call:id,device:k,value:false}).catch(()=>{})}}
  await Promise.all([...links.values()].map(p=>p.senders[k]?.replaceTrack(track)))
  render()
 }catch(e){track?.stop();if(track===localDevices[k])stopTrack(k);toast(e.name==='NotAllowedError'?'Permission denied. Check your browser’s camera and mic settings.':e.message||'Device unavailable')}
 finally{
  if(activeCall===id){
   captureBusy=false
   const next=queuedDevice;queuedDevice=''
   if(next&&!localDevices[next])await changeDevice(next)
   else render()
  }
 }
}
function playIncoming(p){
 if(!p.audio.srcObject||p.audio.muted)return
 p.audio.play().then(()=>{p.blocked=false;audioHint()}).catch(()=>{p.blocked=true;audioHint()})
}
async function lateCandidates(p,description){
 if(!description||!p.pc.remoteDescription||p.received===description)return
 const previous=p.received||p.pc.remoteDescription.sdp
 p.received=description
 let index=-1
 for(const line of description.split(/\r?\n/)){
  if(line.startsWith('m='))index++
  if(index>=0&&line.startsWith('a=candidate:')&&!previous.includes(line)){
   await p.pc.addIceCandidate({candidate:line.slice(2),sdpMLineIndex:index}).catch(()=>{})
  }
 }
}
async function establish(m,description,state){
 const local=activeCall,code=room.code,id=m.call,offers=local<id
 let p=links.get(id)
 if(p){
  if(offers&&description&&p.offered&&!p.accepted){
   p.accepted=true
   await p.pc.setRemoteDescription({type:'answer',sdp:description})
  }
  await lateCandidates(p,description)
  return
 }
 if(!offers&&!description)return
 const iceServers=[...relayServers,{urls:'stun:stun.l.google.com:19302'}]
 const pc=new RTCPeerConnection({iceServers})
 p={pc,video:new MediaStream(),audio:new Audio(),senders:{}}
 links.set(id,p)
 p.silenced=true;p.audio.muted=true;p.audio.autoplay=true
 pc.ontrack=({track})=>{
  if(links.get(id)!==p)return
  if(track.kind==='audio'){p.audio.srcObject=new MediaStream([track]);routeVoice(p)}
  else p.video.addTrack(track)
  drawTiles()
 }
 pc.onconnectionstatechange=()=>{drawTiles();phoneAudio()}
 if(!offers)await pc.setRemoteDescription({type:'offer',sdp:description})
 for(let [k,kind] of [['mic','audio'],['cam','video']]){
  const tx=offers?pc.addTransceiver(kind,{direction:'sendrecv'}):pc.getTransceivers().find(t=>t.receiver.track.kind===kind)
  tx.direction='sendrecv';p.senders[k]=tx.sender
  if(localDevices[k]&&!gameSilence())await tx.sender.replaceTrack(localDevices[k])
 }
 await pc.setLocalDescription(offers?await pc.createOffer():await pc.createAnswer())
 await new Promise(resolve=>{
  if(pc.iceGatheringState==='complete')return resolve()
  const finish=()=>{clearTimeout(timer);pc.onicegatheringstatechange=null;resolve()}
  const timer=setTimeout(finish,4500)
  pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')finish()}
 })
 if(links.get(id)!==p||local!==activeCall)return
 const details={call:local,tag:m.tag,dest:id,sdp:pc.localDescription.sdp,attempt:state.attempt}
 for(let i=0;i<3;i++){
  if(links.get(id)!==p||local!==activeCall||signedOut)return
  try{await requestRoom('signal',details,code);break}
  catch(e){
   if(i===2||e.status===409||e.status===401)throw e
   await new Promise(resolve=>setTimeout(resolve,500*(i+1)))
  }
 }
 p.offered=true
 // Preserve routes discovered after the first offer/answer was sent.
 const update=()=>{
  if(pc.iceGatheringState!=='complete'||links.get(id)!==p||local!==activeCall)return
  pc.onicegatheringstatechange=null
  const sdp=pc.localDescription?.sdp
  if(sdp&&sdp!==details.sdp)requestRoom('signal',{...details,sdp},code).catch(()=>{})
 }
 pc.onicegatheringstatechange=update;update()
}
async function repairPeer(m,state){
 if(!onCall()||!state||state.busy||connections.get(m.call)!==state)return
 const call=activeCall,code=room.code
 state.busy=true;state.failed=false;drawTiles()
 try{
  const fresh=await requestRoom('repair',{call,tag:m.tag,dest:m.call,attempt:state.attempt},code)
  if(activeCall!==call||room?.code!==code||connections.get(m.call)!==state)return
  // Only adopt this pair's generation. Room polls own membership and moderation.
  const next=fresh.attempts?.[m.call]
  if(!(next>state.attempt))throw Error('Connection unchanged')
  room.attempts={...room.attempts,[m.call]:next}
  room.signals=room.signals.filter(s=>s.src!==m.call)
  syncCall()
 }catch{state.failed=true;state.busy=false;drawTiles()}
}
function syncCall(){
 if(!activeCall)return
 if(!onCall()){stopCall(false);return}
 for(let k of ['mic','cam'])if(selfMember()[k+'Locked']&&localDevices[k]){stopTrack(k);toast('The admin disabled your '+(k==='cam'?'camera':'microphone'))}
 applyGameSilence()
 for(let id of connections.keys())if(!room.members.some(m=>m.call===id)){connections.delete(id);disconnectPeer(id)}
 if(syncBridge()){drawTiles();return}
 for(let m of room.members)if(m.call&&m.call!==activeCall){
  const id=m.call,attempt=room.attempts?.[id]||0,now=Date.now()
  let state=connections.get(id)
  if(state&&attempt<state.attempt)continue
  if(!state||attempt!==state.attempt){
   disconnectPeer(id)
   state={attempt,started:now,auto:attempt===0}
   connections.set(id,state)
  }
  const p=links.get(id),status=p?.pc.connectionState
  if(status==='connected'){state.started=now;state.auto=true;state.failed=false;state.disconnected=0;continue}
  if(state.busy||state.failed)continue
  if(status==='disconnected')state.disconnected||=now
  else state.disconnected=0
  if(p?.failed||status==='failed'||now-state.started>40000||state.disconnected&&now-state.disconnected>8000){
   if(state.auto){state.auto=false;repairPeer(m,state)}
   else state.failed=true
   continue
  }
  establish(m,room.signals.find(s=>s.src===id)?.description,state).catch(()=>{
   if(connections.get(id)!==state)return
   const peer=links.get(id)
   if(peer)peer.failed=true
   else state.started=0
   drawTiles()
  })
 }
 drawTiles()
}
async function readCallStats(p,m){
 if(!p.pc.getStats||p.reading||Date.now()-(p.checked||0)<1800)return
 p.reading=true;p.checked=Date.now()
 try{
  const stats=await p.pc.getStats()
  if(links.get(m.call)!==p)return
  let pair,video
  for(const entry of stats.values()){
   if(entry.type==='transport'&&entry.selectedCandidatePairId)pair=stats.get(entry.selectedCandidatePairId)
   if(!pair&&entry.type==='candidate-pair'&&entry.nominated&&entry.state==='succeeded')pair=entry
   if(entry.type==='inbound-rtp'&&(entry.kind||entry.mediaType)==='video')video=entry
  }
  const ends=pair?[stats.get(pair.localCandidateId),stats.get(pair.remoteCandidateId)]:[]
  const path=ends.some(e=>e?.candidateType==='relay')?'TURN':ends.length&&ends.every(e=>e?.candidateType)?'Direct':'Connected'
  const fps=video?.framesPerSecond
  const rtt=Number.isFinite(pair?.currentRoundTripTime)?' · '+Math.round(pair.currentRoundTripTime*1000)+' ms':''
  const size=m.cam&&video?.frameWidth?' · '+video.frameWidth+'×'+video.frameHeight:''
  p.route=path+size+rtt+(m.cam&&Number.isFinite(fps)?' · '+Math.round(fps)+' fps':'')
  const label=$('#state'+m.tag)
  if(label&&p.pc.connectionState==='connected')label.textContent=p.route
 }catch{}finally{p.reading=false}
}
function drawTiles(){
 if(!onCall())return
 for(let m of room.members.filter(x=>x.call)){
  if(bridge?.remote&&m.call===bridge.dest){displayBridge(bridge);const retry=$('#retry'+m.tag);if(retry)retry.hidden=true;continue}
  let self=m.tag===room.me,p=links.get(m.call)
  if(p){
   let muted=m.micLocked||!m.mic
   if(!!muted!==p.silenced){p.silenced=!!muted;routeVoice(p)}
  }
  const still=$('#still'+m.tag);if(still)still.hidden=true
  let v=$('#v'+m.tag),status=$('#state'+m.tag)
  if(!v)continue
  let track=self?localDevices.cam:p?.video.getVideoTracks()[0]
  if(track&&!m.camLocked&&m.cam){
   if(v.srcObject?.getVideoTracks()[0]!==track){v.muted=true;v.srcObject=new MediaStream([track]);v.play().catch(()=>{})}
   v.hidden=false
  }else{v.hidden=true;v.srcObject=null}
  if(v.poster)v.removeAttribute('poster')
  const state=connections.get(m.call),retry=$('#retry'+m.tag),connected=p?.pc.connectionState==='connected'
  if(retry)retry.hidden=!!(connected||!state?.failed)
  if(connected)readCallStats(p,m)
  if(status)status.textContent=self?'':connected?p.route||'Connected':state?.failed?(relayServers.length>1?'Connection failed':'Direct connection failed'):state?.busy||state?.attempt||state?.disconnected?'Reconnecting…':'Connecting…'
 }
 const help=$('#networkHelp')
 if(help){
  help.hidden=![...connections.values()].some(s=>s.failed)
  help.textContent=relayServers.length>1?'Retry the affected connection. If it still fails, try switching networks.':'Direct call unavailable. For two callers, both can choose the backup call. Larger calls may require a TURN relay.'
 }
 audioHint()
}
async function groupAction(a,id){
 if(a==='roomInbox'){await loadInvites();toast('Invitations refreshed');return true}
 if(a==='roomAccept'){
  if(room){toast(room.direct?'End your current call before joining.':'Leave your current room before joining another.');return true}
  goto('Study rooms');roomForm(false,id);return true
 }
 if(a==='roomDecline'){await requestRoom('decline',{},id);await loadInvites();return true}
 if(!room)return false
 if(a==='roomBackup'){await toggleBridge();return true}
 if(a==='roomRetry'){
  const m=room.members.find(x=>x.tag===id)
  if(m?.call)await repairPeer(m,connections.get(m.call))
  return true
 }
 if(a==='roomCall'){
  if(phoneRing)return toast('Finish the ringing call first.')
  sound()
  if(!window.RTCPeerConnection)return toast('Video calling is unavailable in this browser.')
  roomBusy=true
  try{
   await loadRelay()
   let r=await requestRoom('call',{value:true})
   activeCall=r.members.find(m=>m.tag===r.me).call
   showRoom(r,true)
   paintDock()
  }finally{roomBusy=false}
  return true
 }
 if(a==='roomHang'){let call=activeCall;stopCall(false);render();await command('call',{value:false,call});return true}
 if(a==='roomDevice'){await changeDevice(id);return true}
 if(a==='roomAudio'){if(bridge)sound();if($('#audioHelp'))$('#audioHelp').hidden=true;for(let p of links.values())playIncoming(p);return true}
 if(a==='roomMicLock'||a==='roomCamLock'){
  let device=a==='roomMicLock'?'mic':'cam',m=room.members.find(x=>x.tag===id)
  if(room.game&&modal.open)modal.close()
  if(m)await command('moderate',{tag:id,device,value:!m[device+'Locked']})
  return true
 }
 if(a==='roomInvite'){
  dialog('Invite to this room',field('Username or friend code','handle','','text','required maxlength=29 list="roomFriends" autofocus placeholder="@username or #code"')+'<datalist id="roomFriends">'+activeFriends().map(x=>'<option value="'+esc(friendLabel(x.label))+'"></option>').join('')+'</datalist>'+'<p>They’ll see your invitation under the notification bell and in Study rooms. Invited users may join even when the room is locked. You can find your friend code or username on the Friends page.</p>',v=>{
   requestRoom('invite',{handle:v.handle}).then(()=>toast('Invitation sent in Daybloom')).catch(e=>toast(e.message))
  },'Invite')
  return true
 }
 if(a==='roomRestore'||a==='roomErase'){if(modal.open&&document.querySelector('#albumView'))modal.close();await command(a==='roomRestore'?'restore':'erase',{tag:id});return true}
 return false
}
