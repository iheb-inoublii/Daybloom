function dbRoomDecor(){
 const {total}=score(),style=prefs().roomDecor||0
 if(!style||total<[0,50,250,1000][style])return ''
 return '<div class="dbDecor" aria-hidden="true">'+(['','🪴 📚 🕯️','🌿 🏮 🎋','🔮 🌙 💎'][style]||'')+'</div>'
}
function dbDecorShop(){
 return dialog('Decorate your study space',blank('Choose a decoration for your own view of the shared timer. Unlock designs with XP in Garden.')+
 strip(...['Clear desk','Reading nook','Lantern garden','Crystal observatory'].map((l,i)=>btn('dbDecor:'+i,l+([0,50,250,1000][i]>score().total?' · '+[0,50,250,1000][i]+' XP':''),(prefs().roomDecor||0)===i?'soft':'outline'))))
}
function dbWeather(){
 const w=prefs().weather
 if(!['Snow','Rain','Fireflies'].includes(w))return ''
 return '<div aria-hidden="true" class="shower dbWeather '+w+'">'+Array.from({length:26},(_,i)=>'<i style="left:'+((i*73)%100)+'%;animation-delay:-'+((17*i)%43)/8+'s"></i>').join('')+'</div>'
}
const bloomDays=()=>lastDays(7)
function bloomStats(days){
 const inRange=x=>days.includes(x.finished||x.date)
 const workouts=new Set(all('set').filter(inRange).map(x=>x.date)).size
 return {minutes:sum(days,studied),tasks:all('task').filter(t=>t.done&&inRange(t)).length,habits:all('habitDay').filter(inRange).length,workouts,points:sum(Object.values(data).filter(inRange),xp),cards:all('review').filter(inRange).length}
}
function bloomNext(){
 const now=clock(new Date().getHours()*60+new Date().getMinutes())
 const rank=t=>t.time&&t.time<=now?0:t.high?1:2
 return tasks(day()).filter(t=>!t.done).sort((a,b)=>rank(a)-rank(b)||(a.time||'99').localeCompare(b.time||'99'))[0]
}
function bloomHome(){
 const w=bloomStats(bloomDays()),next=bloomNext(),due=all('reminder').filter(r=>!r.done&&!r.example&&r.when.slice(0,10)<=shift(day(),7)).sort((a,b)=>a.when.localeCompare(b.when))[0]
 const exam=all('subject').filter(s=>s.exam>=day()).sort((a,b)=>a.exam.localeCompare(b.exam))[0]
 const tile=(a,k,l,v,h)=>btn(a,icon(k,22)+'<span><small>'+esc(l)+'</small><b>'+esc(v)+'</b><small>'+esc(h)+'</small></span>','dbTile')
 const goal=Number(prefs().focusTarget)||60,mins=studied(day())
 return '<div class="dbTiles">'+tile(next?'focus:'+next.id:'task','play',next?'Up next':'Plan your day',next?.name||'Add a task',next?(next.time||'Flexible')+' · '+duration(next.min):'Choose one small win')+
 tile('dbTarget','clock','Study today',duration(mins)+' / '+duration(goal),mins>=goal?'Goal reached ✓':'Set daily goal')+
 (due&&(!exam||due.when.slice(0,10)<=exam.exam)?tile('reminder:'+due.id,'bell',due.when.slice(0,10)<day()?'Overdue':'Reminder',due.name,fmt(due.when.slice(0,10))+' · '+due.when.slice(11)):exam?tile('studySubject:'+exam.id,'calendar-days','Next exam',exam.name,daySpan(day(),exam.exam)+' days · '+fmt(exam.exam)):tile('go:Garden','sprout','Garden','Level '+score().level,groveMax()+' coins'))+
 tile('dbRecap','chart-column','Last 7 days',w.points+' XP','Your weekly recap')+'</div>'
}
function bloomRecap(n=0){
 const days=bloomDays().map(d=>shift(d,-7*n)),w=bloomStats(days),last=bloomStats(days.map(d=>shift(d,-7))),diff=w.minutes-last.minutes
 const max=Math.max(...days.map(studied),1)
 dialog('Your weekly recap','<div class="dbStory">'+grovePet(groveCurrent(),groveFriend(groveCurrent()).bond)+'<small>'+fmt(days[0])+' – '+fmt(days[6])+'</small><h2>'+duration(w.minutes)+' of study</h2><p>'+(!diff?'Same as the previous week':duration(Math.abs(diff))+(diff>0?' more':' less')+' than the previous week')+'</p><div class="dbBars">'+days.map(d=>'<div><small>'+studied(d)+'</small><i style="height:'+Math.max(3,studied(d)*86/max)+'px"></i>'+fmt(d,{weekday:'short'})+'</div>').join('')+'</div>Minutes per day</div>'+review3(days)+
 metrics([['Tasks',w.tasks],['Habits',w.habits],['Workout days',w.workouts],['Reviews',w.cards],['XP',w.points],['Active days',days.filter(d=>bloomStats([d]).points>0).length]])+strip(btn('dbRecap:'+(n+1),'Earlier','outline'),n?btn('dbRecap:'+(n-1),'Later','outline'):'',btn('dbTarget','Set a goal','soft')))
}
const dbOutfits=['Classic','Mint scarf','Scholar','Starlight']
function dbPetStyle(i,bond,look=Number(groveFriend(i).look)||0){
 if(!look||bond<[0,4,12,24][look])return ''
 return ['','<path d="M37 92q24 10 46 0l-3 10H60l-9 17-11-3 10-15-13-2Z" fill="#35ceb2" stroke="#14685b" stroke-width="2"/>','<path d="M29 27L60 13 92 27 60 40Z M40 29v11q20 9 40 0V29" fill="#2b2350"/><path d="M88 27v18" stroke="#ffd04f" stroke-width="4"/>','<path d="M37 94Q16 98 9 120L29 115 38 122 44 96 M83 94Q105 98 112 120L92 115 82 122 76 96" fill="#8863ed" stroke="#ffcd62" stroke-width="3"/><ellipse cx="60" cy="12" rx="26" ry="7" stroke="#fff491" stroke-width="4" fill="none"/>'][look]||''
}
function dbPetShop(){
 const i=groveCurrent(),p=groveFriend(i),stage=p.bond>=24?'Guardian':p.bond>=12?'Explorer':p.bond>=4?'Companion':'Little sprout'
 return pane(esc(p.name)+' · '+stage,blank(['Curious and playful','A gentle listener','Energetic and loyal','Clever and adventurous','Calm and thoughtful','A patient friend','A dreamy night owl'][i])+
 strip(...dbOutfits.map((name,j)=>btn('dbWear:'+j,name+(p.bond<[0,4,12,24][j]?' · '+[0,4,12,24][j]+' ♥':''),j===(p.look||0)?'soft':'outline')))+blank('Earn hearts by feeding and playing. Your pet grows at 4, 12 and 24 hearts.'))
}
function dbWelcome(){
 dialog('Welcome to Daybloom 2.0',blank('Start with one thing you want to finish today. Your companion grows as you make time for what matters.')+
 strip(btn('task','Add a task','primary'),btn('plan','Plan my day','soft'),btn('go:Study Center','Create a subject','soft'),btn('lifeOffline','Offline access','soft'),btn('notifications','Alerts','soft'),btn('dbClub','Friends & challenges','soft'),btn('moreCustomize','Choose a theme','soft')))
}
async function bloomAction(a,id,b){
 if(a==='dbSpace')return dbDecorShop()
 if(a==='dbDecor'){
 if(score().total<[0,50,250,1000][id])return toast('Earn more XP to unlock this decoration.')
 modal.close();return change({...prefs(),roomDecor:+id})
 }
 if(a==='dbTarget')return dialog('Daily study goal',numField('Minutes','goal',prefs().focusTarget||60,1,1440),v=>change({...prefs(),focusTarget:+v.goal}))
 if(a==='dbRecap')return bloomRecap(+id||0)
 if(a==='dbWelcome')return dbWelcome()
 if(a==='dbWear'){
  const pet=groveFriend(groveCurrent())
  if(pet.bond<[0,4,12,24][+id])return toast('Keep playing and feeding to unlock this outfit.')
  return change({...pet,look:+id})
 }
 if(a==='dbTools')return dialog('My day',strip(btn('go:Life Missions','Missions','soft'),btn('lifeWidgets','Arrange widgets','soft'),tool('Customize','settings','Personalize'),tool('Routines','repeat-2','Routines'),spotifyButton(),btn('dbSpace','Room decor','soft'),btn('lifeOffline','Offline access','soft'),btn('dbWelcome','Getting started','soft')))
 return bloomMore(a,id,b)
}
const dbTitles=['Seedling','Trailblazer','Scholar','Garden keeper']
function dbShare(p){
 const w=weekly(),i=groveCurrent(),pet=groveFriend(i)
 return {banner:p.publish?Math.max(0,['Lavender','Evergreen','Sunset'].indexOf(p.banner)):0,presence:p.presence||'Online',league:!!p.league,publicWeek:p.league?w.week:'',publicMinutes:p.league?w.minutes:0,
 garden:p.shareGarden?{i,bond:pet.bond,look:pet.look||0,scene:p.scenery||0,total:score().total,build:[0,1,2,3].filter(n=>data['groveBuild'+n]),title:p.clubTitle||dbTitles[0]}:null,
 activity:p.shareActivity?{...bloomStats(lastDays((new Date().getDay()+6)%7+1)),week:w.week}:null}
}
function dbSharing(){
 const p=prefs()
 dialog('Sharing & visibility',select('Show friends my status','presence',['Online','Studying','Busy','Invisible'],p.presence)+blank('Invisible hides online presence. Typing, seen receipts and shared activity can still show that you are active.')+
 select('Profile banner','banner',['Lavender','Evergreen','Sunset'],p.banner)+select('Garden title','clubTitle',dbTitles.filter((_,i)=>score().level>=1+i*3),p.clubTitle)+
 check('shareGarden','Show friends my pet, garden, title and XP',p.shareGarden)+check('shareActivity','Show friends my weekly activity totals',p.shareActivity)+check('league','List my username and weekly study minutes on the public leaderboard',p.league)+blank('The leaderboard resets on Monday. Only signed-in Daybloom members can view it.'),v=>{
 change({...prefs(),presence:v.presence,banner:v.banner,clubTitle:v.clubTitle,shareActivity:!!v.shareActivity,shareGarden:!!v.shareGarden,league:!!v.league})
 publishCard(true)
 },'Save privacy settings')
}
let dbVisitors=[]
async function dbClub(k=0){
 const w=weekly(),me=dbShare({...prefs(),shareActivity:true}).activity
 const [metric,label,target]=[['minutes','Study minutes',300],['habits','Habit check-ins',14],['workouts','Workout days',3],['cards','Card reviews',50]][k]
 const list=file?[]:await communityAPI('directory')
 dbVisitors=list.filter(x=>x.garden)
 const entries=[{label:'You',activity:me},...list.filter(x=>x.activity?.week===w.week)].sort((a,b)=>b.activity[metric]-a.activity[metric])
 dialog('This week together',strip(btn('dbPrivacy','Sharing & status','soft'),btn('dbLeague','Global league','soft'))+blank('Choose a challenge. Friends who share weekly activity appear here. Your own totals are visible to you.')+
 strip(...['Study','Habits','Fitness','Reviews'].map((l,j)=>btn('dbClub:'+j,l,j===k?'primary':'outline')))+
 '<h3>'+label+' · Goal '+target+'</h3>'+entries.map(x=>listRow(x.label,x.activity[metric]+' / '+target)+(progress(Math.min(100,x.activity[metric]*100/target)))).join('')+
 '<h3>Garden visits</h3>'+(dbVisitors.map((x,j)=>listRow(friendLabel(x.label),x.garden.title,btn('dbVisit:'+j,'Visit','soft'))).join('')||blank('Friends can open their gardens in Sharing & status.'))+
 '<h3>Friends this week</h3>'+(entries.filter(x=>x.activity!==me).map(({label,activity:v})=>listRow(friendLabel(label),v.tasks+' tasks · '+v.minutes+' min · '+v.workouts+' workout days · '+v.cards+' reviews')).join('')||blank('Activity is private until shared.')))
}
async function bloomMore(a,id,b){
 if(a==='dbClub')return dbClub(+id||0)
 if(a==='dbPrivacy')return dbSharing()
 if(a==='dbLeague'){
  const rows=await communityAPI('league',{week:weekly().week})
  return dialog('Global study league',blank('Top 50 this week · Bronze under 2 hours, Silver from 2 hours and Gold from 5 hours. Totals include manually logged time.')+btn('dbPrivacy','Manage participation','soft')+(rows.map((r,j)=>listRow((j+1)+' · '+friendLabel(r.label),duration(r.minutes)+' · '+(r.minutes>=300?'Gold':r.minutes>=120?'Silver':'Bronze'))).join('')||blank('No entries yet this week.')))
 }
 if(a==='dbVisit'){
  const {label,garden:g}=dbVisitors[id]
  return dialog(esc(friendLabel(label))+'’s garden','<div class="gpScene">'+groveArt(g.scene,g.total,g.build)+'<div class="gpActor">'+grovePet(g.i,g.bond,g.look)+'</div></div>'+listRow(g.title,g.total+' XP · '+g.bond+' hearts')+btn('dbClub','Back to friends','soft'))
 }
 return bloomLearn(a,id,b)
}
const dbGerman=[
 ['A1','der Bahnhof = train station','das Brot = bread','die Wohnung = apartment','kaufen = to buy','heute = today','der Schlüssel = key'],
 ['A2','die Rechnung = bill','die Haltestelle = stop','umsteigen = to change trains','der Termin = appointment','sich beeilen = to hurry','vereinbaren = to arrange'],
 ['B1','die Erfahrung = experience','die Bewerbung = application','die Ausbildung = vocational training','sich entscheiden = to decide','zuverlässig = reliable','die Voraussetzung = prerequisite'],
 ['B2','die Herausforderung = challenge','nachvollziehbar = understandable','die Verantwortung = responsibility','berücksichtigen = to take into account','die Auswirkung = impact','überzeugen = to convince'],
 ['C1','die Auseinandersetzung = debate','ausschlaggebend = decisive','inwiefern = to what extent','die Tragweite = implications','beeinträchtigen = to impair','die Erkenntnis = insight'],
 ['C2','die Unzulänglichkeit = shortcoming','unabdingbar = indispensable','die Gratwanderung = balancing act','hinfällig = invalid or obsolete','die Spitzfindigkeit = quibble','veranschaulichen = to illustrate']
]
const dbScenes=[
 ['Im Café','Was möchten Sie bestellen?','Ich hätte gern einen Kaffee.','I would like a coffee.'],
 ['Am Bahnhof','Wohin möchten Sie fahren?','Ich möchte nach Berlin fahren.','I would like to travel to Berlin.'],
 ['Bei der Arbeit','Woran arbeiten Sie gerade?','Ich entwickle gerade eine neue App.','I am developing a new app.'],
 ['Im Alltag','Wie verbringen Sie Ihre Freizeit?','Ich lese gern und gehe oft spazieren.','I like reading and often go for walks.']
]
const dbSceneStart=practiceLines.length
practiceLines.push(...dbScenes.map(x=>x.slice(1)))
async function dbLocalAI(prompt){
 const model=window.LanguageModel
 if(!model||await model.availability()!=='available')throw Error('No ready on-device model. Try the local exercise below.')
 const session=await model.create()
 try{return await session.prompt(prompt)}finally{session.destroy()}
}
function dbConversation(){
 dialog('German conversation',blank('Choose a speaking exercise to hear a sample and compare recognized words. You can also type a free conversation if your browser has an on-device AI model ready.')+
 strip(...dbScenes.map(([name],i)=>btn('lifeTalk:'+(dbSceneStart+i),name,'soft')))+
 '<div class="dbChat" id="dbTalkLog"><p>Hallo! Was hast du heute vor?</p></div>'+field('Your reply','reply','','text','required maxlength=400'),()=>{
 const input=modal.querySelector('[name=reply]'),log=$('#dbTalkLog'),send=modal.querySelector('[type=submit]')
 const append=t=>{const el=document.createElement('p');el.textContent=t;log.appendChild(el);log.scrollTop=log.scrollHeight}
 send.disabled=true
 dbLocalAI('You are a German tutor. Briefly correct the last reply and ask one follow-up in simple German. Conversation follows. '+log.innerText.slice(-2400)+'\n'+input.value).then(t=>{append(input.value);input.value='';append(t)}).catch(e=>toast(e.message)).finally(()=>send.disabled=false)
 return false
 },'Reply with on-device AI')
}
function dbSummary(text){
 const parts=text.split(/\n+|(?<=[.!?])\s+/).filter(x=>x.trim().length>4)
 const words=s=>s.toLowerCase().match(/[\p{L}]{4,}/gu)||[],freq=new Map()
 for(const w of words(text))freq.set(w,(freq.get(w)||0)+1)
 return parts.map((s,i)=>({s,i,score:sum([...new Set(words(s))],w=>freq.get(w))/Math.sqrt(s.length)})).sort((a,b)=>b.score-a.score).slice(0,5).sort((a,b)=>a.i-b.i).map(x=>'• '+x.s).join('\n')
}
function dbStudy(){
 const notes=all('note').filter(n=>n.body)
 dialog('Study assistant',blank('Choose a saved note, including text from an imported PDF. Local highlights pull key sentences directly from your notes.')+
 strip(tool('PDF','upload','Import PDF'),btn('dbHeat','Mastery map','soft'))+
 (notes.map(n=>listRow(n.name,n.cat,btn('dbRead:'+n.id,'Study','soft'))).join('')||btn('note','Write a note','primary')))
}
function dbRead(id){
 const n=find(id),deck=cards(n),mistakes=deck.filter(x=>x.miss||data[x.rid]?.lapses)
 dialog(esc(n.name),'<h3>Key sentences</h3><p style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(dbSummary(n.body))+'</p>'+
 strip(btn('dbQuiz:'+id,'Practice '+deck.length+' cards','primary'),btn('dbAI:'+id,'Explain with local AI','soft'))+
 '<p id="dbExplain" role="status" style="white-space:pre-wrap"></p><h3>Review mistakes</h3>'+
 (mistakes.map(x=>listRow(x.q,x.a)).join('')||blank('No recorded mistakes yet.'))+blank('AI explanations require a ready browser model. Check its answers against your source.'))
}
function dbCalendar(){
 const rows=all('task').filter(t=>!t.done&&t.date>=day()).sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')))
 const stamp=(d,m)=>shift(d,Math.floor(m/1440)).replaceAll('-','')+'T'+clock(m%1440).replace(':','')+'00'
 dialog('Google Calendar',blank('Choose an activity to open a calendar draft with its title and time. Save it in Google Calendar. Later changes stay separate.')+
 btn('lifeCalendar','Export calendar file','soft')+(rows.map(t=>{
 const start=t.time?minutes(t.time):0,dates=t.time?stamp(t.date,start)+'/'+stamp(t.date,start+Number(t.min)):t.date.replaceAll('-','')+'/'+shift(t.date,1).replaceAll('-','')
 return listRow(t.name,fmt(t.date)+' '+(t.time||'All day'),'<a class="soft" target="_blank" rel="noopener noreferrer" href="https://calendar.google.com/calendar/render?action=TEMPLATE&amp;text='+encodeURIComponent(t.name)+'&amp;dates='+dates+'">Add</a>')
 }).join('')||blank('Add an upcoming task first.')))
}
async function bloomLearn(a,id,b){
 if(a==='dbCalendar')return dbCalendar()
 if(a==='dbLevels')return dialog('German starter decks',blank('Six suggested words at each level. Add a deck to your notes to practice with spaced repetition.')+dbGerman.map(([l,...w],i)=>listRow(l,w.map(x=>x.split(' = ')[0]).join(' · '),btn('dbDeck:'+i,data['starterDE'+i]?'Open':'Add','soft'))).join(''))
 if(a==='dbDeck'){
 const key='starterDE'+id,[l,...w]=dbGerman[id]
 if(data[key])return noteForm(key)
 modal.close();change({id:key,kind:'note',name:'Deutsch · '+l,cat:'German',body:w.join('\n')});toast(l+' deck added')
 return
 }
 if(a==='dbTalk')return dbConversation()
 if(a==='dbStudy')return dbStudy()
 if(a==='dbRead')return dbRead(id)
 if(a==='dbQuiz'){modal.close();return recallStart(cards(find(id)),'all')}
 if(a==='dbAI'){
 const output=$('#dbExplain');output.textContent='Checking for a local model…';b.disabled=true
 try{output.textContent=await dbLocalAI('Explain the following study material briefly, using one example. Address likely misconceptions for these missed questions: '+cards(find(id)).filter(x=>x.miss).slice(0,4).map(x=>x.q).join(', ')+'\n'+find(id).body.slice(0,4000))}
 catch{output.textContent='No local AI model was available. Use the highlights and practice quiz here.'}finally{b.disabled=false}
 return
 }
 if(a==='dbHeat'){
 const pool=dailyPool(),off=Number(id)||0
 return dialog('Mastery map',blank('Green means level 3 or higher, pink marks a miss, orange means learning. Tap a number to review the card.')+
 '<div class="dbHeat">'+pool.slice(off,off+100).map((x,i)=>btn('dbOne:'+(off+i),String(off+i+1),x.miss?'weak':x.level>=3?'known':'learning',x.q)).join('')+'</div>'+
 strip(off?btn('dbHeat:'+(off-100),'Previous','soft'):'',off+100<pool.length?btn('dbHeat:'+(off+100),'Next','soft'):'',!pool.length?btn('note','Create a note','soft'):''))
 }
 if(a==='dbOne'){modal.close();return recallStart([dailyPool()[id]],'all')}
 return dbMessages(a,id,b)
}
function dbArchived(f){return (prefs().archives||[]).includes(f.thread)}
async function dbRecord(button){
 const fileInput=$('#msgFile')
 if(!fileInput||!window.MediaRecorder||!navigator.mediaDevices?.getUserMedia)return toast('Choose an existing video on this device.')
 if(activeCall||stream)return toast('Finish your call or screen share before recording.')
 button.disabled=true
 let camera
 try{
 camera=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},facingMode:'user'},audio:true})
 const stop=()=>camera.getTracks().forEach(t=>t.stop())
 if(!button.isConnected||!modal.open){stop();return}
 const rec=new MediaRecorder(camera,{videoBitsPerSecond:840000,audioBitsPerSecond:64000}),parts=[]
 const video=document.createElement('video')
 video.controls=false;video.playsInline=true;video.muted=true;video.srcObject=camera
 button.after(video);video.play().catch(()=>{})
 const send=modal.querySelector('[type=submit]')
 send.disabled=fileInput.disabled=true
 const finish=()=>{if(rec.state==='recording')rec.stop();stop()}
 let seconds=30
 const tick=setInterval(()=>{if(!button.isConnected||!--seconds)finish();else button.textContent='Stop recording · '+seconds+'s'},1000)
 rec.ondataavailable=e=>parts.push(e.data)
 rec.onstop=()=>{
 clearInterval(tick);stop()
 if(!modal.open||!button.isConnected)return
 button.hidden=true;send.disabled=fileInput.disabled=false
 const ext=rec.mimeType.includes('mp4')?'mp4':'webm'
 const file=new File(parts,['Video-message',ext].join('.'),{type:rec.mimeType})
 if(!file.size||file.size>10000000){video.remove();return toast('Try recording a shorter video.')}
 const dt=new DataTransfer();dt.items.add(file);fileInput.files=dt.files
 video.srcObject=null;video.controls=true;video.muted=false
 const url=URL.createObjectURL(file)
 video.src=url
 const release=()=>{video.pause();URL.revokeObjectURL(url);video.remove()}
 fileInput.addEventListener('change',release,{once:true});modal.addEventListener('close',release,{once:true})
 }
 button.removeAttribute('data-action');button.textContent='Stop recording · 30s';button.disabled=false;button.onclick=finish
 modal.addEventListener('close',finish,{once:true})
 try{rec.start()}catch(e){clearInterval(tick);send.disabled=fileInput.disabled=false;button.hidden=true;video.remove();throw e}
 }catch(e){camera?.getTracks().forEach(t=>t.stop());button.disabled=false;toast('Recording unavailable. Check camera and microphone access or choose a saved video.')}
}
async function dbMessages(a,id,b){
 if(a==='dbRecord')return dbRecord(b)
 const f=currentFriend()
 if(a==='dbArchive'&&f){
 const archives=(prefs().archives||[]).filter(x=>x!==f.thread)
 if(!dbArchived(f))archives.push(f.thread)
 modal.close();change({...prefs(),archives});return
 }
 if(a==='dbFolder')return dialog('Archived conversations',blank('Archiving hides conversations from your list. New messages still trigger notifications.')+
 inboxContacts().filter(dbArchived).map(x=>listRow(displayChat(x),x.unread+' unread',btn('openChat:'+x.thread,'Open','soft'))).join(''))
 if(a==='dbHistory')return dialog('Edit history',(circle.messages.find(x=>x.seq===+id)?.info?.history||[]).map((text,j)=>listRow('Version '+(j+1),text)).join(''))
 if(a==='dbForward'){
 const m=circle.messages.find(x=>x.seq===+id)
 if(!m?.message)return
 return dialog('Forward text',blank(esc(m.message))+ '<label>Send to<select name="thread">'+inboxContacts().filter(x=>x.thread!==chatThread).map(x=>'<option value="'+esc(x.thread)+'">'+esc(displayChat(x))+'</option>').join('')+'</select></label>',v=>{
 const target=inboxContacts().find(x=>x.thread===v.thread)
 if(!target){toast('Choose another conversation.');return false}
 contactApi('send',{thread:target.thread,group:!!target.group,label:target.label,clientId:uid(),text:m.message},target.thread).then(()=>toast('Forwarded')).catch(e=>toast(e.message))
 },'Send text')
 }
 if(a==='dbGroupCall'&&f?.group){
 if(room||activeCall||phoneRing)return toast('Leave your current room or call first.')
 return dialog('Start a group call',blank('Create a private study room and send a join code to '+esc(f.label)+'. Anyone with the code can join until you lock it. Up to eight people can join. Turn on your mic and camera when ready.')+field('Your name','alias',prefs().name||circle.label,'text','required maxlength=24'),v=>{
 const button=modal.querySelector('[type=submit]')
 if(roomBusy||room||button.disabled)return false
 button.disabled=true;roomBusy=true
 ;(async()=>{
 try{
 const {code}=await requestRoom('create',{alias:v.alias,title:f.label.slice(0,60),access:'Private'})
 const r=await requestRoom('poll',{},code)
 showRoom(r,true);goto('Study rooms');roomBusy=false
 await contactApi('send',{thread:f.thread,group:true,clientId:uid(),text:'Group call · '+code},f.thread)
 await groupAction('roomCall')
 }catch(e){button.disabled=false;toast(e.message)}finally{roomBusy=false}
 })()
 return false
 },'Create & invite group')
 }
 if(a==='dbVideo'){
 const r=await personalFetch(messagePath(page==='Study rooms'?room.code:chatThread,id),{headers:{'X-Daybloom':account}})
 if(!r.ok)throw Error('Video unavailable.')
 const item=(page==='Study rooms'?room.chat:circle.messages).find(m=>m.attachment?.id===id)
 const mime=/\.webm$/i.test(item?.attachment?.name)?'video/webm':/\.mov$/i.test(item?.attachment?.name)?'video/quicktime':'video/mp4'
 const url=URL.createObjectURL(new Blob([await r.arrayBuffer()],{type:mime}))
 dialog('Video message','<video controls playsinline src="'+url+'"></video>'+btn('msgGet:'+id,'Download','soft'))
 modal.addEventListener('close',()=>URL.revokeObjectURL(url),{once:true})
 return
 }
}

