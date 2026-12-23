let boardOpen=false,ink='purple',relayServers=[{urls:'stun:stun.cloudflare.com:3478'}],cardState='',swStarted=false
async function communityAPI(op,values={}){
 const r=await personalFetch('/api/community',{method:'POST',headers:{'X-Daybloom':account,'Content-Type':'application/json'},body:JSON.stringify({op,...values}),signal:op==='relay'?AbortSignal.timeout(6500):undefined})
 const v=await r.json()
 if(!r.ok)throw Error(v.error||'Try again later.')
 return v
}
async function loadRelay(code=room?.code){
 try{
 const servers=await communityAPI('relay',{code})
 relayServers=[relayServers[0],...servers]
 }catch(e){
 if(!relayServers[1])toast(e.message)
 }
}
function weekly(){
 const days=lastDays(1+(new Date().getDay()+6)%7)
 return {week:days[0],minutes:sum(days,studied)}
}
async function publishCard(force=false){
 const p=prefs()
 if(file||!force&&!p.partner&&!p.rank&&!p.shareFriendName&&!p.publish&&!p.presence&&!p.league&&!p.shareActivity&&!p.shareGarden)return
 const body={...dbShare(p),...p.shareFriendName?{name:p.friendName||p.name}:{},...p.publish?{photo:p.photo,name:p.friendName||p.name,bio:p.bio}:{},...p.rank?weekly():{}}
 const key=account+JSON.stringify(body)
 if(!force&&key===cardState)return
 cardState=key
 try{await communityAPI('card',body)}catch{cardState='';if(force)toast('Sharing settings did not sync. Save preferences again.')}
}
function afterPlus(){
 if(!document.documentElement)return
 if(!swStarted&&navigator.serviceWorker){swStarted=true;navigator.serviceWorker.register('/sw.js').catch(()=>{})}
 publishCard()
 if(boardOpen&&page==='Study rooms'&&room)mountBoard()
}
function boardPanel(r){
 return boardOpen?pane('Shared whiteboard',strip(...['purple','green','black','red'].map(k=>btn('moreInk:'+k,k,'soft')),r.admin?tool('Erase','trash-2','Clear'):'')+'<canvas id="board" aria-label="Draw together" width="1200" height="720"></canvas><small>Draw with a finger or mouse. The last 120 strokes are saved.</small>'):''
}
function drawBoard(extra){
 const el=$('#board')
 if(!el||!room)return
 const ctx=el.getContext('2d')
 ctx.clearRect(0,0,1200,720);ctx.lineWidth=4;ctx.lineCap='round';ctx.lineJoin='round'
 for(let {points,ink} of (room.board||[]).concat(extra||[])){
 ctx.strokeStyle={purple:'#6848ce',green:'#12826a',red:'#dd345a',black:'#222237'}[ink]
 ctx.beginPath()
 for(let i=0;i<points.length;i+=2)ctx.lineTo(points[i]*1.2,points[i+1]*.72)
 ctx.stroke()
 }
}
function mountBoard(){
 drawBoard()
 let el=$('#board'),points
 if(!el)return
 const unit=v=>Math.max(0,Math.min(1000,Math.round(v*1000)))
 el.onpointermove=e=>{
 if(!points||!el.hasPointerCapture(e.pointerId)||points.length>=800)return
 const r=el.getBoundingClientRect()
 points.push(unit((e.clientX-r.left)/r.width),unit((e.clientY-r.top)/r.height));drawBoard({points,ink})
 }
 el.onpointerdown=e=>{if(points)return;points=[];el.setPointerCapture(e.pointerId);el.onpointermove(e)}
 el.onpointercancel=()=>{points=null;drawBoard()}
 el.onpointerup=e=>{
 if(!points||!el.hasPointerCapture(e.pointerId))return
 el.onpointermove(e);command('board',{points,ink}).catch(e=>{toast(e.message);drawBoard()});points=null
 }
}
async function accountCenter(){
 const {list,copies,verified,mfa,relay,alerts,scheduler}=await communityAPI('settings')
 dialog('Security & backups',listRow('Email service',mailEnabled?'Configured':'Setup required')+listRow('Video relay',relay?'Configured':'Direct calls only')+listRow('Push credentials',alerts?'Configured':'Setup required')+listRow('Reminder scheduling',scheduler?'Secret set · Test delivery':'Setup required')+btn('betaSetup','How to connect services','link')+'<h2>Signed-in devices</h2>'+ (list.map(x=>listRow(x.label+(x.current?' · This device':''),'Expires '+new Date(x.expires).toLocaleDateString(),x.current?'':btn('moreRevoke:'+x.id,'Sign out','soft'))).join('')||blank('Device controls are available for Daybloom password accounts.'))+
 (verified&&mailEnabled?tool('Mfa:'+(mfa?'off':'on'),'lock',mfa?'Disable login codes':'Enable email login codes'):blank('Login codes require a verified email and an active email service.'))+
 '<h2>Daily backups</h2>'+blank('The first sync with changes each day saves a copy of your personal records. Up to seven copies are kept.')+copies.map(c=>listRow(c.day,'JSON',btn('betaBackup:'+c.day,'Verify & restore','soft')+ib('moreCopy:'+c.day,'download','Download backup'))).join(''))
}
const chatEmoji=['❤️','👍','😂','😮','😢','🔥','👏','🎉']
function reactionsFor(m,group){
 if(!group&&currentFriend()?.group)return m.info?.votes||{}
 return group?m.reactions||Object.fromEntries((m.hearts||[]).map(tag=>[tag,'❤️'])):{author:m.info?.author,recipient:m.info?.recipient}
}
function myReaction(m,group){
 return reactionsFor(m,group)[group?room.me:currentFriend()?.group?currentFriend().tag:m.mine?'author':'recipient']
}
function reactionPicker(m,group,id){
 return '<div class="reactionPicker">'+chatEmoji.map((e,i)=>btn('pickEmoji'+i+':'+id,e,e===myReaction(m,group)?'soft':'outline',(e===myReaction(m,group)?'Remove ':'React with ')+e)).join('')+'</div>'
}
function messageExtras(m,group){
 const photo=/\.(jpe?g|png|gif|webp)$/i.test(m.attachment?.name)
 const id=group?m.id:m.seq,values=Object.values(reactionsFor(m,group))
 const chips=chatEmoji.map((e,i)=>{
  const n=values.filter(x=>x===e).length
  return n?btn('pickEmoji'+i+':'+id,e+' '+n,'reactionChip '+(myReaction(m,group)===e?'soft':'outline'),(myReaction(m,group)===e?'Remove ':'React with ')+e):''
 }).join('')
 return '<div class="msgExtra"><small>'+((group?m.edited:m.info?.edited)?'Edited ':'')+'</small>'+chips+(photo?'':btn('addReaction:'+id,'☺','reactionFace','React to message'))+ib('moreMessage:'+(group?m.id:m.seq),'ellipsis','Message options')+'</div>'
}
function optionsForMessage(id,op){
 const group=page==='Study rooms',f=currentFriend()
 const m=group?room.chat.find(x=>x.id===id):circle.messages.find(x=>x.seq===+id)
 if(!m||!group&&!f)return toast('Reopen this conversation.')
 const mine=group?m.tag===room.me:m.mine,body=group?m.text:m.message
 const send=(action,text)=>group?command('messageAction',{seq:id,action,text}):refreshSocial('messageAction',{seq:+id,thread:f.thread,label:f.label,action,text})
 if(op==='addReaction')return dialog('React to message',reactionPicker(m,group,id)+'<small>Choose the same emoji again to remove your reaction.</small>')
 if(op.startsWith('pickEmoji')){
  if(modal.open)modal.close()
  return send('react',chatEmoji[Number(op.slice(9))])
 }
 if(op==='Message')return dialog('Message',reactionPicker(m,group,id)+gifCredit(m.attachment?.name)+strip(!group&&body?btn('dbForward:'+id,'Forward text','soft'):'',!group&&m.info?.history?.length?btn('dbHistory:'+id,'History','soft'):'',!group?btn('talkPin:'+id,m.info?.pinned?'Unpin':'Pin','soft'):'',m.attachment?btn('msgGet:'+m.attachment.id,icon('download',16)+'Download','soft'):'',tool('Reply:'+id,'message-circle','Reply'),mine?tool('EditMsg:'+id,'pencil','Edit'):'',mine||group&&room.admin?tool('DeleteMsg:'+id,'trash-2','Delete'):'' ))
 if(op==='Reply'){
 modal.close();let input=$(group?'#chatForm input':'#dmForm input')
 hubReply(group,hubQuoted(body)?.[2]||body||(/\.(jpe?g|png|gif|webp)$/i.test(m.attachment?.name)?'Photo':m.attachment?.name)||'Message');input.focus();return
 }
 if(op==='Heart'){modal.close();return send('react')}
 const edit=op==='EditMsg'
 mailStep(edit?'Edit message':'Delete this message?',edit?field(group?'Message':'Message · Last 10 versions stay visible in this chat','text',body,'text','required maxlength='+(group?600:1000)):blank('This removes the message for everyone.'),async(v,current)=>{await send(edit?'edit':'delete',v.text);if(current())modal.close()},edit?'Save':'Delete')
}
async function voiceNote(scope){
 const group=scope==='room',thread=group?room?.code:chatThread,owner=account
 if(!navigator.mediaDevices?.getUserMedia)return toast('Microphone unavailable. Open Daybloom in a browser with microphone access.')
 if(group&&selfMember()?.micLocked)return toast('Microphone locked by admin.')
 if(!thread||filePosting)return toast('Open a conversation and finish any upload first.')
 const here=()=>account===owner&&!signedOut&&(group?page==='Study rooms'&&room?.code===thread&&!selfMember()?.micLocked:page==='Friends'&&chatThread===thread)
 sound()
 if(!localTimer)return toast('Audio unavailable. Try a different browser.')
 let stream,node,source,timer,ended=false,frames=[],n=0,peak=0,rate=localTimer.sampleRate
 const stop=()=>{
  clearInterval(timer)
  if(node){node.onaudioprocess=null;node.disconnect()}
  source?.disconnect();stream?.getTracks().forEach(t=>t.stop())
 }
 const cancel=()=>{ended=true;stop();frames=[];watch.disconnect()}
 const finish=()=>{
  if(ended)return
  ended=true;stop();watch.disconnect()
  if(!form.isConnected||!modal.open)return
  if(!here()){modal.close();return toast('The conversation changed. Recording discarded.')}
  if(n<rate*.3||peak<.001){modal.close();return toast('No audio detected. Check your microphone and try again.')}
  try{
   const samples=new Float32Array(n)
   let off=0
   for(const chunk of frames){samples.set(chunk,off);off+=chunk.length}
   frames=[]
   const note=new File([tutorWav(samples,rate,true)],'Voice-note.wav',{type:'audio/wav'})
   messageAction('msgAttach',scope,{voice:note,thread}).catch(()=>toast('Could not prepare the recording.'))
  }catch{modal.close();toast('Could not prepare your recording. Try a shorter note.')}
 }
 dialog('Voice message','<p role="status" id="noteTime">Waiting for microphone permission…</p><small>Up to 2 minutes. You can listen before sending. Close to discard.</small>',()=>{if(n)finish();return false},'Stop recording')
 const form=modal.querySelector('form'),clock=form.querySelector('#noteTime'),button=form.querySelector('[type=submit]')
 button.disabled=true
 const watch=new MutationObserver(()=>{if(!form.isConnected||!modal.open)cancel()})
 watch.observe(modal,{childList:true,attributes:true,attributeFilter:['open']})
 try{
  stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false})
  if(ended||!here())return cancel()
  await localTimer.resume()
  if(ended||!here())return cancel()
  source=localTimer.createMediaStreamSource(stream)
  node=localTimer.createScriptProcessor(4096,1,1)
  node.onaudioprocess=e=>{
   if(ended)return
   const chunk=e.inputBuffer.getChannelData(0).slice(0,rate*120-n)
   frames.push(chunk);n+=chunk.length
   for(const v of chunk)peak=Math.max(peak,Math.abs(v))
   button.disabled=n<rate*.3
   if(n>=rate*120)finish()
  }
  source.connect(node);node.connect(localTimer.destination)
  try{voiceWave(stream,form)}catch{}
  clock.textContent='Recording · 0:00'
  const started=Date.now()
  timer=setInterval(()=>{
   if(!here()||document.hidden){cancel();if(form.isConnected)modal.close();return}
   const sec=Math.floor(n/rate)
   clock.textContent='Recording · '+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')
   if(Date.now()-started>120000)finish()
   else if(!n&&Date.now()-started>5000){cancel();modal.close();toast('Audio capture stalled. Check microphone permissions.')}
  },250)
  stream.getAudioTracks()[0].onended=finish
 }catch{cancel();if(form.isConnected){modal.close();toast('Microphone unavailable. Allow microphone access in your browser settings and retry.')}}
}
function voicePlayer(blob,host){
 const player=document.createElement('audio'),url=URL.createObjectURL(blob)
 player.controls=true;player.src=url;player.style.width='100%'
 player.onerror=()=>{if(player.isConnected)toast('This browser cannot play the recording. Try downloading it.')}
 host.prepend(player)
 const watch=new MutationObserver(()=>{
  if(!modal.open||!player.isConnected){watch.disconnect();player.pause();URL.revokeObjectURL(url)}
 })
 watch.observe(modal,{childList:true,attributes:true,attributeFilter:['open']})
 return player
}

