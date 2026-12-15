if(typeof navigator!=='undefined'&&navigator.serviceWorker?.addEventListener){
 navigator.serviceWorker.addEventListener('message',async event=>{
 if(!event.isTrusted||!event.source||event.source.scriptURL!==location.origin+'/sw.js')return
 const msg=event.data
 if(msg?.type==='voiceRefresh'){socialAt=0;return}
 if(msg?.type==='chatRefresh'){socialAt=0;if(room)pollRoom();return}
 if(!['voiceClick','chatClick','missedClick'].includes(msg?.type))return
 for(let n=0;n<80&&(!ready||!data.prefs||!account);n++)await new Promise(ok=>setTimeout(ok,250))
 if(!ready||signedOut||!data.prefs)return
 if(msg.type==='missedClick'){
  for(let n=0;n<4&&!activeFriends().some(f=>f.thread===msg.thread);n++){
   if(await refreshSocial())break
   await new Promise(ok=>setTimeout(ok,350))
  }
  if(msg.action==='callback'&&activeFriends().some(f=>f.thread===msg.thread))return returnCall(msg.thread)
  return goto('Reminders')
 }
 if(msg.type==='chatClick'){
  if(msg.thread?.startsWith('room-')){
   if(room&&'room-'+room.code===msg.thread)return openChat(msg.thread)
   if(!room)goto('Study rooms')
   return toast('Open the invited room to see its messages.')
  }
  await refreshSocial()
  return openChat(msg.thread)
 }
 if(activeCall)return
 readThread=''
 for(let n=0;n<4;n++){
 if(await refreshSocial())break
 await new Promise(ok=>setTimeout(ok,400))
 }
 if(phoneRing?.incoming&&phoneRing.code===msg.code){
 if(msg.action==='answer')await phoneAction('phoneAnswer').catch(e=>toast(e.message))
 else if(msg.action==='decline')await phoneAction('phoneEnd').catch(e=>toast(e.message))
 }else if(!activeCall)toast('This call has already ended.')
 })
}
function closeCallAlert(code){
 if(typeof navigator==='undefined'||!navigator.serviceWorker?.getRegistration)return
 navigator.serviceWorker.getRegistration().then(async reg=>{
 if(reg?.getNotifications)for(const n of await reg.getNotifications({tag:'phone'}))if(n.data?.code===code)n.close()
 }).catch(()=>{})
}

