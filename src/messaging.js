// The dock remains mounted when a different planner section renders.
let dockSmall=false,dockState=''
let chatNoticeTimer,lastInboxView='',lastMessagePing=0
let readThread=''
function missedCalls(){
 return (circle.calls||[]).filter(c=>!c.mine&&c.call==='missed'&&!c.dismissed)
}
async function dismissCall(c){
 const f=c&&activeFriends().find(x=>x.thread===c.thread)
 if(f)await refreshSocial('dismissCall',{thread:f.thread,label:f.label,seq:c.seq})
}
async function returnCall(thread){
 const c=missedCalls().find(x=>x.thread===thread)
 const notice=$('#chatNotice')
 if(notice)notice.hidden=true
 await phoneAction('phoneDial',thread)
 if(c&&phoneRing?.thread===thread)await dismissCall(c)
}
function callInbox(){
 const rows=(circle.calls||[]).filter(c=>!c.dismissed)
 if(!rows.length)return ''
 return '<section class="card gap">'+title('Recent calls')+rows.map(c=>{
  const f=activeFriends().find(x=>x.thread===c.thread)
  if(!f)return ''
  const missed=!c.mine&&c.call==='missed'
  const when=new Date(c.sent).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})
  return '<div class="line callAlert">'+icon(missed?'phone-off':'phone-call',18)+
   '<div class="grow">'+btn('openChat:'+c.thread,esc(displayChat(f)),'link')+
   '<small class="block">'+callLabel(c.call,!c.mine,c.duration)+' · '+esc(when)+'</small></div>'+
   (missed?btn('returnCall:'+c.thread,'Call back','soft')+ib('dismissCall:'+c.seq,'x','Dismiss missed call'):'')+'</div>'
 }).join('')+'</section>'
}
function showMissed(c){
 const f=activeFriends().find(x=>x.thread===c.thread),notice=$('#chatNotice')
 if(!f||!notice?.dataset)return
 notice.dataset.key='missed-'+c.seq
 notice.innerHTML=btn('returnCall:'+c.thread,icon('phone-off',22)+'<span><small>Missed call · Call back</small><strong>'+esc(displayChat(f))+'</strong></span>','chatJump','Call back '+displayChat(f))+ib('closeChatAlert','x','Close')
 notice.hidden=false
 clearTimeout(chatNoticeTimer)
 chatNoticeTimer=setTimeout(()=>notice.hidden=true,10000)
}
function unreadChats(){
 const rows=inboxContacts().filter(f=>f.unread).map(f=>({key:f.thread,name:displayChat(f),count:f.unread}))
 if(room&&!room.direct){
  const count=(room.chat||[]).filter(m=>m.tag!==room.me&&!m.readers?.includes(room.me)).length
  if(count)rows.push({key:'room-'+room.code,name:room.title,count})
 }
 return rows
}
function messageInbox(rows=unreadChats()){
 return (rows.length?'<section class="card">'+title('Unread messages',btn('alarmSettings',icon('volume-2',15)+'Sounds','soft'))+rows.map(r=>btn('openChat:'+r.key,icon('message-circle',18)+'<span>'+esc(r.name)+'</span><b class="socialCount">'+r.count+'</b>','friendRow')).join('')+'</section>':'')+callInbox()
}
function refreshChatBadge(){
 const rows=unreadChats(),view=JSON.stringify([rows,circle.calls])
 if(view===lastInboxView)return
 lastInboxView=view
 const bell=$('.inviteBell'),list=$('#chatInbox'),notice=$('#chatNotice')
 if(bell)bell.outerHTML=inviteBell()
 if(list)list.innerHTML=messageInbox(rows)
 if(notice?.dataset?.key&&!rows.some(r=>r.key===notice.dataset.key)&&!missedCalls().some(c=>'missed-'+c.seq===notice.dataset.key))notice.hidden=true
}
async function openChat(key){
 const notice=$('#chatNotice')
 if(notice)notice.hidden=true
 if(room&&key==='room-'+room.code){
  goto('Study rooms')
  const log=$('#messages')
  if(log){log.scrollTop=log.scrollHeight;log.scrollIntoView({block:'center'})}
 }else if(inboxContacts().some(f=>f.thread===key)){
  chatThread=key;goto('Friends')
  await friendAction('friendOpen',key)
 }else goto('Reminders')
}
function incomingChat(key,name){
 if(!ready||signedOut)return
 const notice=$('#chatNotice')
 if(!notice?.dataset)return
 const ping=Date.now()-lastMessagePing>1300
 const backgroundPush=document.hidden&&!!localStorage.getItem("messageEnabled"+account)&&window.Notification?.permission==='granted'
 const audible=!backgroundPush&&ping&&chime('messages')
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
 if(!backgroundPush&&document.hidden&&window.Notification?.permission==='granted')try{
  const owner=account
  const n=new Notification('Daybloom',{body:text,tag:'chat-'+key,silent:!!audible||!alertPrefs.volume||!alertPrefs.messages||!ping})
  n.onclick=()=>{n.close();window.focus();if(!signedOut&&owner===account)openChat(key)}
 }catch{}
}
function chatUpdates(old){
 refreshChatBadge()
 const missed=missedCalls().find(c=>!old.calls?.some(x=>x.seq===c.seq&&x.call==='missed')&&(old.label||Date.now()-c.sent<300000))
 if(missed)showMissed(missed)
 if(!old.label||old.label!==circle.label)return
 const fresh=inboxContacts().find(f=>f.unread&&f.latestUnread>(old.contacts.find(c=>c.thread===f.thread)?.latestUnread||0))
 if(fresh)incomingChat(fresh.thread,displayChat(fresh))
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
 if(!onCall()||page==='Study rooms'&&!room?.game||page==='Games'&&room?.game||signedOut){
  if(!dock.hidden){dock.replaceChildren();dock.hidden=true;dock.className='';dockState=''}
  return
 }
 const me=selfMember(),people=room.members.filter(m=>m.call)
 const remote=people.filter(m=>m.tag!==room.me),camera=m=>m.cam&&!m.camLocked
 const shown=remote.find(camera)||(camera(me)?me:remote[0]||me)
 const name=shown.tag===me.tag?'You':shown.alias
 const state=[activeCall,shown.call,name,camera(shown),people.length,dockSmall,gameSilence(),!!localDevices.mic,!!localDevices.cam,me.micLocked,me.camLocked,roomError].join('|')
 if(state===dockState&&!dock.hidden)return
 dockState=state
 const device=(key,i,label)=>{
  const locked=me[key+'Locked']||!!gameSilence(),live=!!localDevices[key]?.enabled
  const tip=gameSilence()?label+' off · '+gameSilence():locked?label+' locked by admin':label+(live?' on':' off')
  return '<button type="button" class="ib '+(live?'liveDevice':'')+'" aria-label="'+tip+'" title="'+tip+'" data-action="roomDevice:'+key+'" '+(locked?'disabled':'')+'>'+icon(locked?'lock':i+(live?'':'-off'),18)+'</button>'
 }
 dock.hidden=false
 dock.className=(dockSmall?'compact':'')+(room.direct?' direct':'')
 dock.innerHTML='<div class="row"><span data-dragcall title="Drag call">⠿</span>'+btn('dockBack','<i></i><span>'+esc(room.title)+'</span>','dockName',room.game?'Return to game':room.direct?'Open private call':'Return to study room')+(dockSmall?'':ib('lifeResize','expand','Resize video'))+ib('dockSize',dockSmall?'expand':'minus',dockSmall?'Expand call':'Minimize call')+'</div>'+
 (!dockSmall&&camera(shown)?'<div class="person shade0"><video id="v'+shown.tag+'" autoplay muted playsinline></video><img hidden alt="" id="still'+shown.tag+'"><span class="tileName">'+esc(name)+'</span></div>':'')+
 '<div class="row callControls">'+btn('dockBack',room.direct?'<span id="phoneDuration">Calling…</span>':icon('phone-call',15)+people.length,'dockCount','Back to call')+device('mic','mic','Mic')+device('cam','video','Camera')+speakerButton(true)+ib('roomHang','phone-off','Leave call','hangUp')+'</div>'+
 '<div id="audioHelp" hidden>'+btn('roomAudio','Enable sound','soft')+'</div>'+(roomError?'<small>'+esc(roomError)+'</small>':'')
 drawTiles()
}