async function communityAction(a,id){
 const f=circle.contacts.find(x=>x.thread===id)
 switch(a){
 case 'PushOn':case 'PushOff':case 'PushTest':case 'LocalAlerts':return editPush(a)
 case 'Account':return accountCenter()
 case 'Copy':return download('Daybloom-'+id+'.json',JSON.stringify(await communityAPI('copy',{day:id})),'application/json')
 case 'Revoke':await communityAPI('revoke',{id});return accountCenter()
 case 'Mfa':{
 const result=await recoveryCall('mfa')
 return codePage('login','your verified address',result.id,async(check,current)=>{await recoveryCall('mfa',{enable:id==='on',check});if(current())await accountCenter()})
 }
 case 'Ranking':{
 const mine=weekly(),entries=(await communityAPI('directory')).filter(x=>x.week===mine.week&&x.minutes!=null)
 entries.push({...mine,label:'You'})
 dialog('Weekly study challenge',blank('Reach 5 hours from Monday through Sunday. Only friends who opt in are listed.')+entries.sort((a,b)=>b.minutes-a.minutes).map(x=>listRow(x.label==='You'?'You':friendLabel(x.label),duration(x.minutes))+progress(Math.min(100,x.minutes/3))).join('')+blank(prefs().rank?'Friends can see your weekly minutes.':'Only you can see your minutes.')+tool('Customize','settings','Sharing preferences'));return
 }
 case 'Profile':{
 const x=(await communityAPI('directory')).find(x=>x.label===f.label)
 dialog(esc(friendLabel(f.label)),'<div class="dbCover about'+(x?.banner||0)+'">'+(x?.garden?'<h2>'+esc(x.garden.title)+'</h2><p>Level '+(1+Math.floor(x.garden.total/100))+' · '+x.garden.total+' XP</p>':'')+(x?.photo?'<img class="miniPhoto" src="'+esc(x.photo)+'">':'')+listRow(x?.name||'',x?.bio||'No bio shared.')+'</div>');return
 }
 case 'ReportUser':return mailStep('Report account',field('What happened?','details','','text','required maxlength=1000'),async(v,current)=>{await communityAPI('report',{label:f.label,details:v.details});if(current())modal.close();toast('Report saved for review')},'Report')
 case 'Blocker':
 if(/iPhone|iPad|iPod/.test(navigator.userAgent))return phoneFocusSetup()
 return communityAction('DesktopBlocker')
 case 'PhoneFocus':return phoneFocusSetup()
 case 'FocusCreate':return phoneFocusSetup('create')
 case 'FocusRevoke':return phoneFocusSetup('revoke')
 case 'FocusCopy':{
  const field=$('#shortcutLink')
  try{await navigator.clipboard.writeText(field.value);$('#shortcutNotice').textContent='Copied. Paste into the URL action in Shortcuts.'}
  catch{field.select();$('#shortcutNotice').textContent='Select the whole link and tap Copy.'}
  return
 }
 case 'DesktopBlocker':return dialog('Website blocker',`
 ${btn('morePhoneFocus','Set up iPhone app blocking','soft')}
 <p>Block distracting sites during focus and unlock them on both short and long breaks.</p>
 <h3>Set up once on your computer</h3>
 <p><a class="jobExternal" href="/blocker.zip?v=2" download="Daybloom-blocker.zip">Download extension · v2</a></p>
 <ol style="padding-left:22px;line-height:1.6">
 <li>Extract the ZIP into a folder you can keep.</li>
 <li>Open <b>brave://extensions</b> or <b>chrome://extensions</b> in the address bar. Turn on <b>Developer mode</b>.</li>
 <li>Choose <b>Load unpacked</b> and select the folder containing <b>manifest.json</b>.</li>
 <li>Pin <b>Daybloom · Focus break</b> from the extensions menu. Open it, enter one domain per line (like youtube.com), leave <b>Follow my Daybloom focus timer</b> checked and select <b>Save settings</b>.</li>
 <li>Refresh Daybloom. Look for <b>Auto-block ready</b> on Focus or in a study room.</li>
 </ol>
 <p><b>Already have v1?</b> Replace the files in its folder with v2, click Reload on the extension card and refresh Daybloom.</p>
 <h3>During a session</h3>
 <p>Start a personal focus session or join a study room. When the host starts a 25-minute round, everyone with automatic blocking enabled blocks their own list. Joining mid-round works too. A reset, a break or leaving the room ends the room block. If a personal focus session is still running, its block continues.</p>
 <p>Pause, reset or take a break to unblock. Resume or start another focus session to block again. Use <b>End early</b> in the extension to lift the block for this session.</p>
 <p>Only new page loads in this browser are blocked. Close or refresh any distracting tabs already open. If you close Daybloom, blocking ends at the scheduled finish.</p>
 <small>On Android, use Digital Wellbeing. The browser extension works on desktop only.</small>`)
 case 'Groups':return dialog('Saved groups',all('group').map(x=>listRow(x.name,x.code,btn('moreJoin:'+x.code,'Join','soft')+ib('moreForget:'+x.id,'trash-2','Remove shortcut'))).join('')||blank('Open a room and choose Keep group to save it here.'))
 case 'Forget':change(remove(id));return communityAction('Groups')
 case 'Join':return roomForm(false,id)
 case 'Group':if(room.admin&&!room.permanent)await command('permanent');change({kind:'group',id:'group'+room.code,code:room.code,name:room.title});return toast(room.permanent?'Group saved':'Shortcut saved until the room expires')
 case 'Lobby':if(room.admin)change({kind:'group',id:'group'+room.code,code:room.code,name:room.title});return command('depart')
 case 'Board':boardOpen=!boardOpen;return render()
 case 'Ink':ink=id;return toast('Ink · '+id)
 case 'Erase':return command('board',{clear:true})
 case 'Message':case 'Heart':case 'Reply':case 'EditMsg':case 'DeleteMsg':return optionsForMessage(id,a)
 case 'Voice':return voiceNote(id)
 case 'Play':{
 const r=await personalFetch(messagePath(page==='Study rooms'?room.code:chatThread,id),{headers:{'X-Daybloom':account}})
 if(!r.ok)throw Error('Voice note unavailable.')
 const buf=await r.arrayBuffer(),sig=new Uint8Array(buf)
 const type=sig[0]===82?'audio/wav':sig[0]===26?'audio/webm':sig[0]===79?'audio/ogg':'audio/mp4'
 dialog('Voice message',btn('msgGet:'+id,'Download','link'))
 const player=voicePlayer(new Blob([buf],{type}),modal.querySelector('form .heading').parentNode)
 player.play().catch(()=>{});return
 }
 }
}


