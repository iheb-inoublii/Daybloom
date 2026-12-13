let activeCall='',chatDraft='',invitations=[],inboxFetched=0,captureBusy=false,chatSending=false
const links=new Map(),localDevices={cam:null,mic:null}
const selfMember=()=>room?.members.find(m=>m.tag===room.me)
const onCall=()=>activeCall&&selfMember()?.call===activeCall
function lobbyInvites(){
 return '<section class="card gap">'+title(icon('mail')+'Room invitations',ib('roomInbox','refresh-cw','Refresh invitations'))+
 (invitations.map(i=>'<div class="line"><div class="grow"><b>'+esc(i.title)+'</b><small class="block">From '+esc(i.sender)+'</small></div>'+btn('roomAccept:'+i.code,'Join','soft')+ib('roomDecline:'+i.code,'x','Decline invitation')+'</div>').join('')||'<p>Invitations sent to your Daybloom username appear here.</p>')+'</section>'
}
async function loadInvites(){
 if(room||signedOut||page!=='Study rooms')return
 inboxFetched=Date.now()
 const {invites}=await requestRoom('inbox')
 if(!room&&page==='Study rooms'&&JSON.stringify(invitations)!==JSON.stringify(invites)){invitations=invites;render()}
}
setInterval(()=>{if(!room&&page==='Study rooms'&&Date.now()-inboxFetched>12000)loadInvites().catch(()=>{})},2000)
function roomTools(m){
 if(!room.admin||m.host)return ''
 return '<div class="flex moderation">'+['mic','cam'].map((k,i)=>{
 const blocked=m[k+'Locked'],label=i?'camera':'mic'
 return btn((i?'roomCamLock:':'roomMicLock:')+m.tag,icon((i?'video':'mic')+(blocked?'-off':''),15)+(blocked?'Allow '+label:i?'Disable camera':'Mute mic'),blocked?'soft':'outline')
 }).join('')+btn('roomRemove:'+m.tag,'Kick','outline danger')+'</div>'
}
function guestList(r){
 return `<section class="card">${title('People · '+r.members.length+'/8',r.admin?btn('roomLock',icon(r.locked?'lock':'lock-keyhole-open',16)+(r.locked?'Unlock':'Lock'),'soft'):'')}
 ${r.admin?btn('roomInvite',icon('user-plus',16)+'Invite a friend','soft'):''}
 ${r.members.map(m=>'<div class="memberLine"><div class="flex"><i class="initial">'+esc(m.alias.slice(0,1).toUpperCase())+'</i><b>'+esc(m.alias)+(m.tag===r.me?' (you)':'')+'</b><small>'+(m.host?'Admin · ':'')+(m.call?'In call':m.active?'Here':'Away')+'</small></div>'+roomTools(m)+'</div>').join('')}
 ${r.admin?r.bans.map(m=>'<div class="line">'+esc(m.alias)+btn('roomRestore:'+m.tag,'Allow back','soft')+'</div>').join(''):''}
 <p>${r.admin?'Lock to restrict entry to invited accounts. Allowing a device never turns it on.':'Join the call to see or hear others. You control when your camera and microphone turn on.'}</p></section>`
}
function chatHtml(r){
 return r.chat.map(m=>`<div class="bubble ${m.tag===r.me?'own':''}" ${m.tag!==r.me&&!m.readers?.includes(r.me)?'data-unseen="'+m.id+'"':''}><div class="flex"><b>${esc(m.name)}${m.host?' · Admin':''}</b><small>${new Date(m.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</small>${r.admin?ib('roomErase:'+m.id,'x','Remove message','',14):''}</div><div>${esc(m.text)}</div>${attachmentLink(m.attachment)}${messageExtras(m,true)}${m.tag===r.me?receipt(m.readers?.length,true):''}</div>`).join('')||empty('messages-square','Start the conversation','You can type without joining the call.')
}
function callPanel(r){
 const me=selfMember(),joined=onCall(),members=r.members.filter(m=>m.call)
 const deviceButton=(k,i,label)=>me[k+'Locked']?'<small>'+label+' locked by admin</small>':btn('roomDevice:'+k,icon(i+(localDevices[k]?'':'-off'),17)+label+(localDevices[k]?' on':' off'),localDevices[k]?'soft':'outline')
 return `<div class="gather gap"><section class="card meeting">${title(icon('video')+'Video call','<span class="chip mint">'+members.length+' in call</span>')}
 <div class="tiles ${members.length===1?'solo':''}">${(joined?members:r.members).map((m,i)=>{
 const self=m.tag===r.me
 return `<div class="person shade${i%4}"><span class="avatar">${esc(m.alias.slice(0,1).toUpperCase())}</span>
 ${joined?'<video id="v'+m.tag+'" playsinline muted autoplay></video>':''}
 <div class="tileName">${icon(m.mic?'mic':'mic-off',14)}<span>${esc(m.alias)}${self?' (you)':''}</span>${m.host?icon('award',15):''}</div>
 <small id="state${m.tag}">${joined?(self?'':'Connecting…'):m.call?'In call':'In room'}</small></div>`
 }).join('')}</div>
 ${joined?`<div class="flex wrapline mediaButtons">${deviceButton('mic','mic','Mic')}${deviceButton('cam','video','Camera')}${btn('roomHang',icon('phone-off',16)+'Leave call','outline danger')}</div><div id="audioHelp" hidden>${btn('roomAudio','Enable sound','soft')}</div><p>Your call continues across Daybloom sections. Screen sharing stops when you switch sections.</p>`:
 '<p>Join with your camera and mic off. Direct connections may reveal your network address to other callers.</p>'+btn('roomCall',icon('video',18)+'Join call','primary')}
 </section>
 <section class="card conversation">${title(icon('message-circle')+'Room chat','<small>Last 60</small>')}
 <div id="messages" role="log" aria-live="polite">${chatHtml(r)}</div>
 <form id="chatForm">${messageTools('room')}<input aria-label="Message everyone" maxlength="600" placeholder="Message everyone…" autocomplete="off" value="${esc(chatDraft)}"><button type="submit" class="primary" aria-label="Send message">${icon('send-horizontal',18)}</button></form>
 <small>Visible to current and future room members.</small></section></div>`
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
   await command('message',{text:message})
   if(chatDraft===snapshot){chatDraft='';let next=$('#chatForm input');if(next){next.value='';next.focus({preventScroll:true})}}
  }catch(e){toast(e.message)}finally{chatSending=false}
 }
}
function disconnectPeer(id){
 const p=links.get(id);if(!p)return
 links.delete(id);p.pc.close();p.audio.pause();p.audio.srcObject=null;p.audio.remove()
}
function stopTrack(k){
 let old=localDevices[k];localDevices[k]=null
 old?.stop()
 for(let p of links.values())p.senders[k]?.replaceTrack(null).catch(()=>{})
}
function stopCall(inform=true){
 let id=activeCall;activeCall='';dockSmall=false;paintDock()
 stopTrack('cam');stopTrack('mic')
 for(let key of [...links.keys()])disconnectPeer(key)
 if(id&&room&&inform&&!signedOut)requestRoom('call',{call:id,value:false}).catch(()=>{})
}
async function changeDevice(k){
 if(!onCall()||captureBusy||selfMember()[k+'Locked'])return
 if(localDevices[k]){stopTrack(k);render();await command('media',{call:activeCall,device:k,value:false});return}
 if(!navigator.mediaDevices?.getUserMedia)return toast('This browser does not support capture. Try a regular browser tab.')
 const id=activeCall
 captureBusy=true
 let track
 try{
  let media=await navigator.mediaDevices.getUserMedia(k==='cam'?{video:{width:{ideal:480},height:{ideal:320},frameRate:{ideal:15,max:24}}}:{audio:{echoCancellation:true,noiseSuppression:true}})
  track=media.getTracks()[0]
  if(activeCall!==id||!onCall()||selfMember()[k+'Locked']||roomBusy){track.stop();return}
  await command('media',{call:id,device:k,value:true})
  if(activeCall!==id||!onCall()||selfMember()[k+'Locked']){track.stop();return}
  localDevices[k]=track
  track.onended=()=>{if(localDevices[k]===track){stopTrack(k);render();command('media',{call:id,device:k,value:false}).catch(()=>{})}}
  await Promise.all([...links.values()].map(p=>p.senders[k]?.replaceTrack(track)))
  render()
 }catch(e){track?.stop();if(track===localDevices[k])stopTrack(k);toast(e.name==='NotAllowedError'?'Permission denied. Check your browser’s camera and mic settings.':e.message||'Device unavailable')}
 finally{captureBusy=false}
}
function playIncoming(p){
 if(!p.audio.srcObject||p.audio.muted)return
 p.audio.play().then(()=>{p.blocked=false;audioHint()}).catch(()=>{p.blocked=true;audioHint()})
}
async function establish(m,description){
 const local=activeCall,code=room.code,id=m.call,offers=local<id
 let p=links.get(id)
 if(p){
  if(offers&&description&&p.offered&&!p.accepted){
   p.accepted=true
   await p.pc.setRemoteDescription({type:'answer',sdp:description})
  }
  return
 }
 if(!offers&&!description)return
 const pc=new RTCPeerConnection({iceServers:relayServers})
 p={pc,video:new MediaStream(),audio:new Audio(),senders:{}}
 links.set(id,p)
 p.audio.muted=true;p.audio.autoplay=true
 pc.ontrack=({track})=>{
  if(links.get(id)!==p)return
  if(track.kind==='audio'){p.audio.srcObject=new MediaStream([track]);playIncoming(p)}
  else p.video.addTrack(track)
  drawTiles()
 }
 pc.onconnectionstatechange=()=>drawTiles()
 if(!offers)await pc.setRemoteDescription({type:'offer',sdp:description})
 for(let [k,kind] of [['mic','audio'],['cam','video']]){
  const tx=offers?pc.addTransceiver(kind,{direction:'sendrecv'}):pc.getTransceivers().find(t=>t.receiver.track.kind===kind)
  tx.direction='sendrecv';p.senders[k]=tx.sender
  if(localDevices[k])await tx.sender.replaceTrack(localDevices[k])
 }
 await pc.setLocalDescription(offers?await pc.createOffer():await pc.createAnswer())
 await new Promise(resolve=>{if(pc.iceGatheringState==='complete')resolve();else{pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')resolve()};setTimeout(resolve,4500)}})
 if(links.get(id)!==p||local!==activeCall)return
 await requestRoom('signal',{call:local,tag:m.tag,dest:id,sdp:pc.localDescription.sdp},code)
 p.offered=true
}
function syncCall(){
 if(!activeCall)return
 if(!onCall()){stopCall(false);return}
 for(let k of ['mic','cam'])if(selfMember()[k+'Locked']&&localDevices[k]){stopTrack(k);toast('The admin disabled your '+(k==='cam'?'camera':'microphone'))}
 for(let id of [...links.keys()])if(!room.members.some(m=>m.call===id))disconnectPeer(id)
 for(let m of room.members)if(m.call&&m.call!==activeCall){
  establish(m,room.signals.find(s=>s.src===m.call)?.description).catch(()=>{let p=links.get(m.call);if(p)p.failed=true;drawTiles()})
 }
 drawTiles()
}
function drawTiles(){
 if(!onCall())return
 for(let m of room.members.filter(x=>x.call)){
  let self=m.tag===room.me,p=links.get(m.call)
  if(p){
   let muted=m.micLocked||!m.mic
   if(muted!==p.audio.muted){p.audio.muted=muted;if(!muted)playIncoming(p)}
  }
  let v=$('#v'+m.tag),status=$('#state'+m.tag)
  if(!v)continue
  let track=self?localDevices.cam:p?.video.getVideoTracks()[0]
  if(track&&!m.camLocked&&m.cam){
   if(v.srcObject?.getVideoTracks()[0]!==track){v.muted=true;v.srcObject=new MediaStream([track]);v.play().catch(()=>{})}
   v.hidden=false
  }else{v.hidden=true;v.srcObject=null}
  if(status)status.textContent=self?'':p?.failed||p?.pc.connectionState==='failed'?'Reconnect by rejoining':p?.pc.connectionState==='connected'?'':'Connecting…'
 }
 audioHint()
}
async function groupAction(a,id){
 if(a==='roomInbox'){await loadInvites();toast('Invitations refreshed');return true}
 if(a==='roomAccept'){roomForm(false,id);return true}
 if(a==='roomDecline'){await requestRoom('decline',{},id);await loadInvites();return true}
 if(!room)return false
 if(a==='roomCall'){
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
 if(a==='roomAudio'){if($('#audioHelp'))$('#audioHelp').hidden=true;for(let p of links.values())playIncoming(p);return true}
 if(a==='roomMicLock'||a==='roomCamLock'){
  let device=a==='roomMicLock'?'mic':'cam',m=room.members.find(x=>x.tag===id)
  if(m)await command('moderate',{tag:id,device,value:!m[device+'Locked']})
  return true
 }
 if(a==='roomInvite'){
  dialog('Invite to this room',field('Username or friend code','handle','','text','required maxlength=29 list="roomFriends" autofocus placeholder="@username or #code"')+'<datalist id="roomFriends">'+activeFriends().map(x=>'<option value="'+esc(friendLabel(x.label))+'"></option>').join('')+'</datalist>'+'<p>They’ll see your invitation under Study rooms. Invited users may join even when the room is locked. You can find your friend code or username on the Friends page.</p>',v=>{
   requestRoom('invite',{handle:v.handle}).then(()=>toast('Invitation sent in Daybloom')).catch(e=>toast(e.message))
  },'Invite')
  return true
 }
 if(a==='roomRestore'||a==='roomErase'){await command(a==='roomRestore'?'restore':'erase',{tag:id});return true}
 return false
}
