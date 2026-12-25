const arcadeGames=[
 ['Werewolf','🌙',4,'Find the hidden wolf before the village falls.','At night, the wolf picks a victim and the seer checks one player. Discuss and vote by day. The wolf wins with two survivors. Ties trigger a new vote.'],
 ['Mr White','🕵️',3,'Give a clue. Spot who never saw the word.','Everyone gives one clue per talking round. Vote after the last talking round. Only Mr White lacks the word. Survive to the last two or guess correctly when caught to win. Each winning player earns a point. Every round has a new word and a fresh role draw.'],
 ['Petal Rush','🌸',2,'Match colors and symbols. Race to an empty hand.','Match the flower color or the symbol. Exact pairs leave together. Sun gives another turn. Rain makes the next player draw one. Draw to pass. Clear your hand first.'],
 ['Sketch Sprint','🎨',2,'Draw a secret word while friends race to guess.','Everyone draws once per round. Each turn gets a different random English prompt. Draw without writing letters. The first correct guess earns 10 points and the artist gets 5.'],
 ['Bent Walad','🔤',2,'One letter, seven categories. Play in Arabic or Latin script.','Fill a girl’s name, boy’s name, animal, plant, object, country and job starting with the letter. First complete row stops everyone. Unique answers earn 10, shared answers 5. The host can reject invalid answers before scoring. Five rounds.'],
 ['Number Dash','⚡',2,'Race to solve five mental math puzzles.','Multiply first, then add. First correct answer earns 10 points. Five rounds.'],
 ['Crowd Call','💬',2,'Would you rather? Predict the group favorite.','Pick one option in secret. Everyone on the majority side gets one point. Both groups score on a tie. Five rounds.'],
 ['Word Twist','🧩',2,'Unscramble the letters before your friends.','Type the original English word. The first correct answer earns 10 points. Five rounds.']
]
let sketchView=null
function sketchPanel(g,my,who){
 const wide=my&&sketchView?.step===g.step&&sketchView.code===g.code
 const zoom=wide&&sketchView.zoom,pan=zoom&&sketchView.pan
 const tools=arcadeColors.map((c,i)=>btn('arcColor:'+i,'<i style="background:'+c+'"></i>','arSwatch '+(i===arcadeInk&&!pan?'arChosen':''),['Black','Red','Blue','Green','Orange','Eraser'][i])).join('')+arcadeButton('Clear','Clear','link')
 return '<div class="sketchPanel'+(wide?' sketchWide':'')+'"><div class="sketchHead"><h3>'+(my?'Draw · '+esc(g.word):who+' is drawing')+'</h3>'+
 (wide?'<b id="sketchTime"></b>':'')+(my?arcadeButton('Expand',icon(wide?'shrink':'expand',17)+(wide?'Done':'Expand'),'soft'):'')+'</div>'+
 '<div id="sketchFrame" class="'+(zoom?'sketchZoom':'')+'"><canvas width="1800" height="900" id="arPad" class="'+(my?'arDrawing':'')+(pan?' sketchPan':'')+'"></canvas></div>'+
 (my?'<div class="sketchTools">'+tools+'</div>':arcadeField('answer','Guess the word','Guess'))+
 (wide?'<div class="sketchModes">'+arcadeButton('Zoom',zoom?'Fit canvas':'Zoom 2×','soft')+(zoom?arcadeButton('Pan',pan?'Resume drawing':'Move canvas',pan?'primary':'outline'):'')+'</div>':'')+'</div>'
}
let arcadeChatOpen=false
let arcadeRoom=null,arcadeCode='',arcadeDraft={},arcadeLine=null,arcadeInk=0,arcadeDelay=0,arcadePending=Promise.resolve(),arcadeSyncing=false,arcadeOffset=0,arcadeTick=0
const arcadeColors=['#24223d','#e04165','#4171df','#078667','#ee9c19','#ffffff']
const arcadeStore=()=> 'gameRoom:'+account
const arcadeButton=(action,text,style='soft')=>btn('arc'+action,text,style)
const arcadeCategories=ar=>ar?['بنت','ولد','حيوان','نبات','جماد','بلاد','مهنة']:['Girl’s name','Boy’s name','Animal','Plant','Object','Country','Job']
function arcadeHome(){
 return '<div id="gameVoice" hidden></div><div id="arcade">'+(arcadeRoom?arcadeBoard():arcadeShelf())+'</div>'
}
function arcadeShelf(){
 return '<section class="arHero"><div><small>DAYBLOOM  /  PLAY</small><h2>Game night</h2><p>Pick a game, share your code and play together.</p></div><div class="arJoin"><input id="arCode" maxlength="8" aria-label="Game code" placeholder="Game code" autocomplete="off">'+arcadeButton('Join','Join','primary')+'</div></section>'+
 '<div class="arGrid">'+arcadeGames.map(([name,emoji,min,tag],i)=>'<section class="card arTile"><div class="arPoster arTone'+i+'"><span>'+emoji+'</span><small>'+min+'–8 players</small></div><h3>'+name+'</h3><p>'+tag+'</p>'+arcadeButton('Create:'+i,'Create room '+icon('plus',15),'soft')+'</section>').join('')+'</div>'
}
function arcadeEnter(game,code){
 const join=game==null
 dialog(join?'Join a game':arcadeGames[game][0],blank(join?'Enter your friend’s game code.':arcadeGames[game][4])+(join?field('Game code','code',code,'text','required minlength="8" maxlength="8"'):'')+field('Player name','name',prefs().name||profile?.handle||'','text','required maxlength="22"')+blank('Anyone with the code can join the lobby. Rooms expire after four hours. Keep private details out of chat.'),v=>{
 if(!v.name)return false
 arcadeRequest(join?'join':'create',null,{game,code:v.code?.toUpperCase(),name:v.name})
 },join?'Join room':'Create room')
}
function arcadeStoreRoom(g){
 if(!g||g.phase!=='draw'||g.step!==sketchView?.step||g.code!==sketchView?.code)sketchView=null
 if(!g||arcadeCode!==g.code){gameCallNames=[];arcadeChatOpen=false}
 arcadeRoom=g;arcadeCode=g?.code||''
 if(!g&&room?.game)gameCallEnd()
 if(g&&room?.game===g.code&&onCall())applyGameSilence()
 if(g)arcadeOffset=g.now-Date.now()
 try{if(g)sessionStorage.setItem(arcadeStore(),arcadeCode);else sessionStorage.removeItem(arcadeStore())}catch{}
}
function arcadeRequest(move,value,extra={}){
 const code=arcadeCode,step=arcadeRoom?.step,acc=account
 const run=async()=>{
 if(acc!==account||signedOut||code!==arcadeCode||move==='poll'&&!code)return
 try{
 const r=await personalFetch('/api/community',{method:'POST',headers:{'X-Daybloom':account,'Content-Type':'application/json'},body:JSON.stringify({op:'party',move,value,code,step,rev:arcadeRoom?.rev,...extra}),signal:AbortSignal.timeout(10000)})
 const v=await r.json()
 if(acc!==account||signedOut||code!==arcadeCode)return
 if(!r.ok){
 if([403,404].includes(r.status)&&!['join','create'].includes(move)){arcadeStoreRoom(null);arcadePaint()}
 throw Error(v.error||'Try again.')
 }
 const status=$('#arSync');if(status)status.textContent='Connected'
 if(v.callers){gameCallNames=v.callers;gameCallPaint()}
 if(v.same)return
 if(v.left||arcadeRoom?.step!==v.step){arcadeDraft=v.phase==='lobby'&&arcadeRoom?.phase==='lobby'&&v.game===arcadeRoom.game&&v.code===arcadeRoom.code?arcadeDraft:{};arcadeLine=null;clearTimeout(arcadeDelay)}
 arcadeStoreRoom(v.left?null:v)
 if(!arcadeLine||!arcadeRoom)arcadePaint()
 }catch(e){
 const status=$('#arSync');if(status&&move==='poll')status.textContent='Reconnecting…'
 if(move!=='poll')toast(e.message||'Try again.')
 }
 }
 arcadePending=arcadePending.then(run,run)
 return arcadePending
}
function arcadePaint(){
 const root=$('#arcade')
 if(page!=='Games'||!root)return
 const el=document.activeElement,field=el?.closest?.('#arcade input')?.id,start=el?.selectionStart,end=el?.selectionEnd
 root.innerHTML=arcadeRoom?arcadeBoard():arcadeShelf()
 if(field&&document.getElementById(field)){
 const dest=document.getElementById(field)
 dest.focus({preventScroll:true});dest.setSelectionRange(start,end)
 }
 arcadeBind()
}
function arcadeBoard(){
 const g=arcadeRoom,[name,emoji,min,,rules]=arcadeGames[g.game],host=g.me===0,ps=g.players
 const people=ps.map((p,i)=>'<div class="arPlayer '+(p.out?'arOut':g.turn===i&&g.phase!=='end'?'arTurn':'')+'"><b>'+esc(p.name)+(i===g.me?' (you)':'')+'</b><small>'+[i===0?'Host':'',p.out?'Out':p.voted?'Voted':'',p.role||'',g.phase==='cards'?p.count+' cards':g.game===1||g.game>2?p.score+' pts':'',p.choice!=null?esc(g.question.split('|')[p.choice]):''].filter(Boolean).join(' · ')+'</small>'+(host&&i&&g.phase==='lobby'?arcadeButton('Kick:'+i,'Remove','link'):'')+'</div>').join('')
 const waiting=g.phase==='lobby',over=g.phase==='end'
 const lobby='<div class="arCenter"><div class="arEmblem">'+emoji+'</div><h2>'+name+'</h2><p>'+rules+'</p><p>'+ps.length+' / 8 players · '+(ps.length<min?'Need '+(min-ps.length)+' more':'Ready to play')+'</p>'+
 (host?(g.game===4?select('Alphabet','arAlpha',['Arabic · العربية','Latin · ABC'],arcadeDraft.alpha):g.game===1?select('Game rounds (new words)','arCycles',Array.from({length:10},(_,i)=>String(i+1)),String(arcadeDraft.cycles||3))+select('Talking rounds before each vote','arTalks',['1','2','3','4','5'],String(arcadeDraft.talks||2)):g.game===3?select('How many rounds?','arCycles',Array.from({length:10},(_,i)=>(i+1)+' · '+((i+1)*ps.length)+' turns total'),(arcadeDraft.cycles||1)+' · '+((arcadeDraft.cycles||1)*ps.length)+' turns total'):'')+
 (ps.length>=min?arcadeButton('Start','Start game','primary'):'')+'<details><summary>Change game</summary>'+strip(...arcadeGames.map(([n,e],i)=>arcadeButton('Select:'+i,e+' '+n)))+'</details>':blank('Waiting for the host to start.'))+'</div>'
 return '<section class="card arTop">'+title(emoji+' '+name,arcadeButton('Leave','Leave','outline'))+'<div class="arFlex"><small id="arSync">Connected</small>'+arcadeButton('Copy','Code · '+g.code+' '+icon('copy',15))+(waiting?arcadeButton('Invite','Invite friends','primary')+arcadeButton('Share','Share','outline'):'')+'</div></section>'+
 '<div class="arLayout"><section class="card arMain">'+(waiting?lobby:
 '<div class="arFlex"><b>Round '+(g.game===3?Math.ceil(g.round/ps.length)+' / '+(g.cycles||1)+' · Turn '+(g.turn+1)+' / '+ps.length:g.game===1?g.round+' / '+(g.cycles||1):g.round)+'</b><b id="arClock"></b>'+arcadeButton('Rules','Rules','link')+'</div>'+
 (over?'<div class="arCenter"><div class="arEmblem">🏆</div><h2>'+esc(g.summary)+'</h2>'+(g.word&&g.game!==1?'<p>Answer · '+esc(g.word)+'</p>':'')+(host?arcadeButton('Reset','Play again or switch games','primary'):blank('Waiting for the host to reopen the lobby.'))+'</div>':arcadeStage(g)))+
 (g.game===1&&g.clues?.length?'<div class="arClues"><h3>Round clues</h3>'+g.clues.map((c,i)=>(g.talks>1&&c.talk&&c.talk!==g.clues[i-1]?.talk?'<h4>Talking round '+c.talk+'</h4>':'')+'<div><b>'+esc(c.name)+'</b> · '+esc(c.text)+'</div>').join('')+'</div>':'')+
 (!waiting&&!over&&host?arcadeButton('Confirm','Return everyone to lobby','link'):'')+'</section><div class="stack"><section class="card"><h3>Players · '+ps.length+'</h3><div class="arPeople">'+people+'</div></section>'+
 '<section class="card arChatCard"><h3>Game chat</h3><button type="button" class="arChatSwitch" data-action="arcToggleChat" aria-controls="arChatBody" aria-expanded="'+arcadeChatOpen+'">'+icon('message-circle',18)+(arcadeChatOpen?'Hide chat':'Show chat')+icon('chevron-down',16)+'</button><div id="arChatBody"><div id="arLog">'+(g.chat.map(m=>'<div class="'+(m.name?'':'arNews')+'">'+(m.name?'<b>'+esc(m.name)+'</b> · ':'')+esc(m.text)+'</div>').join('')||blank('Say hello to your group.'))+'</div>'+
 (g.phase==='night'?blank('Night · Chat, microphones and cameras are paused.'):ps[g.me].out&&!over?blank('Spectating this round.'):arcadeField('chat','Message','Send'))+'</div></section></div></div>'
}
function arcadeField(k,h,label){
 return '<div class="arFlex"><input id="ar'+k+'" data-ar="'+k+'" value="'+esc(arcadeDraft[k]||'')+'" placeholder="'+h+'" aria-label="'+h+'" maxlength="120" autocomplete="off">'+arcadeButton(k,label,'primary')+'</div>'
}
function arcadeStage(g){
 const me=g.players[g.me],my=g.turn===g.me,host=!g.me
 const who=esc(g.players[g.turn]?.name)
 const word=s=>'<div class="arWord">'+esc(s)+'</div>'
 if(g.phase==='reveal')return word(g.summary)+(host?arcadeButton('Next',g.game===3&&g.turn+1<g.players.length?'Next artist':'Next round','primary'):blank('Next turn coming up…'))
 if(g.phase==='cards'){
 const card=(v,i)=>{
 const [s,t]=v.split(' '),valid=s===g.top.split(' ')[0]||t===g.top.split(' ')[1]
 const art='<span class="arCard ar'+s+'"><b>'+t+'</b><small>'+s+'</small></span>'
 return i==null?art:my&&valid?arcadeButton('Play:'+i,art,'arPlayable'):art
 }
 return '<div class="arCenter">'+card(g.top)+'<h3>'+(my?'Your turn':who+' is playing')+'</h3><p>Match the color or symbol. Identical pairs go together.</p></div><div class="arHand">'+g.hand.map(card).join('')+'</div>'+(my?arcadeButton('Pass','Draw & pass'):'')
 }
 if(g.phase==='draw')return sketchPanel(g,my,who)
 if(g.phase==='race')return word(g.question)+arcadeField('answer','Your answer','Submit')
 if(g.phase==='choice')return '<h3>Which would you choose?</h3><div class="stack">'+g.question.split('|').map((v,i)=>arcadeButton('Choose:'+i,esc(v),g.choice===i?'primary':'soft')).join('')+'</div>'+blank('Picks stay secret until the reveal.')
 if(g.phase==='table'||g.phase==='review'){
 const cats=arcadeCategories(g.arabic)
 if(g.phase==='review')return '<h3>Review · '+g.letter+'</h3>'+blank('10 unique · 5 shared · 0 invalid. The host can tap a score to exclude or restore it.')+'<div class="arSheet"><table><thead><tr><th>Player</th>'+cats.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+g.players.map((p,j)=>'<tr><th>'+esc(p.name)+'</th>'+p.answers.map((v,i)=>'<td>'+esc(v||'—')+'<br>'+(host?arcadeButton('Reject:'+(7*j+i),p.points[i]<0?'Undo':String(p.points[i]),'soft'):Math.max(0,p.points[i]))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+(host?arcadeButton('Next','Confirm scores','primary'):blank('Waiting for scores.'))
 const hint=g.arabic?'Write in Arabic or Arabizi (Latin letters and numbers). Fill all seven fields to stop. The host checks the letter during review.':'Start every answer with this letter.'
 return word(g.letter)+'<p>'+hint+' Answers save as you type. Stop ends the round for everyone.</p><div class="arCells" dir="'+(g.arabic?'rtl':'ltr')+'">'+cats.map((c,i)=>'<label>'+c+'<input dir="auto" autocomplete="off" maxlength="36" id="arCell'+i+'" data-ar="cell'+i+'" value="'+esc(arcadeDraft['cell'+i]??g.answers?.[i])+'"></label>').join('')+'</div>'+arcadeButton('Stop','Stop & compare','primary')
 }
 if(me.out)return word('Spectating')+blank('You are out. Follow the discussion in game chat.')
 let head=word(g.role)+(g.vision?blank(esc(g.vision)):'')+(g.word?'<p>Secret word · <b>'+esc(g.word)+'</b></p>':'')
 if(g.phase==='last')return head+(my?arcadeField('answer','One final guess','Guess'):blank('Mr White has one last guess.'))
 if(g.phase==='clue')return head+'<h3>Talking round '+(g.talk||1)+' / '+(g.talks||1)+'</h3>'+(my?arcadeField('answer','Give a clue','Send clue')+arcadeButton('Spoken',icon('mic',16)+'I spoke · Next player','soft'):blank(who+' is giving a clue.'))
 const night=g.phase==='night'
 if(night&&(g.role==='Villager'||g.vote!=null))return head+blank('Night · Wait for sunrise.')
 return head+'<h3>'+(night?g.role==='Wolf'?'Choose a victim':'Check a player':'Discuss, then vote someone out')+'</h3>'+strip(...g.players.map((p,i)=>p.out||i===g.me?'':arcadeButton('Vote:'+i,esc(p.name),i===g.vote?'primary':'outline')))
}

function arcadeTime(){
 const c=$('#arClock')
 if(c&&arcadeRoom)c.textContent=arcadeRoom.until?Math.max(0,Math.ceil((arcadeRoom.until-Date.now()-arcadeOffset)/1000))+'s':''
 const counter=$('#sketchTime');if(counter&&c)counter.textContent=c.textContent
}
function arcadeBind(){
 gameCallPaint()
 if(page!=='Games')return
 if(!arcadeRoom&&!arcadeCode){
  try{arcadeCode=sessionStorage.getItem(arcadeStore())||''}catch{}
 if(arcadeCode)arcadeRequest('poll')
 }
 arcadeTime()
 const log=$('#arLog');if(log)log.scrollTop=log.scrollHeight
 if(!arcadeRoom?.lines)arcadeLine=null
 const canvas=$('#arPad')
 if(!canvas)return
 const ctx=canvas.getContext('2d')
 ctx.setTransform(canvas.width/600,0,0,canvas.height/300,0,0)
 const frame=$('#sketchFrame')
 if(frame.classList.contains('sketchZoom')){
  const view=sketchView
  frame.scrollLeft=view.x??(frame.scrollWidth-frame.clientWidth)/2
  frame.scrollTop=view.y??(frame.scrollHeight-frame.clientHeight)/2
  frame.onscroll=()=>{if(frame.isConnected){view.x=frame.scrollLeft;view.y=frame.scrollTop}}
 }
 function stroke(color,pts){
 ctx.lineWidth=color===5?24:5;ctx.strokeStyle=arcadeColors[color];ctx.lineCap='round';ctx.lineJoin='round'
 ctx.beginPath();ctx.moveTo(pts[0]%600,Math.floor(pts[0]/600));ctx.lineTo(pts[0]%600+.1,Math.floor(pts[0]/600))
 for(const v of pts)ctx.lineTo(v%600,Math.floor(v/600))
 ctx.stroke()
 }
 for(const [color,pts] of arcadeRoom.lines)stroke(color,pts)
 if(arcadeRoom.me!==arcadeRoom.turn)return
 if(canvas.classList.contains('sketchPan')){
  let origin
  canvas.onpointerdown=e=>{
   if(!e.isPrimary)return
   canvas.setPointerCapture(e.pointerId)
   origin=[frame.scrollLeft+e.clientX,frame.scrollTop+e.clientY]
  }
  canvas.onpointermove=e=>{
   if(!origin||!canvas.hasPointerCapture(e.pointerId))return
   frame.scrollLeft=origin[0]-e.clientX
   frame.scrollTop=origin[1]-e.clientY
   sketchView.x=frame.scrollLeft;sketchView.y=frame.scrollTop
  }
  canvas.onlostpointercapture=()=>{origin=null}
  return
 }
 const point=e=>{
 const r=canvas.getBoundingClientRect()
 return Math.max(0,Math.min(599,Math.floor(600*(e.clientX-r.left)/r.width)))+600*Math.max(0,Math.min(299,Math.floor(300*(e.clientY-r.top)/r.height)))
 }
 canvas.onpointerdown=e=>{
 if(!e.isPrimary)return
 canvas.setPointerCapture(e.pointerId)
 arcadeLine=[point(e)];stroke(arcadeInk,arcadeLine)
 }
 canvas.onpointermove=e=>{
 if(!arcadeLine||!e.isPrimary)return
 const v=point(e),prev=arcadeLine.at(-1)
 if(Math.hypot(v%600-prev%600,Math.floor(v/600)-Math.floor(prev/600))<3)return
 arcadeLine.push(v);stroke(arcadeInk,[prev,v])
 if(arcadeLine.length===120){arcadeRequest('ink',arcadeLine,{color:arcadeInk});arcadeLine=[v]}
 }
 canvas.onlostpointercapture=()=>{
 if(!arcadeLine)return
 arcadeRequest('ink',arcadeLine,{color:arcadeInk});arcadeLine=null
 }
}
function arcadeCells(){return Array.from({length:7},(_,i)=>arcadeDraft['cell'+i]??arcadeRoom.answers?.[i]??'')}
document.addEventListener('input',e=>{
 const k=e.target.dataset?.ar
 if(e.target.name==='arAlpha')arcadeDraft.alpha=e.target.value
 if(e.target.name==='arTalks')arcadeDraft.talks=Number(e.target.value)
 if(e.target.name==='arCycles')arcadeDraft.cycles=parseInt(e.target.value,10)
 if(!k)return
 arcadeDraft[k]=e.target.value
 if(k.startsWith('cell')){
  clearTimeout(arcadeDelay)
  arcadeDelay=setTimeout(()=>{if(arcadeRoom?.phase==='table')arcadeRequest('fill',arcadeCells())},250)
 }
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&document.querySelector('.sketchWide'))arcadeClick('arcExpand')
 if(e.key==='Enter'&&!e.isComposing&&['chat','answer'].includes(e.target.dataset?.ar)){e.preventDefault();arcadeClick('arc'+e.target.dataset.ar)}
})
function arcadeInvitation(text){
 const code=/^Game night · [^\n]+ · Code ([A-Z2-9]{8})$/.exec(text)?.[1]
 return code?arcadeButton('Accept:'+code,'Join game','soft'):''
}
async function arcadeClick(a,id){
 const g=arcadeRoom
 if(a==='arcToggleChat'){
  arcadeChatOpen=!arcadeChatOpen
  arcadePaint()
  document.querySelector('.arChatSwitch')?.focus({preventScroll:true})
  return
 }
 if(a==='arcAccept'){
  goto('Games')
  if(arcadeCode&&arcadeCode!==id)return toast('Leave your current game before joining another.')
  if(!arcadeCode)arcadeEnter(null,id)
  return
 }
 if(a==='arcCreate')return arcadeEnter(+id)
 if(a==='arcJoin')return arcadeEnter(null,$('#arCode').value.trim().toUpperCase())
 if(!g)return
 if(a==='arcInvite'){
  await refreshSocial()
  if(arcadeCode!==g.code||page!=='Games')return
  const friends=inboxContacts().filter(f=>!dbArchived(f))
  return dialog('Invite friends',blank('Send a game code to a friend or group chat.')+(friends.map(f=>listRow(displayChat(f),f.group?'Group chat':f.online?'Online':'Offline',arcadeButton('Send:'+f.thread,'Send invite'))).join('')||blank('No chats yet. Use Share to send the code.')))
 }
 if(a==='arcSend'){
  const f=inboxContacts().find(c=>c.thread===id)
  if(!f||g.phase!=='lobby')return toast('Return to the lobby to invite players.')
  const text='Game night · '+arcadeGames[g.game][0]+' · Code '+g.code
  if(await refreshSocial('send',{thread:f.thread,label:f.label,text,clientId:uid()})){modal.close();toast('Invitation sent')}
  return
 }
 if(a==='arcKick'&&g.me===0&&g.phase==='lobby'){
  const person=g.players[+id]
  return dialog('Remove player?',blank(esc(person.name)+' will lose access to this room.'),()=>{
   if(arcadeRoom?.step===g.step&&arcadeRoom.players[+id]?.name===person.name)arcadeRequest('remove',+id)
  },'Remove player')
 }
 if(a==='arcRules')return dialog(arcadeGames[g.game][0],blank(arcadeGames[g.game][4]))
 if(a==='arcLeave'||a==='arcConfirm'){
 const leave=a==='arcLeave'
 return dialog(leave?'Leave this room?':'End this game?',blank((g.phase==='lobby'?'You can rejoin with the room code.':'Everyone will return to the lobby and the current game will end.')+(gameCallLive()?(leave?' You will also leave the call.':' Your call will continue.'):'')),()=>{
  if(leave&&room?.game)gameCallEnd().finally(()=>arcadeRequest('leave'))
  else arcadeRequest(leave?'leave':'reset')
 },leave?'Leave room':'End game')
 }
 if(a==='arcShare'||a==='arcCopy'){
 const invite='Join '+arcadeGames[g.game][0]+' in Daybloom · Social → Games · Code '+g.code
 if(a==='arcShare'&&navigator.share){await navigator.share({text:invite,url:location.origin});return}
 try{await navigator.clipboard.writeText(a==='arcCopy'?g.code:invite+' '+location.origin);toast(a==='arcCopy'?'Game code copied':'Invitation copied')}
 catch{dialog('Share game',blank(esc(invite))+field('Game code','copyGame',g.code,'text','readonly'))}
 return
 }
 if(a==='arcSpoken')return arcadeRequest('spoken')
 if(a==='arcStart'&&arcadeRoom.game===1)return arcadeRequest('start',null,{cycles:Number($('[name="arCycles"]').value),talks:Number($('[name="arTalks"]').value)})
 if(a==='arcStart'&&arcadeRoom.game===3)return arcadeRequest('start',null,{cycles:parseInt(document.querySelector('[name="arCycles"]').value,10)})
 if(a==='arcStart')return arcadeRequest('start',document.querySelector('[name="arAlpha"]')?.value.startsWith('Arabic')?'ar':'latin')
 if(a==='arcExpand'||a==='arcZoom'||a==='arcPan'){
  if(arcadeLine||g?.phase!=='draw'||g.me!==g.turn)return
  if(a==='arcExpand')sketchView=sketchView?null:{code:g.code,step:g.step}
  else if(a==='arcZoom')Object.assign(sketchView,{zoom:!sketchView.zoom,pan:false,x:null,y:null})
  else sketchView.pan=!sketchView.pan
  arcadePaint()
  document.querySelector('[data-action="'+a+'"]')?.focus({preventScroll:true})
  return
 }
 if(a==='arcColor'){if(sketchView)sketchView.pan=false;arcadeInk=+id;return arcadePaint()}
 if(a==='arcStop'){clearTimeout(arcadeDelay);return arcadeRequest('stop',arcadeCells())}
 if(a==='arcchat'||a==='arcanswer'){
 const k=a.slice(3),text=arcadeDraft[k]?.trim()
 if(!text)return
 arcadeDraft[k]='';const el=$('#ar'+k);if(el)el.value=''
 return arcadeRequest(k,text)
 }
 return arcadeRequest(a.slice(3).toLowerCase(),id==null?null:+id)
}
setInterval(()=>{
 if(page!=='Games'||document.hidden||!ready||signedOut||!arcadeCode)return
 arcadeTime()
 if(arcadeSyncing||arcadeLine||arcadeTick>Date.now())return
 arcadeTick=Date.now()+(arcadeRoom?.phase==='draw'?850:1900)
 arcadeSyncing=true
 arcadeRequest('poll').finally(()=>{arcadeSyncing=false})
},450)
