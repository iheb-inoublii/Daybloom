// The dock remains mounted when a different planner section renders.
let dockSmall=false,dockState=''
let chatNoticeTimer,lastInboxView='',lastMessagePing=0
function unreadChats(){
 const rows=activeFriends().filter(f=>f.unread).map(f=>({key:f.thread,name:friendLabel(f.label),count:f.unread}))
 if(room&&!room.direct){
  const count=(room.chat||[]).filter(m=>m.tag!==room.me&&!m.readers?.includes(room.me)).length
  if(count)rows.push({key:'room-'+room.code,name:room.title,count})
 }
 return rows
}
function messageInbox(rows=unreadChats()){
 return rows.length?'<section class="card">'+title('Unread messages',btn('alarmSettings',icon('volume-2',15)+'Sounds','soft'))+rows.map(r=>btn('openChat:'+r.key,icon('message-circle',18)+'<span>'+esc(r.name)+'</span><b class="socialCount">'+r.count+'</b>','friendRow')).join('')+'</section>':''
}
function refreshChatBadge(){
 const rows=unreadChats(),view=JSON.stringify(rows)
 if(view===lastInboxView)return
 lastInboxView=view
 const bell=$('.inviteBell'),list=$('#chatInbox'),notice=$('#chatNotice')
 if(bell)bell.outerHTML=inviteBell()
 if(list)list.innerHTML=messageInbox(rows)
 if(notice?.dataset?.key&&!rows.some(r=>r.key===notice.dataset.key))notice.hidden=true
}
async function openChat(key){
 const notice=$('#chatNotice')
 if(notice)notice.hidden=true
 if(room&&key==='room-'+room.code){
  goto('Study rooms')
  const log=$('#messages')
  if(log){log.scrollTop=log.scrollHeight;log.scrollIntoView({block:'center'})}
 }else if(activeFriends().some(f=>f.thread===key)){
  chatThread=key;goto('Friends')
  await friendAction('friendOpen',key)
 }else goto('Reminders')
}
function incomingChat(key,name){
 if(!ready||signedOut)return
 const notice=$('#chatNotice')
 if(!notice?.dataset)return
 const ping=Date.now()-lastMessagePing>1300
 const audible=ping&&chime('messages')
 if(ping)lastMessagePing=Date.now()
 const roomChat=key.startsWith('room-')
 const viewing=roomChat?page==='Study rooms':page==='Friends'&&chatThread===key
 const log=viewing&&$(roomChat?'#messages':'#dmLog')
 const rect=log?.getBoundingClientRect?.()
 if(!document.hidden&&!modal.open&&rect&&rect.bottom>0&&rect.bottom<=innerHeight&&log.scrollHeight-log.scrollTop-log.clientHeight<60)return
 const text='New message from '+name
 notice.dataset.key=key
 notice.innerHTML=btn('openChat:'+key,icon('message-circle',22)+'<span><small>'+(roomChat?'Room message':'New message')+'</small><strong>'+esc(name)+'</strong></span>'+icon('chevron-right',18),'chatJump','Open message from '+name)+ib('closeChatAlert','x','Dismiss message notification')
 notice.hidden=false
 clearTimeout(chatNoticeTimer)
 chatNoticeTimer=setTimeout(()=>notice.hidden=true,7000)
 if(document.hidden&&window.Notification?.permission==='granted')try{
  const owner=account
  const n=new Notification('Daybloom',{body:text,tag:'chat-'+key,silent:!!audible||!alertPrefs.volume||!alertPrefs.messages||!ping})
  n.onclick=()=>{n.close();window.focus();if(!signedOut&&owner===account)openChat(key)}
 }catch{}
}
function chatUpdates(old){
 refreshChatBadge()
 if(!old.label||old.label!==circle.label)return
 const fresh=activeFriends().find(f=>f.unread&&f.latestUnread>(old.contacts.find(c=>c.thread===f.thread)?.latestUnread||0))
 if(fresh)incomingChat(fresh.thread,friendLabel(fresh.label))
}
function roomUpdates(old,r){
 refreshChatBadge()
 if(!old||r.direct||old.code!==r.code)return
 const last=r.chat?.at(-1)
 if(last&&last.tag!==r.me&&!last.readers?.includes(r.me)&&!old.chat?.some(m=>m.id===last.id))incomingChat('room-'+r.code,last.name+' · '+r.title)
}
function audioHint(){
 const help=$('#audioHelp')
 if(help)help.hidden=!(bridge?.remote&&localTimer?.state!=='running')&&![...links.values()].some(p=>p.blocked&&!p.audio.muted)
}
function paintDock(){
 const dock=$('#callDock')
 if(!dock||typeof dock.replaceChildren!=='function')return
 if(!onCall()||page==='Study rooms'||signedOut){
  if(!dock.hidden){dock.replaceChildren();dock.hidden=true;dock.className='';dockState=''}
  return
 }
 const me=selfMember(),people=room.members.filter(m=>m.call)
 const remote=people.filter(m=>m.tag!==room.me),camera=m=>m.cam&&!m.camLocked
 const shown=remote.find(camera)||(camera(me)?me:remote[0]||me)
 const name=shown.tag===me.tag?'You':shown.alias
 const state=[activeCall,shown.call,name,camera(shown),people.length,dockSmall,!!localDevices.mic,!!localDevices.cam,me.micLocked,me.camLocked,roomError].join('|')
 if(state===dockState&&!dock.hidden)return
 dockState=state
 const device=(key,i,label)=>{
  const locked=me[key+'Locked'],live=!!localDevices[key]
  const tip=locked?label+' locked by admin':label+(live?' on':' off')
  return '<button type="button" class="ib '+(live?'liveDevice':'')+'" aria-label="'+tip+'" title="'+tip+'" data-action="roomDevice:'+key+'" '+(locked?'disabled':'')+'>'+icon(locked?'lock':i+(live?'':'-off'),18)+'</button>'
 }
 dock.hidden=false
 dock.className=(dockSmall?'compact':'')+(room.direct?' direct':'')
 dock.innerHTML='<div class="row"><span data-dragcall title="Drag call">⠿</span>'+btn('dockBack','<i></i><span>'+esc(room.title)+'</span>','dockName',room.direct?'Open private call':'Return to study room')+(dockSmall?'':ib('lifeResize','expand','Resize video'))+ib('dockSize',dockSmall?'expand':'minus',dockSmall?'Expand call':'Minimize call')+'</div>'+
 (!dockSmall&&camera(shown)?'<div class="person shade0"><video id="v'+shown.tag+'" autoplay muted playsinline></video><img hidden alt="" id="still'+shown.tag+'"><span class="tileName">'+esc(name)+'</span></div>':'')+
 '<div class="row callControls">'+btn('dockBack',room.direct?'<span id="phoneDuration">Calling…</span>':icon('phone-call',15)+people.length,'dockCount','Back to call')+device('mic','mic','Mic')+device('cam','video','Camera')+speakerButton(true)+ib('roomHang','phone-off','Leave call','hangUp')+'</div>'+
 '<div id="audioHelp" hidden>'+btn('roomAudio','Enable sound','soft')+'</div>'+(roomError?'<small>'+esc(roomError)+'</small>':'')
 drawTiles()
}

