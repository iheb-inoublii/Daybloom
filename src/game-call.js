// Call surface lives outside the frequently replaced game board.
let gameCallStarting=false,gameCallSmall=false,gameCallGrid=false,gameCallNames=[],gamePrevious=''
function wolfRule(g){
 if(g?.game!==0||['end','lobby'].includes(g.phase))return ''
 return g.players[g.me].out?'Spectating':g.phase==='night'?'Night':''
}
function gameSilence(){
 if(!room?.game||!onCall())return ''
 return arcadeRoom?.code===room.game&&arcadeRoom.step>room.gameStep?wolfRule(arcadeRoom):selfMember()?.silenced||''
}
function applyGameSilence(){
 if(!room?.game||!onCall())return
 const paused=!!gameSilence()
 for(const k of ['mic','cam']){
  const t=localDevices[k]
  if(!t||t.enabled!==paused)continue
  t.enabled=!paused
  for(const p of links.values())p.senders[k]?.replaceTrack(paused?null:t).catch(()=>{})
 }
}
function gameCallLive(){
 return !!(room?.game&&room.game===arcadeRoom?.code&&onCall())
}
function gameCallPaint(){
 const slot=$('#gameVoice')
 if(page!=='Games'||!slot)return
 if(!arcadeRoom){slot.hidden=true;slot.innerHTML='';slot.dataset.state='';return}
 slot.hidden=false
 const live=gameCallLive(),rule=live?gameSilence():wolfRule(arcadeRoom)
 const state=live?JSON.stringify([rule,activeCall,room.admin,room.members.map(m=>[m.tag,m.alias,m.call,m.mic,m.cam,m.micLocked,m.camLocked]),room.backup,room.peerKey,!!localDevices.mic,!!localDevices.cam,captureBusy,queuedDevice,gameCallSmall,gameCallGrid,roomError]):
 JSON.stringify([rule,arcadeCode,gameCallStarting,gameCallNames,!!activeCall,!!room?.direct,!!stream,watching])
 if(slot.dataset.state===state){if(live)drawTiles();return}
 slot.dataset.state=state
 slot.className=live?'gvLive'+(gameCallSmall?' gvSmall':'')+(gameCallGrid?' gvGrid':''):''
 if(!live){
  const count=gameCallNames.length
  const actions=gameCallStarting?'<b>Connecting…</b>':activeCall||room?.direct||stream||watching?
   blank('End your current call or screen share before joining the game call.'):
   rule?btn('gvListen',rule+' · Listen only','soft'):
   '<div class="arFlex">'+btn('gvAudio',icon('mic',16)+'Voice','soft','Join with microphone')+btn('gvVideo',icon('video',16)+'Video','primary','Join with microphone and camera')+btn('gvListen','Listen only','link')+'</div>'
  slot.innerHTML='<section class="card gvIntro"><div><b>'+icon('headphones',18)+' Game call'+(count?' · '+count+' in call':'')+'</b><small>'+esc(count?gameCallNames.join(', '):'Talk while you play')+'</small></div>'+actions+
   '<details><summary>How joining works</summary><small>Voice requests your mic. Video requests both mic and camera. Listen only starts with both off. In Werewolf, devices pause at night and resume at sunrise for surviving players. Spectators can only watch and listen until the game ends. Direct calls can expose network addresses to other callers. Daybloom uses Cloudflare and Google STUN for network discovery.</small></details></section>'
  return
 }
 const members=room.members.filter(m=>m.call)
 const controls=room.admin&&members.length>1?btn('gvHost',icon('settings',15)+'Host','outline'):''
 const panel=callPanel(room)
 slot.innerHTML=(rule?'<p role="status">'+(rule==='Night'?'🌙 Night · Mic and camera paused until sunrise.':'Spectating · Watch and listen until the round ends.')+'</p>':'')+'<div class="gvToolbar">'+btn('gvSmall',icon(gameCallSmall?'expand':'video',16)+(gameCallSmall?'Expand':'Minimize'),'link')+
 (members.length>1&&!gameCallSmall?btn('gvGrid',gameCallGrid?'Filmstrip':'Grid','link'):'')+controls+'</div>'+panel
 for(const button of slot.querySelectorAll('.mediaButtons button')){
  if(!button.getAttribute('aria-label'))button.setAttribute('aria-label',button.textContent.trim())
  if(!button.title)button.title=button.getAttribute('aria-label')
 }
 drawTiles()
}
async function gameCallStart(mode){
 if(gameCallStarting||roomBusy||activeCall||stream||watching||phoneRing||room?.direct)return toast('Finish the current call or share first.')
 if(!window.RTCPeerConnection)return toast('This browser does not support calls.')
 const game=arcadeRoom?.code
 if(!game)return
 sound()
 gameCallStarting=roomBusy=true;gameCallSmall=gameCallGrid=false;gameCallPaint()
 const code='GC'+game
 let joined
 try{
  const r=await requestRoom('gameCall',{},code)
  joined=r.members.find(m=>m.tag===r.me)?.call
  if(!joined||r.game!==game)throw Error('Could not join this game call.')
  await loadRelay(code)
  if(arcadeCode!==game||signedOut||page!=='Games'||activeCall){
   await requestRoom('call',{call:joined,value:false},code).catch(()=>{})
   return
  }
  if(room){gamePrevious=room.code;quietRoom(true)}
  activeCall=joined
  showRoom(r,true)
 }catch(e){toast(e.message)}
 finally{gameCallStarting=roomBusy=false;gameCallPaint()}
 if(joined&&activeCall===joined&&mode!=='listen'){
  await changeDevice('mic')
  if(mode==='video'&&activeCall===joined&&arcadeCode===game)await changeDevice('cam')
 }
}
async function gameCallEnd(){
 if(!room?.game)return
 const code=room.code,call=activeCall
 clearRoom()
 if(call)await requestRoom('call',{call,value:false},code).catch(()=>{})
}
function gameCallRestore(){
 const old=gamePrevious;gamePrevious=''
 if(!old||signedOut)return
 requestRoom('resume',{},old).then(r=>{if(!room&&!roomBusy&&!signedOut)showRoom(r,true)}).catch(()=>{})
}
function gameControls(a){
 if(a==='gvAudio'||a==='gvVideo'||a==='gvListen')return gameCallStart(a.slice(2).toLowerCase()).catch(e=>toast(e.message))
 if(!gameCallLive())return
 if(a==='gvSmall')gameCallSmall=!gameCallSmall
 if(a==='gvGrid')gameCallGrid=!gameCallGrid
 if(a==='gvHost'&&room.admin){
  dialog('Call controls',blank('You can turn devices off. Players must turn them back on themselves once allowed.')+room.members.filter(m=>m.call&&!m.host).map(m=>listRow(m.alias,'',roomTools(m))).join(''))
  return
 }
 gameCallPaint()
}
