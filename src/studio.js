let room=null,roomClock=0,lastSync=0,roomBusy=false,roomError='',lastPaint='',stream=null,received=null,watching=false,connectedShare='',soundtrack=null,peers=new Map(),connectionNote='',roomPoll=false
const roomClient=crypto.randomUUID()
let exitRequest=null
async function prepareExit(code){
 if(exitRequest?.code===code&&Date.now()-exitRequest.time<45000)return
 const opts=await signedOptions('/api/room',{method:'POST',headers:{'X-Daybloom':account,'Content-Type':'application/json'},body:JSON.stringify({code,op:'bye',client:roomClient}),keepalive:true})
 if(room?.code===code&&!signedOut)exitRequest={opts,code,time:Date.now()}
}
function closeRoomTab(){
 if(!room||signedOut)return
 if(exitRequest?.code===room.code)fetch('/api/room',exitRequest.opts).catch(()=>{})
 else requestRoom('bye').catch(()=>{})
}
const themes=['Lavender lake','Evergreen','Golden hour','Midnight','Snowfall','Fireplace','Café','Rainy window'],music=['Quiet','Soft piano','Slow synth','Gentle rain']
const roomLeft=()=>room.end?Math.max(0,Math.ceil((room.end-Date.now()-roomClock)/1000)):room.mins*60
const scene=roomScene
function studio(){
 if(room?.game)return pane('Game call in progress',blank('Your microphone and camera controls are in Games.')+strip(btn('go:Games','Back to game','primary'),btn('roomHang','Leave call','outline')))
 if(room?.direct)return '<section class="card">'+title('Private call · '+esc(friendLabel(room.title)),btn('go:Friends','Friends','soft'))+'</section>'+callPanel(room)
 if(!room)return `<div class="roomIntro">${scene(0)}<div><div class="date">${icon('users')}Study together</div><h2>Find your focus together.</h2><p>Study face to face, join by audio or just type in chat.</p></div></div>
 ${strip(btn('betaSession',icon('calendar-days',16)+'Schedule a session','outline'),btn('dbClub','Study partners','soft'))}<div class="notelist">
 <section class="card roomtile"><i class="tileicon purple">${icon('monitor',26)}</i><h2>Create a room</h2><p>Invite up to seven other people. As admin, you control the timer, music, scenery and screen sharing.</p>${btn('roomCreate',icon('plus',18)+'Create room','primary')}</section>
 <section class="card roomtile"><i class="tileicon mint">${icon('users',26)}</i><h2>Join with a code</h2><p>Use a room code from someone who already has Daybloom access. Your own notes and progress stay private.</p>${btn('roomJoin','Join room','soft')}</section></div>
 <p class="gap">Rooms last up to 24 hours. Anyone with a Daybloom account and the code can join an unlocked room.</p><div id="inviteList">${lobbyInvites()}</div>`
 let r=room,me=r.members.find(m=>m.tag===r.me),live=!!r.end&&roomLeft()>0
 let finished=r.end&&!live&&r.mins===25
 return `<section class="card studio">
 <div class="row heading wrapline"><div><h2>${esc(r.title)}</h2><small>${r.admin?'You’re the admin':'Study room'} · ${r.locked?'Locked':r.access==='Public'?'Public':r.access==='Password'?'Password required':'Open by code'} · ${r.permanent?'Saved group':'Expires '+new Date(r.expires).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</small></div>
 <div class="flex">${btn('roomCopy',esc(r.code)+icon('copy',16),'soft','Copy room code')}${btn('roomLeave',r.admin?'End room':'Leave','outline')}</div></div>
 ${roomError?'<p class="danger">'+esc(roomError)+'</p>':''}
 <div class="stage">${r.cover?customCover():scene(r.theme)}${dbRoomDecor()}<div class="stageContent"><span class="chip">${live?'In progress':r.end?'Round complete':r.mins===25?'Focus':'Break'}</span><div id="sharedTime"></div>
 ${r.admin?`<div class="flex wrapline">${r.end?btn('roomReset',icon('rotate-ccw',16)+'Reset','outline'):''}${!live?[25,5,15].map(m=>btn('roomStart:'+m,m===25?'Focus · 25m':'Break · '+m+'m',m===25?'primary':'outline')).join(''):''}</div>`:'<small>The admin runs the timer</small>'}</div></div>
 ${finished?(data['round'+r.end]?'<p>Round saved in Progress.</p>':btn('roomLog','I studied this round · Log 25 min','soft gap')):''}
 <div class="row wrapline gap"><div class="flex wrapline roomMusicBar">${roomSound(r)}${btn('moreBlocker',icon('shield-check',16)+'<span id="blockerState">Set up website blocker</span>','soft')}</div>
 ${r.admin?btn('roomShare',icon('screen-share')+(stream?'Stop sharing':'Share screen'),stream?'outline':'primary'):r.share?btn('roomWatch',watching?'Stop watching':'Watch screen','primary'):''}</div>
 ${r.share||stream?'<p>Only share with people you trust. Direct video connections can reveal your network address to the other participant.</p>':''}
 ${stream||watching?'<div class="screen"><video id="screen" autoplay muted playsinline controls></video><p id="connectionNote">'+esc(connectionNote)+'</p></div>':''}
 </section>
 ${callPanel(r)}${sharedSpace(r)}
 ${boardPanel(r)}
 <div class="notelist">${guestList(r)}
 <section class="card">${title('Room atmosphere')}<p>Background · ${r.cover?'Uploaded photo':themes[r.theme]} ${r.cover&&roomUrls.cover?.error?btn('photoRetry','Retry photo','link'):''}</p>
 <div class="themes">${themes.map((name,i)=>r.admin?btn('roomTheme:'+i,scene(i),!r.cover&&r.theme===i?'current':'',name):!r.cover&&i===r.theme?scene(i):'').join('')}</div>
 ${r.admin?btn('mediaUpload:cover',icon('upload',16)+'Upload photo','outline gap')+'<p>Soundtrack</p><div class="flex wrapline">'+music.map((name,i)=>btn('roomMusic:'+i,name,!r.track&&r.music===i?'soft':'outline')).join('')+btn('mediaUpload:track',icon('music',16)+'Upload MP3','outline')+'</div><p>Each person chooses whether to listen.</p>':'<p>The admin chooses the scene and soundtrack. Use Listen or Resume sound next to the timer. Check media volume if your phone is silent.</p>'}
 </section></div>`
}
async function requestRoom(op,details={},code=room?.code){
 let res=await personalFetch('/api/room',{method:'POST',headers:{'X-Daybloom':account,'Content-Type':'application/json'},body:JSON.stringify({code,op,client:roomClient,...details}),signal:AbortSignal.timeout(12000),keepalive:op==='phoneEnd'||op==='bye'||op==='call'||op==='unwatch'||op==='share'})
 if(res.status===401){lockAccount();throw Error('Sign in again')}
 let result=await res.json()
 if(!res.ok){
 if(op==='poll'&&[403,404].includes(res.status)&&code===room?.code){const direct=room.direct;clearRoom();toast(direct?'Call ended':result.error)}
 throw Object.assign(Error(result.error||'Try again'),{status:res.status})
 }
 return result
}
function showRoom(r,force=false){
 if(signedOut||r.direct&&(!activeCall||!r.members.some(m=>m.tag===r.me&&m.call===activeCall)))return
 let old=room;room=r;roomClock=r.now-Date.now();lastSync=Date.now();roomError=''
 paintTimer(r,old)
 prepareExit(r.code).catch(()=>{})
 if(!r.direct&&!r.game)sessionStorage.setItem(roomKey,r.code)
 refreshMedia()
 syncSound();paintMusicStrip()
 if(!r.admin&&watching&&r.share!==connectedShare)endStream()
 if(r.admin&&stream&&r.share!==connectedShare)endStream()
 syncCall()
 if(r.game){
  if(!onCall()){clearRoom();return}
  paintDock();gameCallPaint();return
 }
 if(!old?.members?.some(m=>m.call)&&r.members.some(m=>m.call)&&!activeCall)notify('Call started in '+r.title)
 if(boardOpen&&page==='Study rooms'&&JSON.stringify(old?.board)!==JSON.stringify(r.board))drawBoard()
 paintDock()
 if(page==='Study rooms'){
 let digest=JSON.stringify({...r,signals:null,chat:null,board:null,now:0,done:roomLeft()===0})
 if(!force&&lastPaint===digest&&JSON.stringify(old?.chat)!==JSON.stringify(r.chat)){
  let list=$('#messages')
  if(list){let tail=list.scrollHeight-list.scrollTop-list.clientHeight<45;list.innerHTML=chatHtml(r);if(tail)list.scrollTop=list.scrollHeight}
 }
 if(force||lastPaint!==digest){lastPaint=digest;render()}
 }
 handleConnections()
 roomUpdates(old,r)
}
function clearRoom(){
 paintTimer(null,room)
 const wasGame=room?.game,wasPhone=room?.direct
 if(!wasPhone)setRoomFollow('')
 if(wasPhone)document.getElementById?.("phoneModalControls")?.remove?.()
 stopMix()
 exitRequest=null
 boardOpen=false;stopCall(false);chatDraft='';inboxFetched=0;room=null;refreshMedia();sessionStorage.removeItem(roomKey);endStream();listen(0);lastPaint='';roomError='';render();if(wasPhone)restorePhoneRoom();if(wasGame)gameCallRestore()
}
async function resumeRoom(){
 let code=sessionStorage.getItem(roomKey)
 if(!code)return
 try{
 let r=await requestRoom('resume',{},code)
 if(r.admin&&r.share&&!r.members.find(m=>m.tag===r.me)?.call)r=await requestRoom('share',{value:false},code)
 else if(!r.admin&&r.members.find(m=>m.tag===r.me)?.watch)r=await requestRoom('unwatch',{},code)
 if(sessionStorage.getItem(roomKey+'-sound')===code)followRoom=code
 showRoom(r);goto('Study rooms')
 }catch{sessionStorage.removeItem(roomKey)}
}
async function pollRoom(){
 if(!room||roomBusy||roomPoll||signedOut)return
 roomPoll=true
 let prev=room
 try{let r=await requestRoom('poll',{...roomRead(),away:!stream&&!watching&&(page!==(room.game?'Games':'Study rooms')||document.hidden)});if(prev===room&&!roomBusy){if(r.closed){clearRoom();toast('Call ended')}else showRoom(r,!!roomError)}}
 catch(e){if(room&&room===prev){
  roomError='Reconnecting…'
  if(Date.now()-lastSync>60000){if(room.direct)return endPhone();if(room.game)return gameCallEnd();quietRoom()}
  if(page==='Study rooms')render();else paintDock()
 }}
 finally{roomPoll=false}
}
setInterval(()=>{if(room&&Date.now()-lastSync>(activeCall?850:stream||watching||page==='Study rooms'||followRoom===room.code||trackPlayer?1600:5000))pollRoom()},1000)
document.addEventListener('visibilitychange',()=>{if(room)pollRoom()})
async function command(op,details={}){
 if(roomBusy)throw Error('Please wait a moment.')
 roomBusy=true
 try{
 const code=room?.code
 let r=await requestRoom(op,details)
 if(code!==room?.code)return
 if(r.closed){const ended=op==='leave'&&room?.admin;clearRoom();toast(ended?'Room closed':'Left room');return}
 if(op==='share'&&details.value)connectedShare=r.share
 showRoom(r,op!=='board')
 }finally{roomBusy=false}
}
function roomForm(create,code=''){
 dialog(create?'Create a study room':'Join a study room',(create?field('Room name','title','','text','required maxlength=60 autofocus placeholder="Sunday study club"'):field('Room code','code',code,'text','required maxlength=14 autofocus autocapitalize="characters"'))+field('Your nickname in this room','alias',data.prefs.name,'text','required maxlength=24')+roomOptions(create)+(create?'':check('follow','Play the host’s piano, synth and rain on this device',true))+'<p>Others will see this nickname. Share room codes only with people you trust.</p>',v=>{
 if(roomBusy)return false
 const follow=!!v.follow
 if(follow)sound()
 roomBusy=true
 ;(async()=>{try{
 let r
 if(create){let created=await requestRoom('create',v);sessionStorage.setItem(roomKey,created.code);r=await requestRoom('poll',{},created.code)}
 else r=await requestRoom('join',{alias:v.alias,password:v.password},v.code.toUpperCase().replace(/[- ]/g,''))
 setRoomFollow(follow?r.code:'')
 ++inboxVersion;updateInvites(invitations.filter(i=>i.code!==r.code))
 modal.close();chatDraft='';showRoom(r,true)
 }catch(e){toast(e.message)}finally{roomBusy=false}})()
 return false
 },create?'Create room':'Join room')
}
async function studioAction(a,id){
 if(roomBusy){
  if(a==='roomShare'&&stream||a==='roomWatch'&&watching){
   const op=stream?'share':'unwatch'
   endStream();render()
   await requestRoom(op,{value:false})
   return
  }
  if(a==='roomHang'){stopCall();render()}
  else if(a==='roomDevice'&&captureBusy&&!localDevices[id])await changeDevice(id)
  else if(a==='roomDevice'&&localDevices[id]){stopTrack(id);render();requestRoom('media',{call:activeCall,device:id,value:false}).catch(()=>{})}
  else toast('Please wait a moment.')
  return
 }
 if(await groupAction(a,id))return
 if(a==='roomCreate')return roomForm(true)
 if(a==='roomJoin')return roomForm(false)
 if(!room)return
 if(a==='roomCopy'){try{await navigator.clipboard.writeText(room.code);toast('Code copied · Share with your study group')}catch{dialog('Room code',field('Copy this code','code',room.code,'text','readonly'))}}
 if(a==='roomLeave')dialog(room.admin?'End this room for everyone?':'Leave room?','<p>'+(room.admin?'The code will stop working and the room will close.':'You’ll need the code to rejoin.')+'</p>',()=>command('leave').catch(e=>toast(e.message)),room.admin?'End room':'Leave')
 if(a==='roomLock'){if(room.share&&room.locked)return toast('Stop sharing before unlocking');await command('lock',{value:!room.locked})}
 if(a==='roomRemove')dialog('Remove member?','<p>They will leave the room and call. They can’t rejoin with this account until you allow them back.</p>',()=>command('remove',{tag:id}).catch(e=>toast(e.message)),'Remove')
 if(a==='roomStart'||a==='roomReset'||a==='roomTheme'||a==='roomMusic'){
 if(a==='roomMusic'&&+id)followSound(room.code)
 await command(a.slice(4).toLowerCase(),{value:+id})
 }

 if(a==='roomShare'){
 if(stream){endStream();render();return command('share',{value:false})}
 if(!navigator.mediaDevices?.getDisplayMedia||!window.RTCPeerConnection)return toast('Use a supported desktop browser to share your screen.')
 dialog('Share a tab or window','<p>To watch together, choose a video tab and include tab audio. All current members can watch. Close private tabs and notifications first. Direct connections may reveal your network address. Sharing continues across Daybloom sections. Anything visible in the selected tab or window may be seen by others. Sharing locks the room.</p>'+check('withAudio','Include tab audio if available',false),v=>startStream(!!v.withAudio).catch(e=>toast(e.message)),'Choose screen')
 }
 if(a==='roomWatch'){
 if(watching){endStream();render();return command('unwatch')}
 if(!window.RTCPeerConnection)return toast('Screen viewing unavailable on this browser')
 await loadRelay();connectedShare=room.share;watching=true;connectionNote='Connecting to the admin…'
 try{await command('watch',{share:room.share})}catch(e){endStream();throw e}
 }
 if(a==='roomLog'&&room.end&&room.mins===25&&roomLeft()===0&&!data['round'+room.end]){
 const before=workBefore()
 change({kind:'focus',id:'round'+room.end,at:room.end,date:day(new Date(room.end)),name:room.title,cat:'Study',study:true});cheerForWork(before,'Study round logged!')
 }
}
function paintRoom(){
 if(!room||page!=='Study rooms')return
 let clockEl=$('#sharedTime')
 if(clockEl){
 const current=clock(roomLeft())
 if(clockEl.textContent!==current)clockEl.textContent=current
 }
 let v=$('#screen'),source=stream||received
 if(v&&source&&v.srcObject!==source){v.srcObject=source;v.muted=!!stream;v.play().catch(()=>{v.muted=true;v.play().catch(()=>{});connectionNote='Use video controls to enable sound.'})}
 if($('#connectionNote'))$('#connectionNote').textContent=connectionNote
}
function musicStrip(){
 if(page==='Study rooms'||!room||room.direct)return ''
 const playing=room.track?!!trackPlayer:followRoom===room.code&&room.music
 const layers=mixBus?.levels.some(n=>n>0)
 if(!playing&&!layers)return ''
 const resume=!room.track&&soundtrack?.ctx.state!=='running'
 return '<div class="miniMusic">'+btn('go:Study rooms',icon('headphones',16)+'<span>'+(!playing?'Personal mix':room.track?'Room MP3':music[room.music])+'</span>','link','Return to study room')+
 (playing?'<input id="'+(room.track?'trackLevel':'ambientLevel')+'" aria-label="Room music volume" type="range" min="0" max="1" step=".05" value="'+(room.track?trackPlayer.volume:roomLevel)+'">'+(resume?ib('roomResumeAudio','play','Resume music'):'')+ib(room.track?'mp3Play':'roomListen','volume-x','Stop room music'):'')+
 (layers?btn('lifeMix','Mixer','soft'):'')+'</div>'
}
function paintMusicStrip(){
 const host=$('#musicBar')
 if(!host||page==='Study rooms')return
 const state=[room?.code,room?.music,room?.track?.id,followRoom,!!trackPlayer,soundtrack?.ctx.state,!!mixBus?.levels.some(x=>x)].join(':')
 if(host.dataset&&host.dataset.state!==state){host.dataset.state=state;host.innerHTML=musicStrip()}
}
let followRoom=''
function roomAudioHtml(r){
 const following=followRoom===r.code
 const playing=following&&soundtrack?.id===r.music&&soundtrack.ctx.state==='running'
 const resume=following&&r.music&&!playing
 const label=resume?'Resume sound':following?'Mute':r.music?'Listen':'Enable music'
 const state=playing?(roomLevel?'Playing here':'Volume is zero'):resume?'Tap to allow audio':following?'Following host':'Off on this device'
 return '<div class="roomTuneInfo"><b>'+music[r.music]+'</b><small>'+state+'</small></div>'+
 btn(resume?'roomResumeAudio':'roomListen',icon(playing&&roomLevel?'volume-2':'volume-x',16)+label,resume||!following?'primary':'soft')+
 (resume?btn('roomListen','Mute','link'):'')+
 (following&&r.music?'<input id="ambientLevel" type="range" min="0" max="1" step=".05" aria-label="Soundtrack volume" value="'+roomLevel+'">':'')
}
function roomAudioPaint(){
 paintMusicStrip()
 const slot=$('#roomTune')
 if(slot&&room&&!room.track&&!room.direct&&page==='Study rooms')slot.innerHTML=roomAudioHtml(room)
}
function setRoomFollow(code){
 followRoom=code
 try{if(code)sessionStorage.setItem(roomKey+'-sound',code);else sessionStorage.removeItem(roomKey+'-sound')}catch{}
}
function followSound(code){
 setRoomFollow(code)
 if(!roomLevel)roomLevel=.55
 sound()
}
function syncSound(){
 if(!room||room.direct||room.track||followRoom!==room.code||!room.music){
 if(soundtrack)listen(0)
 return
 }
 if(!localTimer||localTimer.state==='closed'){roomAudioPaint();return}
 if(soundtrack?.id!==room.music||soundtrack.ctx!==localTimer){
 if(localTimer.state!=='running')localTimer.resume().catch(()=>{})
 listen(room.music);roomAudioPaint()
 }
}
function toggleSound(resume){
 if(!room||room.direct||room.track)return
 if(!resume&&followRoom===room.code)setRoomFollow('')
 else followSound(room.code)
 syncSound();roomAudioPaint()
}
function listen(id){
 if(soundtrack){
 const prev=soundtrack;soundtrack=null
 clearInterval(prev.beat);prev.master.disconnect()
 prev.source?.stop()
 prev.ctx.removeEventListener('statechange',roomAudioPaint)
 }
 if(id){
 let ctx=localTimer,master=ctx.createGain(),beat,source
 master.gain.value=roomLevel*.32;master.connect(ctx.destination)
 ctx.addEventListener('statechange',roomAudioPaint)
 if(id===3){
 source=softShower(ctx,master)
 }else{
 let j=0,notes=[48,55,64,67,62,55,64,55,45,52,60,64,67,60,64,52,41,48,57,60,64,57,60,48,43,50,59,62,69,62,59,50]
 const play=()=>{if(ctx.state!=='running')return;let t=ctx.currentTime,freq=440*Math.pow(2,(notes[j++%notes.length]-69)/12)
 for(let [ratio,amp] of (id===1?[[1,.46],[2,.075],[3,.018]]:[[1,.27],[1.004,.18],[.5,.1]])){
 let osc=ctx.createOscillator(),gain=ctx.createGain();osc.frequency.value=freq*ratio;osc.connect(gain);gain.connect(master)
 gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(amp,t+(id===1?.018:.65));gain.gain.exponentialRampToValueAtTime(.0001,t+4);osc.start(t);osc.stop(t+4.1)
 }}
 play();beat=setInterval(play,id===1?480:900)
 }
 soundtrack={ctx,master,beat,id,source}
 }
}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&room&&followRoom===room.code&&!room.track&&room.music){
 localTimer?.resume().catch(()=>{});syncSound()
 }
})
function shareNotice(){
 if(!room||!stream&&!watching)return ''
 return '<div id="shareNotice" role="status">'+btn('go:Study rooms',icon('screen-share',17)+(stream?'Sharing screen':'Watching screen'),'link','Return to study room')+btn(stream?'roomShare':'roomWatch',stream?'Stop sharing':'Stop watching','outline')+'</div>'
}
function endStream(){
 $('#shareNotice')?.remove?.()
 for(let pc of peers.values())pc.close()
 peers.clear()
 let old=stream;stream=received=null;watching=false;connectedShare='';connectionNote=''
 old?.getTracks().forEach(t=>t.stop())
}
function quietRoom(keepCall=false,keepMusic=false){
 if(!keepMusic){stopMix();stopTrackPlayer()}
 if(!keepCall)stopCall()
 if(!signedOut&&(stream||watching))requestRoom(stream?'share':'unwatch',{value:false}).catch(()=>{})
 endStream()
 if(soundtrack&&!keepMusic)listen(0)
}
async function startStream(withAudio=false){
 let code=room?.code,capture
 try{capture=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:12,width:{ideal:1280}},audio:withAudio})}
 catch{toast('Screen sharing cancelled or unavailable. Try a desktop browser.');return}
 await loadRelay()
 if(room?.code!==code||page!=='Study rooms'||roomBusy){capture.getTracks().forEach(t=>t.stop());return}
 stream=capture;connectionNote=capture.getAudioTracks?.().length?'Sharing with audio':'Sharing video only'
 capture.getVideoTracks()[0].onended=()=>{if(stream===capture){endStream();render();command('share',{value:false}).catch(()=>{})}}
 try{await command('share',{value:true})}catch(e){endStream();throw e}
}
function handleConnections(){
 if(!room.share||(!stream&&!watching))return
 let targets=room.members.filter(m=>m.watch&&m.active&&(room.admin?!m.host:m.tag===room.me))
 for(let [k,pc] of peers)if(!targets.some(t=>t.watch===k)){pc.close();peers.delete(k)}
 for(let m of targets){
 let pc=peers.get(m.watch)
 if(!pc&&(room.admin||m.offer))connectPeer(m).catch(()=>{connectionNote='Connection failed. Stop and reconnect or try another network.'})
 else if(pc&&room.admin&&m.answer&&!pc.remoteDescription&&!pc.answering){
 pc.answering=true;pc.setRemoteDescription({type:'answer',sdp:m.answer}).catch(()=>{connectionNote='Viewer could not connect. Ask them to reconnect.'})
 }
 }
}
async function connectPeer(m){
 let pc=new RTCPeerConnection({iceServers:relayServers}),host=room.admin,code=room.code
 peers.set(m.watch,pc)
 pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')connectionNote='Direct connection unavailable. Try another network.'}
 if(host)stream.getTracks().forEach(t=>pc.addTrack(t,stream))
 else{
 pc.ontrack=e=>{if(peers.get(m.watch)===pc){received=e.streams[0]||new MediaStream([e.track]);connectionNote='Watching the admin’s screen';paintRoom()}}
 await pc.setRemoteDescription({type:'offer',sdp:m.offer})
 }
 await pc.setLocalDescription(host?await pc.createOffer():await pc.createAnswer())
 await new Promise(resolve=>{if(pc.iceGatheringState==='complete')resolve();else{pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')resolve()};setTimeout(resolve,4500)}})
 if(peers.get(m.watch)!==pc||room?.code!==code)return
 await requestRoom(host?'offer':'answer',{tag:m.tag,watch:m.watch,sdp:pc.localDescription.sdp})
}