const messageEmoji=['😀','😄','😂','🤣','😉','😊','🥰','😍','😎','🤓','🤔','😅','😴','😭','😮','🥳','👍','👎','👏','🙌','💪','🤝','🙏','👋','❤️','💜','🔥','✨','🎉','💯','✅','⭐','📚','📝','💡','🎧','⏰','☕','🌱','🌸']
const attachmentTypes='.pdf,.docx,.xlsx,.pptx,.txt,.md,.csv,.odt,.ods,.odp,.jpg,.jpeg,.png,.gif,.webp,.mp3,.wav,.m4a,.mp4,.webm,.mov,.zip'
const photoURLs=new Map()
async function loadChatPhoto(img){
 const path=img.dataset.photo
 if(!img.isConnected||signedOut)return
 try{
  if(!photoURLs.has(path))photoURLs.set(path,(async()=>{
   const r=await personalFetch(path,{headers:{'X-Daybloom':account},signal:AbortSignal.timeout(30000)})
   if(!r.ok)throw Error()
   const file=await r.blob()
   if(file.size>10000000)throw Error()
   const head=String.fromCharCode(...new Uint8Array(await file.slice(0,12).arrayBuffer()))
   const mime=/^GIF8[79]a/.test(head)?'gif':head.startsWith('\x89PNG\r\n\x1a\n')?'png':head.startsWith('\xff\xd8\xff')?'jpeg':head.startsWith('RIFF')&&head.endsWith('WEBP')?'webp':''
   if(!mime)throw Error()
   return URL.createObjectURL(file.slice(0,file.size,'image/'+mime))
  })())
  const url=await photoURLs.get(path)
  if(!img.isConnected)return
  img.onerror=()=>{img.parentElement.hidden=true}
  img.src=url
 }catch{photoURLs.delete(path);if(img.isConnected)img.parentElement.hidden=true}
}
if(typeof MutationObserver!=='undefined'){
 const lazy=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(rows=>{
  for(const entry of rows)if(entry.isIntersecting){lazy.unobserve(entry.target);loadChatPhoto(entry.target)}
 },{rootMargin:'180px'}):null
 let watched=new Set()
 new MutationObserver(changes=>{
  if(!watched.size&&!changes.some(change=>[...change.addedNodes].some(node=>node.nodeType===1&&(node.matches('img[data-photo]')||node.querySelector('img[data-photo]')))))return
  const imgs=new Set($$('img[data-photo]')),active=new Set()
  for(const img of imgs){
   active.add(img.dataset.photo)
   if(!watched.has(img))lazy?lazy.observe(img):loadChatPhoto(img)
  }
  for(const old of watched)if(!imgs.has(old))lazy?.unobserve(old)
  watched=imgs
  for(const [path,promise] of photoURLs)if(!active.has(path)){
   photoURLs.delete(path)
   promise.then(url=>URL.revokeObjectURL(url)).catch(()=>{})
  }
 }).observe($('#app'),{subtree:true,childList:true})
}
function messageTools(scope){
 const clip='<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 11 11 21a6 6 0 0 1-8-9L14 2a4 4 0 0 1 6 6L9 18a2 2 0 1 1-3-3l10-9"/></svg>'
 return ib('moreVoice:'+scope,'mic','Record voice note','msgTool')+ib('msgEmoji:'+scope,'smile','Add emoji','msgTool')+btn('talkSticker:'+scope,'✿','ib msgTool stickerKey','Send sticker')+btn('msgGif:'+scope,'GIF','ib msgTool gifKey','Send a GIF')+btn('msgAttach:'+scope,clip,'ib msgTool','Attach file')
}
function receipt(seen,group=false,delivered=false){
 const label=seen?group?'Seen by '+seen:'Seen':delivered?'Delivered':'Sent'
 const hint=seen?'Viewed in the conversation':delivered?'Received on a device':'Saved by Daybloom'
 return '<small title="'+hint+'" class="msgReceipt '+(seen?'viewed':'')+'">'+icon(seen||delivered?'check-check':'check',15)+label+'</small>'
}
function attachmentLink(a){
 if(!a)return ''
 if(/^Voice-note\.(wav|webm|m4a)$/i.test(a.name))return btn('morePlay:'+a.id,icon('play',18)+' Voice message · '+(a.name.endsWith('.wav')?Math.max(1,Math.round((a.size-44)/32000))+'s':fileSize(a.size)),'soft')
 const image=/\.(jpe?g|png|gif|webp)$/i.test(a.name)&&/^[a-f0-9-]{36}$/.test(a.id)
 const scope=page==='Study rooms'?room?.code:chatThread
 if(/\.(mp4|mov|webm)$/i.test(a.name)&&!/^Voice-note\./.test(a.name))return btn('dbVideo:'+a.id,icon('play',18)+'Video · '+fileSize(a.size),'soft')
 const preview=image&&scope?btn('msgPhoto:'+a.id,'<img alt="Shared image" data-photo="'+esc(messagePath(scope,a.id))+'">','chatPhoto','View image'):''
 return preview||btn('msgGet:'+a.id,icon('file-text',20)+'<span>'+esc(a.name)+'<small>'+fileSize(a.size)+'</small></span>'+icon('download',16),'fileBubble','Download '+a.name)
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
for(const name of ['pointerdown','keydown','wheel'])document.addEventListener(name,e=>{
 if(e.isTrusted&&page==='Friends'&&e.target.closest?.('#dmLog,#dmForm')&&!phoneRing)readThread=chatThread
},{passive:true})
setInterval(async()=>{
 if(readThread!==chatThread||phoneRing||document.hasFocus?.()===false)return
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
// Delegate to the conversation card because incoming messages can redraw the log.
let dropCard,dropTimeout
function clearChatDrop(){
 clearTimeout(dropTimeout)
 dropCard?.classList.remove('chatDropping')
 dropCard=null
}
function chatFileDrag(e){
 if(modal.open||!e.dataTransfer?.types.includes('Files'))return
 const card=e.target.closest?.('#conversation,.conversation')
 const scope=page==='Friends'&&card?.querySelector('#dmForm')?'dm':
  page==='Study rooms'&&card?.querySelector('#chatForm')?'room':''
 if(!scope)return
 e.preventDefault()
 if(e.type==='drop'){
  clearChatDrop()
  if(filePosting)return toast('Wait for your attachment to finish sending.')
  return attachPictures(scope,[...e.dataTransfer.files])
 }
 e.dataTransfer.dropEffect='copy'
 if(dropCard!==card){clearChatDrop();dropCard=card;card.classList.add('chatDropping')}
 clearTimeout(dropTimeout)
 dropTimeout=setTimeout(clearChatDrop,700)
}
document.addEventListener('dragover',chatFileDrag)
document.addEventListener('dragleave',e=>{
 if(dropCard?.contains(e.target)&&!dropCard.contains(e.relatedTarget))clearChatDrop()
})
document.addEventListener('dragend',clearChatDrop)
document.addEventListener('drop',chatFileDrag)
const chatPicture=f=>/[.](png|gif|jpe?g|webp)$/i.test(f.name)
function pictureProblem(files){
 if(!files.length||files.length>10)return 'Choose up to 10 pictures at once.'
 if(!files.every(chatPicture))return 'Choose JPG, PNG, GIF or WebP pictures.'
 if(files.some(f=>!f.size||f.size>10000000))return 'Each picture must be non-empty and up to 10 MB.'
}
function attachPictures(scope,files){
 const error=pictureProblem(files)
 if(error)return toast(error)
 return messageAction('msgAttach',scope,files)
}
document.addEventListener('paste',e=>{
 if(e.defaultPrevented||!e.clipboardData)return
 const scope=page==='Friends'&&$('#dmForm')?'dm':page==='Study rooms'&&$('#chatForm')?'room':''
 if(!scope||modal.open&&!$('#msgFile')||!modal.open&&e.target.closest?.('input,textarea,[contenteditable]')&&!e.target.closest('#dmForm,#chatForm'))return
 const files=[...e.clipboardData.files].filter(f=>/^image\//.test(f.type)).map(f=>{
  const ext={'image/png':'png','image/jpeg':'jpg','image/gif':'gif','image/webp':'webp'}[f.type]
  return chatPicture(f)||!ext?f:new File([f],'Screenshot.'+ext,{type:f.type})
 })
 if(!files.length)return
 e.preventDefault()
 if(filePosting)return toast('Wait for your upload to finish.')
 if(modal.open){
  const picker=$('#msgFile')
  if(!picker.multiple)return toast('Open the regular attachment picker to paste pictures.')
  return picker.addPictures(files)
 }
 attachPictures(scope,files)
})
async function messageAction(a,id,initial){
 if(a==='msgPhoto'){
  return openPhotoGallery(id)
 }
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
 const gif=a==='msgGif'
 if(!gif&&a!=='msgAttach'||filePosting)return
 const recipient=group?room.title:displayChat(currentFriend())
 if(gif)return browseGifs(recipient,chosen=>{
  if(!here())return toast('Reopen the conversation.')
  if(chosen)uploadChat(chosen,{caption:''},$('.gifBrowser'),$('.gifBrowser [role=status]'),document.createElement('button'),true)
  else uploadDialog()
 },async text=>{
  if(!here()||filePosting)throw Error()
  if(group)await command('message',{text})
  else if(!await refreshSocial('send',{label:currentFriend()?.label,thread,text,clientId:uid()}))throw Error()
  const log=here()&&$(group?'#messages':'#dmLog')
  if(log)log.scrollTop=log.scrollHeight
 })
 uploadDialog()
 function uploadChat(chosen,v,picker,status,submit,direct=false){
  if(filePosting)return false
  if(!here()){toast('Reopen the conversation.');return false}
  const files=Array.isArray(chosen)?chosen.slice():[chosen]
  const error=files.length>1?pictureProblem(files):''
  if(error){toast(error);return false}
  if(!files[0]?.size||files[0].size>10000000){toast('Choose a non-empty file up to 10 MB.');return false}
  if(gif&&!/[.]gif$/i.test(files[0].name)){toast('Choose a GIF file.');return false}
  if(!attachmentTypes.split(',').some(t=>files[0].name.toLowerCase().endsWith(t))){toast('Unsupported file type.');return false}
  if(files.length>1&&!picker.album)picker.album=uid()
  const total=files.length,caption=modal.querySelector('[name=caption]')
  filePosting=submit.disabled=true;submit.textContent='Sending…'
  if(!direct){picker.disabled=true;caption.readOnly=true}
  ;(async()=>{
   while(files.length){
   const chosen=v.shrink?await betaResize(files[0]):files[0]
   status.textContent=direct?'Sending GIF…':total>1?'Sending '+(total-files.length+1)+' of '+total:chosen.name+' · '+fileSize(chosen.size)
   const packet=new Blob([JSON.stringify({name:chosen.name,album:picker.album,text:files.length===total?v.caption:''})+'\n',chosen])
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await packet.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('')
   if(!modal.open||!picker.isConnected||!here())return
   const response=await personalFetch(messagePath(thread,uid()),{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Daybloom':account,'X-File-Hash':hash},body:packet,signal:AbortSignal.timeout(90000)})
   if(!response.ok)throw Error((await response.json().catch(()=>({}))).error||'Upload failed. Try a smaller file.')
   files.shift()
   if(!direct&&group&&room?.code===thread&&chatDraft===before)chatDraft=''
   if(!direct&&!group&&drafts.get(thread)===before)drafts.delete(thread)
   if(!direct&&here()&&$(selector)?.value===before)$(selector).value=''
   if(!direct&&picker.isConnected&&files.length){caption.value='';picker.setPending(files)}
   }
   if(picker.isConnected)modal.close()
   if(group&&room?.code===thread)await pollRoom()
   if(!group)await refreshSocial()
   const box=here()&&$(group?'#messages':'#dmLog')
   if(box)box.scrollTop=box.scrollHeight
   toast(total>1?total+' pictures sent':gif?'GIF sent':initial?.voice?'Voice message sent':'File sent')
  })().catch(e=>{status.textContent=(total>files.length?(total-files.length)+' sent. ':'')+e.message;status.className='danger'}).finally(()=>{filePosting=submit.disabled=false;if(!direct){picker.disabled=false;caption.readOnly=false;picker.updateButton()}})
  return false
 }
 function uploadDialog(){
 if(initial?.voice&&initial.thread===thread){
  const file=initial.voice
  dialog('Send voice message',blank('To '+esc(recipient)+' · '+Math.max(1,Math.round((file.size-44)/32000))+'s')+'<div id="notePreview"></div>'+field('Message (optional)','caption',before,'text','maxlength='+(group?600:1000))+'<p id="fileStatus" role="status"></p>',v=>uploadChat(file,v,preview,$('#fileStatus'),submit),'Send voice message')
  const preview=$('#notePreview'),submit=modal.querySelector('[type=submit]')
  preview.updateButton=()=>submit.textContent='Send voice message'
  voicePlayer(file,preview)
  return
 }

 dialog(gif?'Send a GIF':'Send a file','<p>To <b>'+esc(recipient)+'</b>'+(group?' · Current and future room members can download it.':'')+'</p>'+
 (gif?'':btn('dbRecord',icon('video',16)+'Record video · 30s','soft'))+'<label>'+(gif?'Or upload your own GIF':'Choose a file')+'<input type="file" id="msgFile" accept="'+(gif?'image/gif,.gif':attachmentTypes)+'"></label><small>Up to 10 MB each · '+(gif?'One GIF':'Choose one file or up to 10 pictures. Paste screenshots here too. The caption goes on the first picture.')+'</small><div class="picQueue"></div>'+
 (gif?'':check('shrink','Send smaller JPEG photos (up to 1600 px)',false))+
 '<small>Chat uploads share a daily 200 MB allowance per account.</small>'+field('Message (optional)','caption',before,'text','maxlength='+(group?600:1000))+'<p id="fileStatus" role="status"></p>',v=>{
  const picker=$('#msgFile')
  return uploadChat([...picker.files],v,picker,$('#fileStatus'),modal.querySelector('[type=submit]'))
 },gif?'Send GIF':'Send file')
 const picker=$('#msgFile'),gallery=$('.picQueue'),submit=modal.querySelector('[type=submit]')
 picker.multiple=!gif
 let urls=[]
 const release=()=>{urls.forEach(url=>URL.revokeObjectURL(url));urls=[]}
 picker.updateButton=()=>{submit.textContent=gif?'Send GIF':picker.files.length>1?'Send '+picker.files.length+' pictures':'Send file'}
 picker.setPending=files=>{
  const dt=new DataTransfer()
  for(const file of files)dt.items.add(file)
  picker.files=dt.files
  picker.onchange()
 }
 picker.addPictures=files=>{
  const next=[...picker.files,...files],problem=pictureProblem(next)
  if(problem)return toast(problem)
  picker.setPending(next)
 }
 picker.onchange=()=>{
  release();gallery.replaceChildren()
  const files=[...picker.files]
  if(files.length>1&&pictureProblem(files)){toast(pictureProblem(files));picker.value='';picker.updateButton();return}
  if(!filePosting){picker.album=null;picker.updateButton()}
  files.forEach((f,i)=>{
   if(!chatPicture(f)||f.size>10000000)return
   const frame=document.createElement('div'),image=new Image(),remove=document.createElement('button')
   image.alt='Picture '+(i+1);image.src=URL.createObjectURL(f);urls.push(image.src)
   if(files.length===1)image.id='photoDraft'
   remove.type='button';remove.textContent='×';remove.setAttribute('aria-label','Remove picture '+(i+1))
   remove.onclick=()=>{if(!filePosting)picker.setPending(files.filter((_,k)=>k!==i))}
   frame.append(image,remove);gallery.append(frame)
  })
 }
 if(Array.isArray(initial))picker.setPending(initial)
 modal.addEventListener('close',release,{once:true})
 }
}

function albumRows(messages){
 const rows=[],albums=new Map()
 for(const m of messages){
  const key=m.attachment?.album
  if(!key){rows.push(m);continue}
  let row=albums.get(key)
  if(!row){
   row={...m,pictures:[m]}
   albums.set(key,row)
  }else{
   rows.splice(rows.indexOf(row),1)
   row.pictures.push(m)
   row.lastSeq=m.seq;row.lastId=m.id
   row.unread=m.unread;row.delivered=m.delivered;row.views=m.views;row.readers=m.readers
  }
  rows.push(row)
 }
 return rows
}
function albumContent(m,group){
 const pics=m.pictures
 if(!pics||pics.length<2)return attachmentLink(m.attachment)+messageExtras(m,group)
 return '<div class="chatAlbum" data-count="'+pics.length+'" role="group" aria-label="'+pics.length+' pictures">'+pics.map(p=>{
  const mid=group?p.id:p.seq
  return '<div class="albumTile" data-mid="'+esc(mid)+'">'+attachmentLink(p.attachment)+messageExtras(p,group)+'</div>'
 }).join('')+'</div>'
}
function openPhotoGallery(id){
 const group=page==='Study rooms',scope=group?room?.code:chatThread
 const messages=group?room?.chat:circle.thread===chatThread?circle.messages:null
 const row=messages?.find(m=>m.attachment?.id===id)
 if(!row||!scope)return toast('Reopen the conversation to view this picture.')
 const album=row.attachment.album
 const pics=album?messages.filter(m=>m.attachment?.album===album):[row]
 let at=pics.indexOf(row),start=null
 const many=pics.length>1
 dialog(many?'Photos':'Photo','<div id="albumView"><div class="albumStage">'+
 (many?'<button type="button" aria-label="Previous picture" class="albumPrev">'+icon('chevron-left',24)+'</button>':'')+
 '<div class="albumFrame"></div>'+
 (many?'<button type="button" aria-label="Next picture" class="albumNext">'+icon('chevron-right',24)+'</button>':'')+
 '</div><div class="albumFoot"><strong aria-live="polite"></strong><div></div></div></div>')
 const view=$('#albumView'),frame=view.querySelector('.albumFrame')
 const prev=view.querySelector('.albumPrev'),next=view.querySelector('.albumNext')
 function show(index){
  if(index<0||index>=pics.length)return
  at=index
  const p=pics[at],a=p.attachment,mid=group?p.id:p.seq
  view.querySelector('strong').textContent=(at+1)+' / '+pics.length
  view.querySelector('.albumFoot div').innerHTML=btn('msgGet:'+a.id,icon('download',16)+'Download','soft')+ib('moreMessage:'+mid,'ellipsis','Picture options')+
   (group&&room?.admin?ib('roomErase:'+mid,'trash-2','Remove picture'):'')
  if(many){prev.disabled=at===0;next.disabled=at===pics.length-1}
  const img=new Image(),wrap=document.createElement('div')
  img.draggable=false;img.alt='Picture '+(at+1)+' of '+pics.length
  img.dataset.photo=messagePath(scope,a.id)
  wrap.append(img)
  const status=document.createElement('span')
  status.textContent='Loading…'
  frame.replaceChildren(wrap,status)
  img.onload=()=>status.remove()
  img.addEventListener('error',()=>status.textContent='Picture unavailable')
  loadChatPhoto(img).then(()=>{if(wrap.hidden)status.textContent='Picture unavailable'})
 }
 show(at)
 if(!many)return
 prev.onclick=()=>show(at-1)
 next.onclick=()=>show(at+1)
 function keys(e){
  if(!modal.open||!view.isConnected||e.altKey||e.ctrlKey||e.metaKey)return
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault();show(at+(e.key==='ArrowLeft'?-1:1))
  }
 }
 document.addEventListener('keydown',keys)
 modal.addEventListener('close',()=>document.removeEventListener('keydown',keys),{once:true})
 frame.onpointerdown=e=>{
  if(!e.isPrimary){start=null;return}
  start={id:e.pointerId,x:e.clientX,y:e.clientY}
  frame.setPointerCapture?.(e.pointerId)
 }
 frame.onpointercancel=()=>start=null
 frame.onpointerup=e=>{
  if(!start||start.id!==e.pointerId)return
  const dx=e.clientX-start.x,dy=e.clientY-start.y
  start=null
  if(Math.abs(dx)>40&&Math.abs(dx)>1.4*Math.abs(dy))show(at+(dx<0?1:-1))
 }
}
