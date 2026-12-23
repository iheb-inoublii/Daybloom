let circle={label:'',contacts:[],messages:[],thread:''},chatThread='',circleError='',socialAt=0,socialSeq=0,socialPosting=false
const drafts=new Map()
const sendingDM=new Map(),receivingDM=new Set()
let typingThread='',typingSent=0,typingTimer,typingRequest=Promise.resolve(),remoteTypingTimer
function signalTyping(thread,active){
 typingRequest=typingRequest.catch(()=>{}).then(()=>{
  if(!signedOut&&(!active||typingThread===thread))return contactApi('typing',{thread,active})
 }).catch(()=>{})
}
function stopTyping(){
 clearTimeout(typingTimer)
 if(typingThread)signalTyping(typingThread,false)
 typingThread='';typingSent=0
}
function typingInput(value){
 if(!value.trim()||!currentFriend()||document.hidden)return stopTyping()
 if(typingThread!==chatThread)stopTyping()
 typingThread=chatThread
 if(Date.now()-typingSent>=2200){
  typingSent=Date.now();signalTyping(typingThread,true)
 }
 clearTimeout(typingTimer)
 typingTimer=setTimeout(stopTyping,3200)
}
function dmActivity(f){
 const pending=sendingDM.get(f.thread)
 if(pending)return pending.failed?'Send unconfirmed '+btn('friendRetry:'+f.thread,'Retry','soft'):'Sending…'
 return f.typing?'<span class="typingDots" aria-hidden="true"><i></i><i></i><i></i></span>'+esc(f.group?'Someone':displayChat(f))+' is typing…':''
}
function paintDMActivity(){
 const f=currentFriend(),el=$('#dmActivity')
 if(!el||!f)return
 const html=dmActivity(f)
 if(el.innerHTML!==html)el.innerHTML=html
}
function receivedDM(fresh){
 for(const f of fresh.contacts){
  const ticket=f.ticket
  if(ticket&&!receivingDM.has(ticket)){
   receivingDM.add(ticket)
   fetch('/api/delivered',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ticket}),signal:AbortSignal.timeout(8000)}).catch(()=>{}).finally(()=>receivingDM.delete(ticket))
  }
 }
 const pending=sendingDM.get(fresh.thread)
 if(pending&&fresh.messages.some(m=>m.mine&&m.info?.clientId===pending.id))finishDM(fresh.thread,pending)
 clearTimeout(remoteTypingTimer)
 if(fresh.contacts.some(f=>f.typing))remoteTypingTimer=setTimeout(()=>{
  if(circle!==fresh)return
  for(const f of fresh.contacts)f.typing=false
  paintDMActivity()
  if(page==='Friends'&&$('#friendsList'))$('#friendsList').innerHTML=friendList()
 },5500)
}
const friendLabel=t=>t?.startsWith('#')?t:'@'+(t||'')
const currentFriend=()=>circle.contacts.find(c=>c.thread===chatThread&&(c.state==='active'||c.group))
const activeFriends=()=>circle.contacts.filter(c=>c.state==='active')
function friendBadge(){
 let count=sum(circle.contacts,x=>x.unread+Number(x.state==='incoming'))
 return count?'<span class="socialCount">'+count+'</span>':''
}
function friendIdentity(f){
 if(f.group)return '<span class="friendFace">'+icon('users',19)+'</span><span class="friendName"><b>'+esc(f.label)+'</b><small>'+(f.typing?'Typing…':f.total+' members')+'</small></span>'
 let active=f.state==='active',face=active&&photos.get(f.label)
 return '<span class="friendFace">'+(face?'<img alt="" src="'+esc(face)+'">':esc((f.displayName||f.label).replace('#','').slice(0,1).toUpperCase()))+(active&&f.online?'<i></i>':'')+'</span><span class="friendName"><b>'+esc(displayChat(f))+'</b><small>'+(active?(f.typing?'Typing…':f.online?esc(f.presence||'Online'):'Offline'):({incoming:'Wants to connect',sent:'Request sent',blocked:'Blocked'})[f.state])+'</small></span>'
}
function friendList(){
 const active=activeFriends().filter(x=>!dbArchived(x)),others=circle.contacts.filter(c=>!c.group&&c.state!=='active')
 return groupList()+title('Friends','<small>'+active.filter(f=>f.online).length+' online · '+active.length+' total</small>')+
 active.map(f=>btn('friendOpen:'+f.thread,friendIdentity(f)+(f.unread?'<span class="socialCount">'+f.unread+'</span>':icon('message-circle',18)),'friendRow '+(f.thread===chatThread?'reading':''),'Message '+displayChat(f))).join('')+
 (active.length?'':'<p>Share your username or code with someone you study with. Once you both connect, you can chat here.</p>')+
 (others.length?'<h2 class="gap">Requests & privacy</h2>'+others.map(f=>'<div class="requestLine"><div class="flex">'+friendIdentity(f)+'</div><div class="flex">'+
 (f.state==='incoming'?btn('friendAccept:'+f.thread,'Accept','soft')+btn('friendBlock:'+f.thread,'Block','link'):'')+btn('friendRemove:'+f.thread,f.state==='blocked'?'Unblock':f.state==='sent'?'Cancel':'Decline','outline')+'</div></div>').join(''):'')
}
function callLabel(state,incoming,duration){
 const length=Number.isFinite(duration)?' · '+(duration>=3600?Math.floor(duration/3600)+':':'')+pad(Math.floor(duration/60)%60)+':'+pad(duration%60):''
 return state==='ringing'?(incoming?'Incoming call':'Calling…'):
  state==='declined'?(incoming?'You declined the call':'Call declined'):
  state==='missed'?(incoming?'Missed call':'No answer'):
  (incoming?'Incoming call':'Outgoing call')+(length||' · Answered')
}
function callRecord(m){
 const state=m.info.call,incoming=!m.mine
 const label=callLabel(state,incoming,m.info.duration)
 const when=new Date(m.sent).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})
 const missed=state==='missed'||state==='declined'
 return '<div class="callRecord '+(missed?'missed':'')+'">'+icon(missed?'phone-off':'phone-call',19)+'<div><strong>'+label+'</strong><small>'+esc(when)+'</small></div>'+
 (missed?btn('phoneDial:'+chatThread,incoming?'Call back':'Retry','soft'):'')+'</div>'
}
function friendMessages(){
 return albumRows(circle.thread===chatThread?circle.messages:[]).map(m=>m.info?.call?callRecord(m):'<div data-mid="'+m.seq+'" class="bubble '+(m.mine?'own':'')+'" '+(!m.mine&&m.unread?'data-unseen="'+(m.lastSeq||m.seq)+'"':'')+'><div>'+(m.author&&!m.mine?'<b>'+esc(friendLabel(m.author))+'</b><br>':'')+(m.info?.pinned?'📌 ':'')+chatBody(m.message)+arcadeInvitation(m.message)+'</div>'+albumContent(m,false)+'<small>'+new Date(m.sent).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})+'</small>'+(m.mine?currentFriend()?.group?receipt(m.views,true):receipt(!m.unread,false,m.delivered):'')+'</div>').join('')||empty('message-circle',circle.thread===chatThread?'Say hello':'Opening chat…')
}
function friendPanel(){
 const f=currentFriend()
 if(!f)return empty('messages-square','Direct messages','Select a friend to open your conversation.')
 return '<div class="row"><div class="flex" id="activePerson">'+friendIdentity(f)+'</div><div class="flex">'+(f.group?btn('talkMembers','Members','soft'):ib('phoneDial:'+f.thread,'phone-call','Voice call · Microphone on when answered','soft')+ib('friendOptions:'+f.thread,'ellipsis','Friend options'))+'</div></div>'+chatBar()+'<div id="dmLog" class="'+chatClass()+'" role="log">'+friendMessages()+'</div><div id="dmActivity" role="status">'+dmActivity(f)+'</div>'+hubPreview('d'+f.thread)+'<form id="dmForm" class="flex">'+messageTools('dm')+'<input name="dm" maxlength="1000" required aria-label="Private message" placeholder="Write a message…" autocomplete="off" value="'+esc(drafts.get(f.thread))+'"><button class="primary" aria-label="Send private message">'+icon('send-horizontal',18)+'</button></form><small>Paste or drop pictures · Swipe right to reply · Latest 100 messages. Search for older messages.</small>'
}
function friendsPage(){
 const p=prefs(),coded=circle.label.startsWith('#')
 const mine=coded?'<div><small>Your display name</small><div class="flex"><h2 dir="auto">'+esc(p.friendName||p.name||'Choose your name')+'</h2>'+ib('friendName','pencil','Edit display name')+'</div>'+
 strip(btn('friendCopy','Copy friend code','soft'),btn('friendName',p.publish||p.shareFriendName?'Shared with friends':'Share name','link'))+'</div>':
 '<div><small>Share your username</small><div class="flex"><h2>'+esc(circle.label?friendLabel(circle.label):'Connecting…')+'</h2>'+ib('friendCopy','copy','Copy my friend ID')+'</div></div>'
 return '<section class="card friendIntro">'+mine+btn('friendAdd',icon('user-plus',18)+'Add friend','primary')+'</section><details class="contextTip"><summary>Privacy & call settings</summary><p>Only accepted friends can call, message you and see when you’re online. Open Tools → Message &amp; call alerts to enable notifications on this device when Daybloom is closed. Answering starts your microphone with the camera off.</p></details><div id="socialStatus" role="status">'+esc(circleError)+'</div><div class="friendGrid"><section id="friendsList" class="card">'+friendList()+'</section><section id="conversation" class="card">'+friendPanel()+'</section></div>'
}
function paintSocial(old){
 const navCount=$('#friendBadge')
 if(navCount)navCount.innerHTML=friendBadge()
 const feedback=$('#socialStatus')
 if(!feedback||page!=='Friends')return
 feedback.textContent=circleError
 if(old.label!==circle.label){render();return}
 if($('#activePerson')&&currentFriend())$('#activePerson').innerHTML=friendIdentity(currentFriend())
 if(JSON.stringify(old.contacts)!==JSON.stringify(circle.contacts))$('#friendsList').innerHTML=friendList()
 const log=$('#dmLog'),f=currentFriend()
 if(!log||!f||old.thread!==chatThread||old.contacts.find(c=>c.thread===chatThread)?.online!==f.online){
  const active=document.activeElement?.closest?.('#dmForm')
  $('#conversation').innerHTML=friendPanel()
  if(active)$('#dmForm input')?.focus?.({preventScroll:true})
  const list=$('#dmLog');if(list)list.scrollTop=list.scrollHeight
 }else if(JSON.stringify(old.messages)!==JSON.stringify(circle.messages)){
  let tail=log.scrollHeight-log.scrollTop-log.clientHeight<60
  log.innerHTML=friendMessages()
  if(tail||(circle.messages.at(-1)?.mine&&old.messages.at(-1)?.seq!==circle.messages.at(-1)?.seq))log.scrollTop=log.scrollHeight
 }
}
async function contactApi(op='',details={},thread=''){
 const r=await personalFetch('/api/friends'+(thread?'/'+thread:''),{headers:{'X-Daybloom':account,'Content-Type':'application/json'},cache:'no-store',signal:AbortSignal.timeout(12000),...op?{method:'POST',body:JSON.stringify({op,...details})}:{}})
 const result=await r.json()
 if(!r.ok)throw Error(result.error||'Try again.')
 return result
}
async function refreshSocial(op='',details={}){
 if(file||!ready||!data.prefs||signedOut||!account||socialPosting)return false
 const posting=op&&op!=='seen'
 if(posting)socialPosting=true
 const seq=++socialSeq,when=page==='Friends'?chatThread:''
 socialAt=Date.now()
 try{
  const target=details.thread||when,multi=circle.contacts.find(f=>f.thread===target&&f.group)
  const fresh=await contactApi(op,multi?{...details,group:true,thread:target}:details,when)
  if(seq!==socialSeq||signedOut)return false
  let old=circle;circle=fresh;circleError=''
  receivedDM(fresh)
  if(!currentFriend())chatThread=''
  paintSocial(old);paintDMActivity();phoneInbox(fresh);chatUpdates(old)
  return true
 }catch(e){
  if(op&&op!=='seen')toast(e.message)
  else if(seq===socialSeq){circleError='Reconnecting… Online status may be out of date.';if($('#socialStatus'))$('#socialStatus').textContent=circleError}
  return false
 }finally{if(posting)socialPosting=false}
}
let pollingFriends=false
setInterval(async()=>{
 const period=phoneRing?.incoming?1200:document.hidden?10000:page==='Friends'?1000:activeFriends().length?4800:22000
 if(pollingFriends||Date.now()-socialAt<period)return
 pollingFriends=true
 try{await refreshSocial()}finally{pollingFriends=false}
},500)
async function friendAction(a,id){
 const f=circle.contacts.find(x=>x.thread===id)
 if(a==='friendName'){
  const p=prefs()
  return dialog('Friends display name',field('Name','name',p.friendName||p.name||'','text','required maxlength="24" dir="auto"')+
   (p.publish?'<p>Your profile is shared with accepted friends. You can turn off profile sharing in preferences.</p>':check('share','Show my name to accepted friends',p.shareFriendName))+
   '<p>Your friend code stays the same. Use it for new requests.</p><b>'+esc(circle.label)+'</b>',v=>{
    change({...prefs(),friendName:v.name,shareFriendName:!!v.share})
    publishCard(true)
   })
 }
 if(a==='friendCopy'&&circle.label){try{await navigator.clipboard.writeText(friendLabel(circle.label));toast('Copied')}catch{toast(friendLabel(circle.label))}}
 if(a==='friendAdd')dialog('Add a friend',field('Daybloom username or friend code','label','','text','required autofocus maxlength=29 placeholder="@username or #code"')+'<p>Ask your friend to copy their friend code or username from Friends.</p>',v=>{
  const form=modal.querySelector('form')
  refreshSocial('request',v).then(ok=>{if(ok){if(modal.querySelector('form')===form)modal.close();toast('Friend request sent')}})
  return false
 },'Send request')
 if(!f)return
 if(a==='friendOpen'){
  stopTyping();readThread=chatThread=id;render();$('#conversation')?.scrollIntoView?.({block:'nearest'});await refreshSocial()
  const log=$('#dmLog');if(log)log.scrollTop=log.scrollHeight
 }
 if(a==='friendRetry'&&chatThread===id)return sendDM(f,sendingDM.get(id)?.body)
 if(a==='friendOptions')dialog('Manage '+esc(displayChat(f)),strip(tool('Profile:'+id,'user','Profile'),tool('ReportUser:'+id,'shield-check','Report'))+btn('friendRemove:'+id,'Remove friend','outline')+' '+btn('friendBlock:'+id,'Block','outline danger'))
 if(a==='friendAccept')await refreshSocial('accept',{label:f.label})
 if(a==='friendRemove'||a==='friendBlock'){
  const block=a==='friendBlock',act=()=>refreshSocial(block?'block':'remove',{label:f.label})
  if(f.state==='active'||block)dialog((block?'Block ':'Remove ')+esc(displayChat(f))+'?','<p>This clears your shared message history for both of you and stops sharing online status.'+(block?' You will also leave any group chats you share with them. They won’t be able to send another request unless you unblock them.':'')+'</p>',()=>{act()},block?'Block':'Remove')
  else await act()
 }
}
document.addEventListener('input',e=>{
 if(e.target.name!=='dm')return
 drafts.set(chatThread,e.target.value)
 if(sendingDM.get(chatThread)?.failed)sendingDM.delete(chatThread)
 paintDMActivity();typingInput(e.target.value)
})
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopTyping()})
document.addEventListener('focusout',e=>{if(e.target.name==='dm')stopTyping()})
window.addEventListener('blur',stopTyping)
function finishDM(thread,pending){
 if(sendingDM.get(thread)!==pending)return
 sendingDM.delete(thread)
 if(drafts.get(thread)===(pending.raw??pending.body)){
  drafts.delete(thread);hubClear('d'+thread)
  if(chatThread===thread&&$('#dmForm input'))$('#dmForm input').value=''
 }
}
async function sendDM(f,body,raw){
 if(!f||!body?.trim()||socialPosting)return
 stopTyping()
 const old=sendingDM.get(f.thread)
 const pending={id:old?.body===body?old.id:uid(),body,raw}
 sendingDM.set(f.thread,pending)
 paintDMActivity()
 if(await refreshSocial('send',{thread:f.thread,label:f.label,text:body,clientId:pending.id}))finishDM(f.thread,pending)
 else pending.failed=true
 paintDMActivity()
}
document.addEventListener('submit',async e=>{
 if(e.target.id!=='dmForm')return
 e.preventDefault()
 const f=currentFriend(),input=e.target.querySelector('input'),body=input.value
 if(body.trim())await sendDM(f,hubCompose('d'+f.thread,body),body)
})