async function phoneFocusSetup(action='status'){
 dialog('iPhone app blocker','<p id="shortcutLoading">Checking your connection…</p>')
 const loading=$('#shortcutLoading')
 let info
 try{info=await communityAPI('focusLink',{action})}
 catch{loading.textContent='Could not check the link. Reconnect and open this guide again.';return}
 if(!modal.open||loading!==$('#shortcutLoading'))return
 const controls=info.token?
  '<label>Your private link<input id="shortcutLink" readonly value="'+esc(location.origin+'/api/focus-check?key='+info.token)+'"></label>'+btn('moreFocusCopy','Copy private link','primary')+'<p id="shortcutNotice" role="status">Copy now. The link is only shown once.</p>':
  info.linked?'<p>Link active · If you lost it, disconnect it and create another.</p>':
  (action==='revoke'?'<p>Link disconnected.</p>':'')+btn('moreFocusCreate','Create private link','primary')
 dialog('iPhone app blocker',`
 <p>Apple Shortcuts can send you back to the Home Screen when you open selected apps during focus. They open normally during pauses and breaks.</p>
 <div class="shortcutGuide">
 <details><summary>Already set up? Fix an automation error</summary>
 <p><b>“No URL Specified”</b> means the second action has no address. Tap the faded <strong>URL</strong> beside “Get contents of”. Tap <b>Select Variable</b>, then select the URL output directly below your first action. You can also paste your private link into the faded field. Leave the method on <b>GET</b>.</p>
 <p><b>“If FOCUS is anything”</b> leaves the comparison empty. The first field should use the result of <b>Get Text</b>. If you renamed that result FOCUS, it still works. Tap <strong>anything</strong> after <b>is</b> and type <code>FOCUS</code> there.</p>
 </details>
 <h3>1 · Connect your timer</h3>
 <p>Tap <b>Create private link</b>, then <b>Copy private link</b>. Anyone with the link can check your focus status. If it appears in a shared screenshot, disconnect it below and replace it in Shortcuts.</p>
 ${controls}
 <h3>2 · Choose distracting apps</h3>
 <p>Open <b>Shortcuts → Automation → + → App → Choose</b>. Select Instagram, TikTok, ProTube, Messenger, Reddit, YouTube or any others you have installed. Leave your Daybloom browser unchecked.</p>
 <p>Select <b>Is Opened</b> and <b>Run Immediately</b>. Tap <b>Next</b>, then <b>New Blank Automation</b> or <b>Create New Shortcut</b>.</p>
 <h3>3 · Build the automation</h3>
 <p>Use <b>Search Actions</b> at the bottom to add each action in order. Shortcuts may connect the fields for you.</p>
 <ol>
 <li><b>URL</b><br>Tap the address field and paste your private Daybloom link.</li>
 <li><b>Get Contents of URL</b><br>Tap the faded <strong>URL</strong> beside “Get contents of”. Choose <b>Select Variable</b> and tap the URL output under the first action. Keep <b>GET</b>.</li>
 <li><b>Get Text from Input</b><br>Check that the field after “Get text from” says <strong>Contents of URL</strong>. If empty, tap it and select the output of the previous action.</li>
 <li><b>If</b><br>Use the <strong>Text</strong> output of Get Text in the first field. Set the condition to <b>is</b>. Tap <strong>anything</strong> on the right or underneath and type <code>FOCUS</code> in capitals.</li>
 <li><b>Go to Home Screen</b><br>Press and hold this action, then drag it between <b>If</b> and <b>Otherwise</b>. Leave Otherwise empty.</li>
 </ol>
 <h3>4 · Check the finished layout</h3>
 <p>The shaded labels are connected variables. You type only the private address and the word <code>FOCUS</code>.</p>
 <div class="shortcutExample">
 <div>🔗 URL · Your private link</div>
 <div>Get contents of <strong>URL</strong></div>
 <div>Get text from <strong>Contents of URL</strong></div>
 <div>If <strong>Text</strong> is <code>FOCUS</code></div>
 <div class="insideIf">↳ Go to Home Screen</div>
 <div>Otherwise</div><div>End If</div>
 </div>
 <h3>5 · Test both states</h3>
 <p>Start a focus session in Daybloom. Wait a few seconds, then tap <b>▶</b> at the bottom right in Shortcuts. Allow the connection if prompted. You should land on the Home Screen.</p>
 <p>Return to Shortcuts and tap <b>✓</b> or <b>Done</b> to save. Open a selected app during focus. It should send you home. Pause the timer, wait a few seconds and open the same app again. It should stay open.</p>
 </div>
 <p>Requires internet. Each check runs when an app opens or comes back to the foreground. An app may appear briefly. Apps already in use stay open. This does not silence notifications.</p>
 ${info.linked||info.token?btn('moreFocusRevoke','Disconnect private link','outline'):''}
 ${btn('moreDesktopBlocker','Desktop setup','link')}`)
}
