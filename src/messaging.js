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
// Encode a short looping sticker locally using a fixed 3-3-2 palette.
const gifChoices=[['🎉','Nice work!'],['🔥','On fire!'],['😂','LOL'],['❤️','Love it!'],['☕','Break time'],['📚','Study time']]
function makeChatGif(index){
 const [symbol,label]=gifChoices[index],w=180,h=128
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const c=canvas.getContext('2d',{willReadFrequently:true})
 const out=[71,73,70,56,57,97,w,0,h,0,247,0,0]
 for(let i=0;i<256;i++)out.push(Math.round((i>>5)*255/7),Math.round((i>>2&7)*255/7),(i&3)*85)
 out.push(33,255,11,...new TextEncoder().encode('NETSCAPE2.0'),3,1,0,0,0)
 c.textAlign='center'
 for(let frame=0;frame<16;frame++){
  const t=frame*Math.PI/8
  c.fillStyle=['#42246c','#621634','#173a66','#731f52','#61321c','#154743'][index]
  c.fillRect(0,0,w,h)
  for(let n=0;n<16;n++){
   c.fillStyle=n%2?'#ffdb68':'#ffb4eb'
   c.fillRect((n*47)%w,(n*31+frame*8)%h,3,3)
  }
  c.save();c.translate(90,50+7*Math.cos(t));c.rotate(.19*Math.sin(t))
  c.font='56px "Segoe UI Emoji",sans-serif';c.fillText(symbol,0,18);c.restore()
  c.font='bold 20px sans-serif';c.fillStyle='#fff';c.fillText(label,90,111)
  out.push(33,249,4,0,7,0,0,0,44,0,0,0,0,w,0,h,0,0,8)
  const pixels=c.getImageData(0,0,w,h).data
  // Reset the dictionary before code widths change.
  let bits=0,count=0,block=[]
  function code(v){
   bits|=v<<count;count+=9
   while(count>=8){block.push(bits&255);bits>>=8;count-=8}
   if(block.length>=250){out.push(block.length,...block);block=[]}
  }
  for(let j=0;j<pixels.length;j+=4){
   if(j%800===0)code(256)
   code((pixels[j]&224)|((pixels[j+1]>>3)&28)|(pixels[j+2]>>6))
  }
  code(257)
  if(count)block.push(bits&255)
  if(block.length)out.push(block.length,...block)
  out.push(0)
 }
 out.push(59)
 return new File([new Uint8Array(out)],'Daybloom-'+index+'.gif',{type:'image/gif'})
}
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
 return ib('moreVoice:'+scope,'mic','Record voice note','msgTool')+ib('msgEmoji:'+scope,'smile','Add emoji','msgTool')+btn('msgGif:'+scope,'GIF','ib msgTool gifKey','Send a GIF')+btn('msgAttach:'+scope,clip,'ib msgTool','Attach file')
}
function receipt(seen,group=false){
 return '<small class="msgReceipt '+(seen?'viewed':'')+'">'+icon(seen?'check-check':'check',15)+(seen?group?'Seen by '+seen:'Seen':'Sent')+'</small>'
}
function attachmentLink(a){
 if(!a)return ''
 const image=/\.(jpe?g|png|gif|webp)$/i.test(a.name)&&/^[a-f0-9-]{36}$/.test(a.id)
 const scope=page==='Study rooms'?room?.code:chatThread
 const preview=image&&scope?btn('msgPhoto:'+a.id,'<img alt="'+esc(a.name)+'" data-photo="'+esc(messagePath(scope,a.id))+'">','chatPhoto','View '+a.name):''
 return preview+btn('msgGet:'+a.id,icon('file-text',20)+'<span>'+esc(a.name)+'<small>'+fileSize(a.size)+'</small></span>'+icon('download',16),'fileBubble','Download '+a.name)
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
 if(a==='msgPhoto'){
  const img=$('[data-action="msgPhoto:'+id+'"] img')
  if(img?.src?.startsWith('blob:'))dialog('Photo', '<img class="largePhoto" src="'+esc(img.src)+'" alt="'+esc(img.alt)+'">'+btn('msgGet:'+id,'Download','soft'))
  return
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
 let builtIn=null
 const recipient=group?room.title:friendLabel(currentFriend()?.label)
 dialog(gif?'Send a GIF':'Send a file','<p>To <b>'+esc(recipient)+'</b>'+(group?' · Current and future room members can download it.':'')+'</p>'+
 (gif?'<div class="gifShelf">'+gifChoices.map(([symbol,label],i)=>'<button type="button" class="outline" data-gif="'+i+'"><span>'+symbol+'</span>'+label+'</button>').join('')+'</div>':'')+
 '<label>'+(gif?'Or upload your own GIF':'Choose a file')+'<input type="file" id="msgFile" accept="'+(gif?'image/gif,.gif':attachmentTypes)+'"></label><small>Up to 10 MB</small><img id="photoDraft" hidden alt="Attachment preview">'+
 field('Message (optional)','caption',before,'text','maxlength='+(group?600:1000))+'<p id="fileStatus" role="status"></p>',v=>{
  const picker=$('#msgFile'),chosen=builtIn||picker.files[0],status=$('#fileStatus'),submit=modal.querySelector('[type=submit]')
  if(filePosting)return false
  if(!here()){toast('Reopen the conversation.');return false}
  if(!chosen||!chosen.size||chosen.size>10000000){toast('Choose a non-empty file up to 10 MB.');return false}
  if(gif&&!/\.gif$/i.test(chosen.name))return toast('Choose a GIF file.')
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
 },gif?'Send GIF':'Send file')
 const picker=$('#msgFile'),preview=$('#photoDraft')
 let url=''
 function draftImage(f){
  if(url)URL.revokeObjectURL(url)
  preview.hidden=!f||f.size>10000000||!/[.](png|gif|jpe?g|webp)$/i.test(f.name)
  if(!preview.hidden)preview.src=url=URL.createObjectURL(f)
 }
 picker.onchange=()=>{builtIn=null;draftImage(picker.files[0])}
 if(gif)for(const button of modal.querySelectorAll('[data-gif]'))button.onclick=()=>{
  picker.value='';builtIn=makeChatGif(+button.dataset.gif);draftImage(builtIn)
 }
 modal.addEventListener('close',()=>{if(url)URL.revokeObjectURL(url)},{once:true})
}