const messageEmoji=['😀','😄','😂','🤣','😉','😊','🥰','😍','😎','🤓','🤔','😅','😴','😭','😮','🥳','👍','👎','👏','🙌','💪','🤝','🙏','👋','❤️','💜','🔥','✨','🎉','💯','✅','⭐','📚','📝','💡','🎧','⏰','☕','🌱','🌸']
const attachmentTypes='.pdf,.docx,.xlsx,.pptx,.txt,.md,.csv,.odt,.ods,.odp,.jpg,.jpeg,.png,.gif,.webp,.mp3,.wav,.m4a,.mp4,.webm,.mov,.zip'
function messageTools(scope){
 const clip='<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 11 11 21a6 6 0 0 1-8-9L14 2a4 4 0 0 1 6 6L9 18a2 2 0 1 1-3-3l10-9"/></svg>'
 return ib('moreVoice:'+scope,'mic','Record voice note','msgTool')+ib('msgEmoji:'+scope,'smile','Add emoji','msgTool')+btn('msgAttach:'+scope,clip,'ib msgTool','Attach file')
}
function receipt(seen,group=false){
 return '<small class="msgReceipt '+(seen?'viewed':'')+'">'+icon(seen?'check-check':'check',15)+(seen?group?'Seen by '+seen:'Seen':'Sent')+'</small>'
}
function attachmentLink(a){
 if(!a)return ''
 return btn('msgGet:'+a.id,icon('file-text',20)+'<span>'+esc(a.name)+'<small>'+fileSize(a.size)+'</small></span>'+icon('download',16),'fileBubble','Download '+a.name)
}
function fileSize(n){return n<1000000?Math.ceil(n/1000)+' KB':(n/1000000).toFixed(1)+' MB'}
function visibleMessage(log){
 if(document.hidden||modal.open||menu||!log?.getBoundingClientRect)return
 const bounds=log.getBoundingClientRect(),top=Math.max(bounds.top,0),bottom=Math.min(bounds.bottom,window.innerHeight)
 if(bottom<=top)return
 const items=log.querySelectorAll('[data-unseen]')
 for(let i=items.length-1;i>=0;i--){
  const rect=items[i].getBoundingClientRect()
  if(rect.bottom<=top)break
  if(Math.min(bottom,rect.bottom)-Math.max(top,rect.top)>=Math.min(28,rect.height*.7)){
   const front=document.elementFromPoint(rect.left+rect.width/2,(Math.min(bottom,rect.bottom)+Math.max(top,rect.top))/2)
   if(items[i].contains(front))return items[i].dataset.unseen
  }
 }
}
function roomRead(){
 if(page!=='Study rooms')return {}
 const seen=visibleMessage($('#messages'))
 return seen?{seen}:{}
}
let sendingSeen=false
setInterval(async()=>{
 if(page!=='Friends'||chatThread!==circle.thread||socialPosting||circleError||sendingSeen)return
 const f=currentFriend()
 if(!f?.unread)return
 const seq=Number(visibleMessage($('#dmLog')))
 if(seq){
  sendingSeen=true
  try{await refreshSocial('seen',{seq,label:f.label,thread:f.thread})}finally{sendingSeen=false}
 }
},900)
const messagePath=(scope,id)=>'/api/files/'+scope+'/message/'+id
let filePosting=false
async function messageAction(a,id){
 if(a==='msgGet'){
  const group=page==='Study rooms',scope=group?room?.code:chatThread
  const files=group?room?.chat:circle.thread===chatThread?circle.messages:[]
  const item=files?.find(m=>m.attachment?.id===id)?.attachment
  if(!item||!scope)return toast('Reopen the conversation and try again.')
  try{
   const res=await personalFetch(messagePath(scope,id),{headers:{'X-Daybloom':account},signal:AbortSignal.timeout(90000)})
   if(!res.ok)throw Error('This file is no longer available.')
   download(item.name,await res.blob(),'application/octet-stream')
  }catch(e){toast(e.message)}
  return
 }
 const group=id==='room',thread=group?room?.code:chatThread
 const selector=group?'#chatForm input':'#dmForm input',input=$(selector)
 if(!input||!thread)return
 const before=input.value,start=input.selectionStart??before.length,end=input.selectionEnd??start
 const here=()=>group?page==='Study rooms'&&room?.code===thread:page==='Friends'&&chatThread===thread
 if(a==='msgEmoji'){
  dialog('Add emoji','<div class="emojiGrid">'+messageEmoji.map(t=>'<button type="button">'+t+'</button>').join('')+'</div>')
  $('.emojiGrid').onclick=e=>{
   const emoji=e.target.closest('button')?.textContent
   if(!emoji)return
   modal.close()
   const dest=$(selector)
   if(!here()||!dest)return
   if(dest.value.length+emoji.length-(end-start)>dest.maxLength)return toast('Message limit reached.')
   dest.setRangeText(emoji,start,end,'end')
   dest.dispatchEvent(new Event('input',{bubbles:true}));dest.focus({preventScroll:true})
  }
  return
 }
 if(a!=='msgAttach'||filePosting)return
 const recipient=group?room.title:friendLabel(currentFriend()?.label)
 dialog('Send a file','<p>To <b>'+esc(recipient)+'</b>'+(group?' · Current and future room members can download it.':'')+'</p>'+
 '<label>Choose a file<input type="file" id="msgFile" accept="'+attachmentTypes+'"></label><small>Up to 10 MB · PDF, Office documents, text, photos, audio, video or ZIP</small>'+
 field('Message (optional)','caption',before,'text','maxlength='+(group?600:1000))+'<p id="fileStatus" role="status"></p>',v=>{
  const picker=$('#msgFile'),chosen=picker.files[0],status=$('#fileStatus'),submit=modal.querySelector('[type=submit]')
  if(filePosting)return false
  if(!here()){toast('Reopen the conversation.');return false}
  if(!chosen||!chosen.size||chosen.size>10000000){toast('Choose a non-empty file up to 10 MB.');return false}
  if(!attachmentTypes.split(',').some(t=>chosen.name.toLowerCase().endsWith(t))){toast('Unsupported file type.');return false}
  filePosting=submit.disabled=true;submit.textContent='Sending…';status.textContent=chosen.name+' · '+fileSize(chosen.size)
  ;(async()=>{
   const packet=new Blob([JSON.stringify({name:chosen.name,text:v.caption})+'\n',chosen])
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await packet.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('')
   if(!modal.open||picker!==$('#msgFile')||!here())return
   const response=await personalFetch(messagePath(thread,uid()),{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Daybloom':account,'X-File-Hash':hash},body:packet,signal:AbortSignal.timeout(90000)})
   if(!response.ok)throw Error((await response.json().catch(()=>({}))).error||'Upload failed. Try a smaller file.')
   if(picker===$('#msgFile'))modal.close()
   if(group&&room?.code===thread&&chatDraft===before)chatDraft=''
   if(!group&&drafts.get(thread)===before)drafts.delete(thread)
   if(here()&&$(selector)?.value===before)$(selector).value=''
   if(group&&room?.code===thread)await pollRoom()
   if(!group)await refreshSocial()
   const box=here()&&$(group?'#messages':'#dmLog')
   if(box)box.scrollTop=box.scrollHeight
   toast('File sent')
  })().catch(e=>{status.textContent=e.message;status.className='danger'}).finally(()=>{filePosting=submit.disabled=false;submit.textContent='Send file'})
  return false
 },'Send file')
}