let phoneRing=null,phonePosting=false,phoneCheck=false,phoneOldRoom=''
let ringBus=null,ringStamp='',ringLast=0,ringStart=0,connectedSince=0
const phoneIgnored=new Map()
function silencePhone(){
 ringBus?.disconnect();ringBus=null
}
function phoneTone(kind,preview=false){
 if((!preview&&alertPrefs.calls===false)||!alertPrefs.volume)return
 const ctx=localTimer
 if(!ctx||ctx.state!=='running')return
 silencePhone()
 const bus=ringBus=ctx.createGain(),start=ctx.currentTime+.015
 bus.connect(ctx.destination);bus.gain.value=.18*alertPrefs.volume/100
 const notes=kind==='connected'?[[0,622,.15],[.12,932,.36]]:kind==='incoming'?[[0,659,.22],[.14,988,.31],[.46,784,.2],[.59,988,.42]]:[[0,440,.47],[0,554,.47],[.64,440,.47],[.64,554,.47]]
 for(const [offset,hz,duration] of notes){
 const o=ctx.createOscillator(),g=ctx.createGain(),at=start+offset
 o.frequency.value=hz;o.connect(g);g.connect(bus)
 g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(.68,at+.035)
 g.gain.setValueAtTime(.63,at+duration*.52);g.gain.exponentialRampToValueAtTime(.0001,at+duration)
 o.start(at);o.stop(at+duration+.01)
 }
}
function phoneAudio(){
 const now=Date.now(),connected=!!activeCall&&(!!bridge?.key||[...links.values()].some(p=>p.pc.connectionState==='connected'))
 const mode=phoneRing?phoneRing.incoming?'incoming':'calling':activeCall?connected?'connected':'calling':''
 const stamp=mode+(phoneRing?.code||activeCall)
 if(stamp!==ringStamp){
 const wasLive=connectedSince
 silencePhone();ringStamp=stamp;ringLast=0;ringStart=now;connectedSince=connected?now:0
 if(connected&&!wasLive)phoneTone('connected')
 }
 if(mode&&mode!=='connected'&&now-ringLast>3300&&now-ringStart<(phoneRing?40000:16000)&&localTimer?.state==='running'){
 ringLast=now;phoneTone(mode)
 }
 const el=$('#phoneDuration')
 if(el)el.textContent=connected?clock(Math.floor((now-connectedSince)/1000)):[...connections.values()].some(s=>s.failed)?'Retry call':'Connecting…'
}
function phonePanel(){
 const el=document.getElementById?.('phoneRing')
 if(!el)return
 const p=phoneRing
 if(p&&modal.open)modal.prepend(el)
 el.hidden=!p
 if(!p){el.innerHTML='';return}
 el.innerHTML='<div class="phWho">'+icon('phone-call',23)+'<div><small>'+(p.incoming?'Incoming voice call':'Calling…')+'</small><b>'+esc(friendLabel(p.label))+'</b></div></div>'+
 '<small>Microphone on when answered · Camera off. Direct calls can reveal your network address to each other.</small>'+
 strip(p.incoming?btn('phoneAnswer',icon('phone-call',17)+'Answer','primary'):'',btn('phoneEnd',icon('phone-off',17)+(p.incoming?'Decline':'Cancel'),'outline danger'))
}
function phoneShow(p){
 readThread=''
 phoneRing=p;phonePanel();phoneAudio()
 if(p.incoming&&document.hidden&&!localStorage.getItem("voiceEnabled"+account)&&window.Notification?.permission==='granted')try{new Notification('Incoming Daybloom call',{body:friendLabel(p.label),tag:'phone',silent:true})}catch{}
}
function phoneReset(text){
 if(phoneRing?.incoming)closeCallAlert(phoneRing.code)
 if(phoneRing)phoneIgnored.set(phoneRing.code,Date.now()+45000)
 phoneRing=null;phonePanel();phoneAudio()
 if(text)toast(text)
}
function phoneUnavailable(){return !!(activeCall||roomBusy||stream||watching||room?.direct)}
function phoneInbox(fresh){
 const pending=fresh.phone
 for(const [key,until] of phoneIgnored)if(until<Date.now())phoneIgnored.delete(key)
 if(phonePosting||phoneRing&&!phoneRing.incoming)return
 if(phoneRing&&pending?.code!==phoneRing.code)phoneReset('Call ended')
 if(!pending||phoneRing||phoneIgnored.has(pending.code)||activeCall&&room?.code===pending.code)return
 const friend=fresh.contacts.find(f=>f.thread===pending.thread&&f.state==='active')
 if(!friend||phoneUnavailable())return
 phoneShow({...pending,incoming:true,label:friend.label,until:Date.now()+pending.left})
}
async function phoneEnter(r,p){
 if(phoneRing!==p||signedOut||phoneUnavailable()){
 requestRoom('phoneEnd',{},p.code).catch(()=>{})
 if(phoneRing===p)phoneReset('Call cancelled')
 return
 }
 roomBusy=true
 try{
 await loadRelay(p.code)
 if(phoneRing!==p||signedOut)return
 r=await requestRoom('poll',{},p.code)
 if(phoneRing!==p||signedOut)return
 if(r.closed||!r.direct)return phoneReset('Call ended')
 if(modal.open&&p.incoming){
 const controls=document.createElement('div')
 controls.id='phoneModalControls'
 controls.innerHTML=strip(btn('roomDevice:mic','Toggle mic','soft'),speakerButton(),btn('roomHang','Hang up','outline danger'))
 modal.prepend(controls)
 }
 if(room){phoneOldRoom=room.code;quietRoom(true)}
 phoneReset()
 activeCall=r.members.find(m=>m.tag===r.me).call
 showRoom(r,true)
 readThread=''
 paintDock();phoneAudio()
 }catch(e){if(phoneRing===p)phoneReset('Call ended');requestRoom('phoneEnd',{},p.code).catch(()=>{})}
 finally{roomBusy=false}
 if(room?.code===p.code&&onCall()&&!localDevices.mic)changeDevice('mic').catch(e=>toast(e.message))
}
async function phoneAction(a,id){
 if(a==='phoneEnd'){
 const p=phoneRing
 if(p){phoneReset();await requestRoom('phoneEnd',{},p.code).catch(()=>{})}
 return
 }
 if(a==='phonePreview'){sound();await localTimer?.resume();phoneTone(id,true);return}
 if(phonePosting)return
 if(!window.RTCPeerConnection)return toast('This browser does not support calls.')
 if(phoneUnavailable())return toast('End the current call or screen share first.')
 sound()
 phonePosting=true
 try{
 if(a==='phoneDial'){
 if(phoneRing)return toast('You already have a call.')
 const f=activeFriends().find(x=>x.thread===id)
 if(!f)return
 const reply=await requestRoom('phoneDial',{thread:id})
 if(signedOut||phoneUnavailable()){requestRoom('phoneEnd',{},reply.code).catch(()=>{});return}
 phoneShow({code:reply.code,thread:id,label:f.label,until:Date.now()+40000})
 }else if(a==='phoneAnswer'&&phoneRing?.incoming){
 const p=phoneRing
 silencePhone()
 const r=await requestRoom('phoneAnswer',{},p.code)
 await phoneEnter(r,p)
 }
 }catch(e){phoneReset(e.status===404?'Call ended':e.message)}
 finally{phonePosting=false}
}
async function phoneTick(){
 if(!ready||signedOut){if(phoneRing)phoneReset();return}
 phoneAudio()
 const p=phoneRing
 if(!p||phonePosting||phoneCheck)return
 if(Date.now()>p.until){phoneReset('No answer');socialAt=0;return}
 if(p.incoming)return
 phoneCheck=true
 try{
 const r=await requestRoom('phoneWait',{},p.code)
 if(!r.ringing&&r.direct&&phoneRing===p)await phoneEnter(r,p)
 }catch(e){if(phoneRing===p&&[404,403,409].includes(e.status))phoneReset('Call ended')}
 finally{phoneCheck=false}
}
function endPhone(){
 const code=room?.code
 if(!room?.direct)return
 clearRoom();requestRoom('phoneEnd',{},code).catch(()=>{}).finally(()=>{socialAt=0})
}
function restorePhoneRoom(){
 const old=phoneOldRoom;phoneOldRoom=''
 if(!old||signedOut)return
 requestRoom('resume',{},old).then(r=>{if(!room&&!roomBusy&&!signedOut)showRoom(r,true)}).catch(()=>{})
}
setInterval(phoneTick,1000)
window.addEventListener('pagehide',()=>{if(phoneRing&&!phoneRing.incoming)requestRoom('phoneEnd',{},phoneRing.code).catch(()=>{});silencePhone()})
