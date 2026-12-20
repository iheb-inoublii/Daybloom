const inboxContacts=()=>circle.contacts.filter(f=>f.group||f.state==='active')
const displayChat=f=>f?.group?f.label:f?.displayName||friendLabel(f?.label)
let photos=new Map(),photoFetchAt=0
function loadFriendPhotos(){
 if(page!=='Friends'||file||!ready||Date.now()-photoFetchAt<60000)return
 photoFetchAt=Date.now()
 communityAPI('directory').then(list=>{
  photos=new Map(list.filter(c=>c.photo).map(c=>[c.label,c.photo]))
  if(page!=='Friends')return
  const side=$('#friendsList'),f=currentFriend()
  if(side)side.innerHTML=friendList()
  const header=$('#activePerson')
  if(f&&header)header.innerHTML=friendIdentity(f)
 }).catch(()=>{photoFetchAt=0})
}
function groupList(){
 const groups=circle.contacts.filter(f=>f.group&&!dbArchived(f))
 return (inboxContacts().some(dbArchived)?btn('dbFolder','Archived chats','link'):'')+title('Group chats',btn('talkGroup',icon('plus',15)+'New group','soft'))+
 groups.map(f=>btn('friendOpen:'+f.thread,friendIdentity(f)+(f.unread?'<span class="socialCount">'+f.unread+'</span>':''),'friendRow '+(f.thread===chatThread?'reading':''))).join('')+
 (!groups.length?'<small>Start a conversation with two or more friends.</small>':'')+'<hr class="chatRule">'
}
function newGroupChat(){
 const people=activeFriends()
 if(people.length<2)return toast('Add at least two friends to create a group.')
 dialog('New group chat',field('Group name','title','','text','required maxlength=40')+
 '<p>Choose 2–11 friends. Members can see each other’s usernames and everything sent to the group.</p><div class="selectPeople">'+people.map(f=>'<label class="flex"><input type="checkbox" name="'+esc(f.thread)+'">'+esc(friendLabel(f.label))+'</label>').join('')+'</div>',v=>{
  const ids=people.filter(f=>v[f.thread]).map(f=>f.thread)
  if(ids.length<2||ids.length>11){toast('Choose 2–11 friends.');return false}
  const submit=modal.querySelector('[type=submit]')
  submit.disabled=true
  contactApi('newChat',{title:v.title,people:ids}).then(async r=>{
   if(!submit.isConnected||!modal.open)return
   modal.close();readThread=chatThread=r.thread;await refreshSocial()
   render();$('#conversation')?.scrollIntoView?.({block:'nearest'})
  }).catch(e=>{submit.disabled=false;toast(e.message)})
  return false
 },'Create group')
}
function chatSettings(){
 const p=prefs()
 dialog('Chat backgrounds','<div class="wallPicker '+(p.chatStill?'stillPicker':'')+'">'+['Default','Aurora','Sunset','Lagoon','Night sky'].map((name,i)=>'<label><div class="skySample sky'+i+'"></div><span class="flex"><input name="theme" type="radio" value="'+i+'" '+(i===Number(p.chatTheme||0)?'checked':'')+'>'+name+'</span></label>').join('')+'</div>'+check('still','Pause animated backgrounds and stickers',!!p.chatStill)+blank('These settings apply to your chats on this account.'),v=>change({...p,chatTheme:+v.theme,chatStill:!!v.still}),'Apply')
}
function chatClass(){
 const i=Number(prefs().chatTheme)
 return 'chatCanvas sky'+([1,2,3,4].includes(i)?i:0)+(prefs().chatStill?' still':'')
}
function chatBar(){
 return '<div class="talkBar">'+btn('talkFind',icon('search',15)+'Search','link')+btn('talkPins','Pinned','link')+btn('talkWall','Background','link')+btn('dbArchive',dbArchived(currentFriend())?'Unarchive':'Archive','link')+(currentFriend()?.group?btn('dbGroupCall','Group call','soft'):'')+'</div>'
}
function chatSearch(pins){
 const thread=chatThread
 dialog(pins?'Pinned messages':'Search messages',(pins?'':field('Search this conversation','term','','search','maxlength=100 autofocus'))+'<div id="chatHits" role="status"></div>')
 const list=$('#chatHits'),input=modal.querySelector('[name=term]')
 let timer,version=0
 const search=async()=>{
  const q=input?.value.trim()||'',token=++version
  if(!pins&&!q){list.textContent='Search text, captions or file names.';return}
  list.textContent='Searching…'
  try{
   const {rows}=await contactApi('chatLookup',{thread,query:q})
   if(!list.isConnected||token!==version)return
   list.innerHTML=rows.map(r=>'<div class="chatResult"><small>'+esc(new Date(r.sent).toLocaleString())+'</small><p>'+esc(r.message||r.attachment?.name)+'</p>'+strip($('#dmLog [data-mid="'+r.seq+'"]')?btn('talkJump:'+r.seq,'Show in chat','soft'):'',btn('talkPin:'+r.seq,r.pinned?'Unpin':'Pin','outline'))+'</div>').join('')||blank(pins?'Use the three dots on a message to pin it here.':'No matches.')
  }catch(e){list.textContent=e.message}
 }
 if(input){input.oninput=()=>{clearTimeout(timer);timer=setTimeout(search,350)};input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(timer);search()}}}
 search()
}
async function talkAction(a,id,button){
 if(a==='talkGroup')return newGroupChat()
 if(a==='talkWall')return chatSettings()
 if(a==='talkFind'||a==='talkPins')return chatSearch(a==='talkPins')
 if(a==='talkSticker')return stickerPicker(id)
 if(a==='talkJump'){
  modal.close()
  const target=$('#dmLog [data-mid="'+id+'"]')
  if(target){target.scrollIntoView({block:'center'});target.animate?.([{outline:'3px solid var(--purple)'},{outline:'3px solid transparent'}],1800)}
  return
 }
 const f=currentFriend()
 if(!f)return
 if(a==='talkPin'){
  const pin=button.textContent.trim()==='Pin'
  await contactApi('pinChat',{thread:f.thread,seq:+id,pin})
  modal.close();await refreshSocial();toast(pin?'Pinned for this chat':'Unpinned')
 }
 if(a==='talkMembers'&&f.group)dialog(esc(f.label),blank((f.people||[]).map(x=>esc(friendLabel(x))).join(' · '))+btn('talkLeave','Leave group','outline danger'))
 if(a==='talkLeave'&&f.group)dialog('Leave this group?',blank('You will lose access to the conversation. Other members keep their messages.'),()=>{
  stopTyping();contactApi('leaveChat',{thread:f.thread}).then(()=>{chatThread='';refreshSocial();render()}).catch(e=>toast(e.message))
 },'Leave group')
}
// Right swipe on touch and a horizontal drag with a mouse both quote a message.
let quoteSwipe
document.addEventListener('pointerdown',e=>{
 const item=e.target.closest?.('[data-mid]')
 if(!item||e.target.closest?.('button,a,input')||!e.isPrimary||e.button!==0)return
 quoteSwipe={item,x:e.clientX,y:e.clientY,id:e.pointerId}
})
document.addEventListener('pointermove',e=>{
 const s=quoteSwipe
 if(!s||s.id!==e.pointerId)return
 const dx=e.clientX-s.x
 if(Math.abs(e.clientY-s.y)>30){s.item.style.transform='';quoteSwipe=null;return}
 if(!s.item.isConnected){quoteSwipe=null;return}
 if(dx>12){s.item.style.transform='translateX('+Math.min(64,dx)+'px)';s.item.setPointerCapture?.(s.id)}
})
for(const type of ['pointercancel','pointerup'])document.addEventListener(type,e=>{
 const s=quoteSwipe
 if(!s||s.id!==e.pointerId)return
 quoteSwipe=null;s.item.style.transform=''
 if(type==='pointerup'&&s.item.isConnected&&e.clientX-s.x>=52&&Math.abs(e.clientY-s.y)<30)optionsForMessage(s.item.dataset.mid,'Reply')
})
const bloomStickers=['Hi!','You got this','Big love','Break time','So proud','Sleepy','Study buddy','High five','Made it!']
function bloomSticker(i){
 const colors=['#7b66ea','#f5a831','#ee668b','#369b93','#ea8354','#6966c8','#689acf','#e8a82f','#da63ab']
 const petals=Array.from({length:9},(_,j)=>'<ellipse cx="70" cy="33" rx="14" ry="23" transform="rotate('+j*40+' 70 68)"/>').join('')
 const eyes=i===5||i===4?'<path d="M53 67q6 6 12 0m10 0q6 6 12 0" fill="none" stroke="#382049" stroke-width="3" stroke-linecap="round"/>':'<ellipse cx="59" cy="66" rx="3.3" ry="5"/><ellipse cx="81" cy="66" rx="3.3" ry="5"/>'
 return '<svg class="bloomSticker pose'+i+'" viewBox="0 0 140 151" role="img" aria-label="'+bloomStickers[i]+'"><g class="bud"><g fill="'+colors[i]+'" stroke="#fff" stroke-width="2">'+petals+'</g><circle cx="70" cy="68" r="32" fill="#ffe89c" stroke="white" stroke-width="3"/><g fill="#382049">'+eyes+'<path d="M62 76q8 4 16 0q-8 16-16 0"/></g><g fill="#ff9a83"><ellipse cx="51" cy="74" rx="5" ry="3"/><ellipse cx="89" cy="74" rx="5" ry="3"/></g></g><text class="budProp" x="96" y="52" font-size="32">'+['👋','💪','💖','☕','🌟','💤','📚','🙌','🎉'][i]+'</text><rect x="6" y="116" width="128" height="29" rx="14" fill="#302348" stroke="white" stroke-width="3"/><text fill="white" x="70" y="136" text-anchor="middle" font-family="system-ui" font-weight="700" font-size="15">'+bloomStickers[i]+'</text></svg>'
}
function chatBody(text){
 const quote=hubQuoted(text)
 if(quote)return hubQuoteBox(quote[1])+(giphyBubble(quote[2])||esc(quote[2]))
 const remote=giphyBubble(text)
 if(remote)return remote
 if(/^Group call · [A-Z2-9]{10}$/.test(text))return btn('roomAccept:'+text.slice(-10),'Join group call · '+text.slice(-10),'soft')
 const m=/^\[Bloom sticker ([0-8])\] /.exec(text)
 return m?bloomSticker(+m[1]):esc(text)
}
function stickerPicker(scope){
 const group=scope==='room',thread=group?room?.code:chatThread
 dialog('Bloom stickers','<div class="stickerPicker '+(prefs().chatStill?'stillPicker':'')+'">'+bloomStickers.map((name,i)=>btn('talkSend:'+i,bloomSticker(i),'outline','Send '+name)).join('')+'</div><small>Tap a sticker to send it.</small>')
 for(const [i,b] of [...modal.querySelectorAll('.stickerPicker button')].entries())b.onclick=async e=>{
  e.stopPropagation()
  if(thread!==(group?room?.code:chatThread)||!thread||b.disabled)return
  const text='[Bloom sticker '+i+'] '+bloomStickers[i]
  for(const node of modal.querySelectorAll('.stickerPicker button'))node.disabled=true
  try{
   if(group)await command('message',{text})
   else if(!await refreshSocial('send',{label:currentFriend()?.label,thread,text,clientId:uid()}))throw Error('Could not send sticker')
   if(b.isConnected)modal.close()
   const log=$(group?'#messages':'#dmLog');if(log)log.scrollTop=log.scrollHeight
  }catch(err){toast(err.message);for(const node of modal.querySelectorAll('.stickerPicker button'))node.disabled=false}
 }
}
function voiceWave(source,host){
 if(!host||!window.AudioContext)return
 const ctx=new AudioContext(),analyser=ctx.createAnalyser()
 const playback=source.tagName==='AUDIO'
 const node=playback?ctx.createMediaElementSource(source):ctx.createMediaStreamSource(source)
 node.connect(analyser)
 if(playback){analyser.connect(ctx.destination);source.addEventListener('play',()=>ctx.resume().catch(()=>{}))}
 ctx.resume().catch(()=>{})
 analyser.fftSize=1024
 const data=new Uint8Array(analyser.fftSize),canvas=document.createElement('canvas'),pen=canvas.getContext('2d')
 canvas.className='waveNote';canvas.width=640;canvas.height=120
 host.prepend(canvas)
 let frame,closed=false
 const cleanup=()=>{if(closed)return;closed=true;cancelAnimationFrame(frame);node.disconnect();ctx.close().catch(()=>{})}
 modal.addEventListener('close',cleanup,{once:true})
 function draw(){
  if(!canvas.isConnected||!modal.open)return cleanup()
  analyser.getByteTimeDomainData(data)
  pen.clearRect(0,0,640,120);pen.fillStyle=getComputedStyle(canvas).color
  for(let i=0;i<64;i++){
   let peak=0
   for(let j=0;j<16;j++)peak=Math.max(peak,Math.abs(data[i*16+j]-128))
   const h=Math.min(108,5+peak*2)
   pen.fillRect(10*i+2,60-h/2,6,h)
  }
  frame=requestAnimationFrame(draw)
 }
 draw()
}
