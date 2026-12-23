let offlineDevice=false
async function offlineSetting(){
 const previous=await deviceKey('get')
 if(!profile||!previous||previous.id!==profile.id||previous.token!==profile.token)return toast('Sign in on this device to enable offline access.')
 dialog('Offline planner',blank('On a trusted device, keep a local copy of your personal records, including health entries, while your sign-in is valid. Sign out to clear it. Calls, friends and server features need a connection. Changes to the same entry on two devices may overwrite each other.')+check('use','Keep an offline copy on this device',offlineDevice),v=>{
 const store=async()=>{
 if(v.use){
  if(!navigator.serviceWorker||!window.caches)throw Error('Offline storage is unavailable in this browser.')
  await navigator.serviceWorker.register('/sw.js')
  const shell=await fetch('/offline-shell',{cache:'no-store'})
  if(!shell.ok||shell.headers.get('X-Daybloom-Shell')!=='1')throw Error('Offline page unavailable. Try again online.')
  const cache=await caches.open('bloom-shell-v1');await cache.put('/offline-shell',shell)
 }
 await deviceKey('snapshot',v.use?data:null)
 offlineDevice=!!v.use
 toast(offlineDevice?'Offline planner ready':'Offline copy removed')
 }
 store().catch(e=>toast(e.message||'Storage unavailable'))
 })
}
async function resumeOffline(){
 if(!offlineDevice||!profile||signedOut)return false
 const saved=await deviceKey('get').catch(()=>null)
 if(saved?.id!==profile.id||saved.token!==profile.token||!saved.snapshot?.prefs||saved.expires<Date.now())return false
 data=saved.snapshot
 for(const x of Object.values(pending)){if(x.del)delete data[x.id];else data[x.id]=x}
 ready=true;render();return true
}
window.addEventListener('online',()=>{if(account&&!signedOut)sync()})
const lifeTemplates=[
 ['Get a job in Germany','Career',['Practice German B2 speaking','Build a portfolio project','Update CV and cover letter','Apply for five roles','Review interview questions','Work out']],
 ['Prepare for an exam','Study',['Review core concepts','Practice recall','Solve past questions','Complete a timed mock exam','Revisit missed questions']],
 ['Build a healthy routine','Health',['Plan meals','Strength session','Walk outdoors','Review sleep habits']],
 ['Start from scratch','Personal',[]]
]
const daySpan=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000)
const lifeTasks=id=>all('task').filter(t=>t.mission===id).sort((a,b)=>a.date.localeCompare(b.date))
const lifeOpen=()=>all('mission').filter(x=>!x.archived).sort((a,b)=>a.deadline.localeCompare(b.deadline))
const lifePct=list=>list.length?Math.round(list.filter(t=>t.done).length*100/list.length):0
function lifeForm(i=3,v={}){
 const [name,cat,steps]=lifeTemplates[i]
 dialog('Plan a mission',field('Mission','name',v.name??(i===3?'':name),'text','required maxlength=90')+
 group(category(v.cat||cat),field(i===1?'Exam date':'Target date','deadline',v.deadline||shift(day(),27),'date','required min="'+day()+'" max="'+shift(day(),364)+'"'))+
 '<label>Milestones · one per line<textarea name="steps" required rows="5" maxlength="1600" placeholder="Build a project&#10;Publish a portfolio">'+esc(v.steps??steps.join('\n'))+'</textarea></label>'+
 select('Schedule','mode',['In sequence','Rotate through milestones'],v.mode||(i===0||i===2?'Rotate through milestones':'In sequence'))+
 group(numField('Sessions per week','count',v.count||5,1,7),numField('Minutes each','min',v.min||25,1,300))+
 field('First session','start',v.start||day(),'date','required min="'+day()+'"')+
 check('notify','Remind me before each milestone',!!v.notify)+blank('Review the dates before adding them to your planner. Milestone reminders arrive at 9 am the day before, when still upcoming.'),values=>{
 const steps=values.steps.split(/\n+/).map(s=>s.trim()).filter(Boolean)
 if(!steps.length||steps.length>16||steps.some(s=>s.length>95)){toast('Use 1–16 milestones of up to 95 characters each.');return false}
 const id=uid(),length=daySpan(values.start,values.deadline)+(i===1?0:1),slots=[]
 if(length<1){toast('Choose a start date before your target.');return false}
 for(let d=0;d<length;d+=7){
  const n=Math.min(7,length-d),count=Math.min(n,+values.count)
  for(let j=0;j<count;j++)slots.push(shift(values.start,d+Math.floor(n*j/count)))
 }
 if(slots.length<steps.length){toast('Choose a later deadline or more sessions per week.');return false}
 const m={kind:'mission',id,name:values.name,cat:values.cat,deadline:values.deadline,steps,created:day(),exam:i===1}
 const rows=slots.map((date,j)=>{
  const stage=values.mode==='In sequence'?Math.floor(j*steps.length/slots.length):j%steps.length
  const name=steps[stage]
  return {kind:'task',id:uid(),mission:id,stage,name,cat:i===0&&/German/.test(name)?'German':i===0&&name==='Work out'?'Fitness':m.cat,date,min:+values.min,deadline:m.deadline,time:'',done:false}
 })
 const notices=values.notify?steps.map((s,stage)=>{
  const t=rows.find(t=>t.stage===stage)
  const when=shift(t.date,-1)+'T09:00'
  return {id:uid(),kind:'reminder',mission:id,name:'Start tomorrow · '+s,when,deadline:t.date}
 }).filter(r=>Date.parse(r.when)>Date.now()):[]
 dialog('Review your plan','<h2>'+esc(m.name)+'</h2>'+blank(rows.length+' sessions · '+duration(rows.length*Number(values.min))+' total · '+notices.length+' reminders')+
 btn('lifeRevise','Change plan','soft')+'<div class="lifePreview">'+rows.map(t=>listRow(t.name,fmt(t.date,{weekday:'short',month:'short',day:'numeric'})+' · '+t.min+' min')).join('')+'</div>',()=>{
 change(m,...rows,...notices);goto('Life Missions');toast('Mission added to your planner')
 },'Add mission')
 $('#modal [data-action="lifeRevise"]').onclick=()=>lifeForm(i,values)
 return false
 },'Preview plan')
}
function lifeSummary(){
 const m=lifeOpen().find(m=>lifeTasks(m.id).some(t=>!t.done))
 if(!m)return ''
 const rows=lifeTasks(m.id),next=rows.find(t=>!t.done)
 return '<section class="card lifeMini">'+title(icon('target')+esc(m.name),btn('go:Life Missions',lifePct(rows)+'%','soft'))+progress(lifePct(rows))+listRow(next.name,dateLabel(next.date)+' · '+duration(next.min),ib('task:'+next.id,'pencil','Edit next task'))+'</section>'
}
function lifeCard(m){
 const list=lifeTasks(m.id),days=daySpan(day(),m.deadline),pct=lifePct(list)
 const monday=weekly().week,week=list.filter(t=>t.date>=monday&&t.date<shift(monday,7))
 return '<section class="card lifeCard">'+title(esc(m.name),ib('lifeManage:'+m.id,'ellipsis','Manage mission'))+
 '<div class="row">'+chip(m.cat)+'<small>'+(m.exam?'Exam · ':'')+dateLabel(m.deadline)+' · '+(pct===100?'Complete':days<0?'Overdue':days?days+' days left':'Due today')+'</small></div>'+
 '<div class="lifeStat"><strong>'+pct+'%</strong><span>'+list.filter(x=>x.done).length+' / '+list.length+' tasks</span><b>'+week.filter(t=>t.done).length+' / '+week.length+' this week</b></div>'+progress(pct)+
 m.steps.map((s,i)=>{
 const items=list.filter(t=>t.stage===i),left=items.filter(t=>!t.done)
 return '<details id="stage-'+esc(m.id)+'-'+i+'"><summary>'+esc(s)+'<small>'+ (items.length-left.length)+' / '+items.length+'</small></summary>'+ (items.length?taskRows(items):'')+btn('lifeAdd:'+m.id+'_'+i,'+ Add session','link')+'</details>'
 }).join('')+'</section>'
}
function lifePage(){
 const open=lifeOpen(),old=all('mission').filter(x=>x.archived)
 return '<div class="stack"><section class="card lifeHero"><div>'+icon('target',29)+'<h2>What are you working toward?</h2><p>Choose a starting point. Turn milestones into daily tasks and track your weekly goals.</p></div><div class="lifeOptions">'+lifeTemplates.map(([label],i)=>btn('lifeNew:'+i,icon(['briefcase-business','graduation-cap','heart-pulse','plus'][i],18)+label,i===3?'primary':'outline')).join('')+'</div></section>'+
 open.map(lifeCard).join('')+(old.length?pane('Archived missions',old.map(m=>listRow(m.name,lifePct(lifeTasks(m.id))+'%',btn('lifeManage:'+m.id,'Manage','soft'))).join('')):'')+'</div>'
}
function lifeManage(m){
 dialog('Manage mission',field('Name','name',m.name,'text','required maxlength=90')+field('Target date','deadline',m.deadline,'date')+
 '<label>Milestones · keep the same order<textarea name="steps" required rows="6" maxlength="1600">'+esc(m.steps.join('\n'))+'</textarea></label>'+
 blank('Rename milestones or add new ones at the bottom. Existing task names and dates stay the same.')+check('archived','Archive mission and keep its tasks',m.archived)+btn('lifeRemove:'+m.id,'Remove mission','outline danger'),v=>{
 const steps=v.steps.split('\n').map(s=>s.trim())
 if(steps.length<m.steps.length||steps.length>16||steps.some(s=>!s||s.length>95)){toast('Keep existing rows and use up to 16 milestones.');return false}
 change({...m,name:v.name,deadline:v.deadline,steps,archived:!!v.archived},...lifeTasks(m.id).filter(t=>!t.done).map(t=>({...t,deadline:v.deadline})))
 })
}
function missionChoice(t){
 const list=lifeOpen()
 if(t.mission&&data[t.mission]&&!list.includes(data[t.mission]))list.push(data[t.mission])
 if(!list.length)return ''
 return '<label>Mission milestone<select name="missionChoice"><option value="">None</option>'+list.map(m=>m.steps.map((s,i)=>'<option value="'+esc(m.id)+'_'+i+'" '+(t.mission===m.id&&t.stage===i?'selected':'')+'>'+esc(m.name+' · '+s)+'</option>').join('')).join('')+'</select></label>'
}
function applyMission(row){
 if(row.missionChoice!==undefined){
 const [id,index]=row.missionChoice.split('_')
 delete row.missionChoice;delete row.mission;delete row.stage
 if(data[id]?.kind==='mission'){row.mission=id;row.stage=Number(index)}
 }
}
function lifeMenu(){
 const groups={'Productivity':['My day','Life Missions','Planner','Focus','Habits','Phone break','Reminders'],'Learning':['Study Center','Notes & quiz','German','Career'],'Social':['Study rooms','Friends'],'Health':['Fitness','Training','Health log'],'Review':['Progress','Insights','Garden']}
 return Object.entries(groups).map(([k,items])=>'<small>'+k+'</small>'+items.map(l=>btn('go:'+l,icon(nav[l],19)+l+(l==='Friends'?'<span id="friendBadge">'+friendBadge()+'</span>':'')+(l==='Focus'?'<small class="live"></small>':''),page===l?'active':'')).join('')).join('')
}
function lifeSearch(){
 indexGym()
 dialog('Search Daybloom','<input type="search" id="lifeSearch" placeholder="Tasks, notes, exercises, friends…" autofocus aria-label="Search Daybloom"><div id="lifeResults"></div>')
 const el=$('#lifeSearch')
 el.oninput=()=>{
 const q=el.value.toLowerCase().trim(),results=[]
 function add(label,sub,action,extra=''){
 if((label+' '+extra).toLowerCase().includes(q))results.push(listRow(label,sub,ib(action,'arrow-up-right','Open '+label)))
 }
 for(let name of Object.keys(nav))add(name,'Section','go:'+name)
 if(q){
 for(let t of all('task'))add(t.name,dateLabel(t.date),'task:'+t.id)
 for(let n of all('note'))add(n.name,n.cat,'note:'+n.id,n.body)
 for(let m of all('mission'))add(m.name,'Mission','lifeManage:'+m.id)
 for(let f of activeFriends())add(friendLabel(f.label),'Friend','go:Friends')
 for(let x of gymIndex)add(x.name,x.muscle,'lifeMove:'+x.id,x.gear)
 }
 $('#lifeResults').innerHTML=results.slice(0,40).join('')||blank('No matches')
 }
 el.oninput();el.focus()
}
function lifeWeekly(){
 const last=lastDays(7),prior=lastDays(7,shift(day(),-7))
 const tally=ds=>sum(ds,studied),delta=tally(last)-tally(prior)
 const count=all('distraction').filter(x=>last.includes(x.date)).length
 const scroll=sum(last,d=>Number(find('scroll'+d).min)||0)
 const done=all('task').filter(t=>t.done&&last.includes(t.finished)).length
 const target=all('task').filter(t=>t.date<day()&&!t.done).length
 return pane('Your week',metrics([['Study time',duration(tally(last))],['Tasks done',done],['Interruptions',count]])+blank('Study time is '+(delta?duration(Math.abs(delta))+(delta>0?' higher':' lower'):'unchanged')+' compared with the previous seven days. '+(scroll?'You logged '+duration(scroll)+' of scrolling. ':'')+(target?target+' overdue tasks. Open Planner to reschedule them.':count?'Try a phone-free focus session.':'No overdue tasks.'))+
 strip(btn('go:Planner','Planner','soft'),btn('go:Phone break','Phone break','soft')))
}
const widgetNames=['Focus timer','Reminders','Study review','Next mission']
function widgetOrder(){
 return [...new Set([prefs().first,...prefs().order||[],...widgetNames])].filter(n=>widgetNames.includes(n))
}
function arrangeWidgets(){
 let items=widgetOrder(),start
 dialog('Arrange widgets',blank('Drag to reorder or use the arrows. Hidden widgets stay hidden.')+'<div id="lifeOrder"></div>',()=>change({...prefs(),first:items[0],order:items}))
 const repaint=()=>{
 $('#lifeOrder').innerHTML=items.map((k,i)=>'<div draggable="true" class="row plusRow">'+icon('layout-grid')+'<b>'+k+'</b>'+ib('widgetLeft','chevron-left','Move earlier')+ib('widgetRight','chevron-right','Move later')+'</div>').join('')
 const move=(a,b)=>{if(b<0||b>=items.length||a==null)return;items.splice(b,0,items.splice(a,1)[0]);repaint()}
 $$('#lifeOrder>div').forEach((el,i)=>{
 el.ondragstart=ev=>{start=i;ev.dataTransfer.setData('text/plain',items[i])}
 el.ondragover=ev=>ev.preventDefault()
 el.ondrop=ev=>{ev.preventDefault();move(start,i);start=null}
 el.querySelectorAll('button').forEach((b,j)=>b.onclick=()=>move(i,i+(j?1:-1)))
 })
 }
 repaint()
}
function healthLog(){
 const list=all('well').sort(gymOrder),week=list.filter(x=>lastDays(7).includes(x.date))
 return '<div class="stack">'+pane('Daily check-in',metrics([['Days logged',week.length+' / 7'],['Average sleep',week.length?(sum(week,x=>x.sleep)/week.length).toFixed(1)+' h':'—'],['Water this week',(sum(week,x=>x.water)/1000).toFixed(1)+' L']])+blank('Keep a personal record of your sleep, hydration and meals.'),btn('lifeHealth','Log today','primary'))+
 pane('Your history',list.map(x=>'<div class="healthRow">'+(x.photo?'<img loading="lazy" alt="Progress photo" src="'+esc(x.photo)+'">':'')+listRow(dateLabel(x.date),x.sleep+' h sleep · '+x.water+' ml water · '+x.name,ib('lifeHealth:'+x.id,'pencil','Edit check-in'))+'</div>').join('')||blank('Your check-ins will appear here.'))+'</div>'
}
function logHealth(x){
 dialog('Health check-in',field('Date','date',x.date||day(),'date','required max="'+day()+'" '+(x.id?'readonly':''))+
 group(field('Sleep (hours)','sleep',x.sleep,'number','required min=0 max=24 step=.1'),field('Water (ml)','water',x.water,'number','required min=0 max=30000'))+
 field('Meals and nutrition','name',x.name,'text','maxlength=350')+'<label>Optional private progress photo<input id="wellPhoto" type="file" accept="image/jpeg,image/png,image/webp"></label>'+blank('Saved to your personal account, including backups. Never added to your friend profile.')+(x.photo?check('removePhoto','Remove photo',false):''),v=>{
 const id='well'+v.date,el=$('#wellPhoto')
 if(data[id]&&x.id!==id){logHealth(data[id]);return false}
 const save=photo=>{if($('#wellPhoto')!==el||!modal.open)return;const row={id,kind:'well',name:v.name,date:v.date,sleep:+v.sleep,water:+v.water,photo};if(JSON.stringify(row).length>58000)return toast('Try a smaller photo');modal.close();change(row)}
 if(el.files[0])resizePhoto(el.files[0],true).then(save).catch(()=>toast('Cannot read this photo'))
 else save(v.removePhoto?'':x.photo)
 return false
 },'Save',x.id)
}
function muscleExplorer(){
 const zones=[['Shoulders',44,52,32,12],['Chest',45,70,23,11],['Biceps',13,82,8,17],['Abdominals',45,99,16,16],['Quadriceps',29,146,11,26],['Calves',29,198,8,20],['Traps',147,52,20,10],['Lats',147,78,22,14],['Triceps',180,82,8,16],['Lower back',147,100,15,12],['Glutes',147,125,21,11],['Hamstrings',162,151,11,21]]
 const body='<circle cx="45" cy="21" r="16"/><path d="M37 34L22 43Q7 46 7 70L1 119L12 122L23 80L28 107L18 134L20 219H36L45 144L54 219H70L72 134L62 107L67 80L78 122L89 119L83 70Q83 46 68 43L53 34Z"/>'
 dialog('Explore muscles','<div class="bodyMap"><svg viewBox="0 0 192 226"><g fill="var(--line)">'+body+'<g transform="translate(102)">'+body+'</g></g>'+zones.map(([m,x,y,rx,ry])=>'<ellipse data-action="lifeMuscle:'+m+'" cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'"><title>'+m+'</title></ellipse>').join('')+'</svg><div>'+muscles.map(m=>btn('lifeMuscle:'+m,m,'soft')).join('')+'</div></div>')
}
const practiceLines=[
 ['Was machst du beruflich?','Ich suche eine Stelle als Entwickler.','I am looking for a developer position.'],
 ['Warum möchten Sie hier arbeiten?','Ich möchte meine Kenntnisse erweitern.','I would like to expand my skills.'],
 ['Was sind Ihre Stärken?','Ich lerne schnell und arbeite gerne im Team.','I learn quickly and enjoy teamwork.'],
 ['Wann können Sie anfangen?','Ich kann nächsten Monat anfangen.','I can start next month.'],
 ['Haben Sie noch Fragen?','Wie sieht ein typischer Arbeitstag aus?','What does a typical workday look like?']
]
let earWhisper=false,interviewSession=null,localEar=null,localReady=false,earTimeout,devicePractice=false
function releaseEar(){
 clearTimeout(earTimeout)
 localEar?.terminate();localEar=null;localReady=false
}
function endInterview(){
 const s=interviewSession
 if(!s)return
 interviewSession=null
 if(s.tutor)tutorStop(s.tutor)
 s.cancel?.()
 speechTicket++;stopGerman()
 if(!localReady)releaseEar()
 else earTimeout=setTimeout(releaseEar,60000)
}
function speechNotice(s,text){
 if(s.tutor?.call?.phase==='listen'&&text.startsWith('Listening'))s.tutor.label.textContent='Listening · Speak German'
 if(interviewSession===s&&s.info.isConnected&&s.info.textContent!==text)s.info.textContent=text
}
function stopAttempt(s){
 clearTimeout(s.limit);s.limit=null
 const stop=s.cancel;s.cancel=null;s.finish=null
 if(stop)stop()
 s.button.textContent=s.memo?'On-device German':s.tutor?'Dictate':'Practice aloud';s.button.removeAttribute('aria-pressed')
 s.local.disabled=false
}
function offerLocal(s,message){
 if(s.tutor?.call)tcEndCall(s.tutor,'Call paused',true)
 stopAttempt(s)
 speechNotice(s,message)
 s.help.open=true
}
function answerText(s,value){
 if(interviewSession!==s||!s.input.isConnected)return
 stopAttempt(s)
 if(!value?.trim()&&tcCallError(s,'No words detected. Resume when ready.',true))return
 if(!value?.trim())return speechNotice(s,'No words detected. Move closer to the microphone and retry.')
 if(s.memo){s.memo(value.trim());return}
 s.dictated=true
 s.input.value=value.trim()
 speechNotice(s,'Here’s what I heard. You can edit the text below.')
 if(!s.tutor)s.input.form.requestSubmit()
 else if(s.tutor.call||modal.querySelector('[name=tcHands]')?.checked)tutorSend(s.tutor)
 else speechNotice(s,'Check the transcript, then send it for text feedback.')
}
function dialogue(i){
 endInterview()
 const [q,a,en]=practiceLines[i]
 dialog(i>=deOffset?deTurn(i).x[2]+' · '+(deTurn(i).turn+1)+' / 3':i<dbSceneStart?'German interview · '+(i+1)+' / '+dbSceneStart:dbScenes[i-dbSceneStart][0],
 '<div class="interview"><div class="row wrapline"><h2 lang="de">'+q+'</h2>'+btn('lifeHear:'+i,icon('volume-2',17)+'Hear question','soft')+'</div>'+
 '<div class="question"><span lang="de">'+a+'</span><p>'+en+'</p></div>'+
 strip(btn('lifeModel:'+i,icon('volume-2',17)+'Hear answer','soft'),btn('lifeMic:'+i,'Practice aloud','outline'))+
 '<div id="voiceState" role="status" aria-live="polite"></div>'+
 '<details id="practiceOptions"><summary>On-device practice & privacy</summary><p>Standard recognition may send audio to your browser provider. On-device practice keeps audio here. It downloads about 133 MB the first time and may take a moment to process.</p>'+btn('lifeLocal','Use on-device German','soft')+(devicePractice&&(window.SpeechRecognition||window.webkitSpeechRecognition)?btn('lifeBrowser:'+i,'Use browser recognition','link'):'')+'</details>'+
 field('Your answer','spoken','','text','lang="de" autocomplete="off" placeholder="Speak or type in German"')+
 '<div id="heard" role="status"></div><small>Feedback compares words, not accent.</small></div>'+
 (i>=deOffset?'':btn('lifeTalk:'+(i<dbSceneStart?(i+1)%dbSceneStart:dbSceneStart+(i-dbSceneStart+1)%dbScenes.length),'Next question','link')),v=>{
 const words=s=>s.toLowerCase().normalize('NFC').replace(/ß/g,'ss').replace(/[^a-zäöü]+/g,' ').trim().split(/ +/).filter(Boolean)
 const said=words(v.spoken),expected=words(a)
 if(!said.length){$('#heard').textContent='Speak or type an answer first.';return false}
 const missing=expected.filter(word=>{const pos=said.indexOf(word);if(pos===-1)return true;said.splice(pos,1);return false})
 if(i>=deOffset){deFeedback(i,said,missing);return false}
 $('#heard').textContent=missing.length?'Try these words again · '+missing.join(', '):'You included all the key words.'
 return false
 },'Compare words')
 const s=interviewSession={button:modal.querySelector('[data-action^="lifeMic:"]'),input:modal.querySelector('[name=spoken]'),info:$('#voiceState'),help:$('#practiceOptions'),local:modal.querySelector('[data-action="lifeLocal"]')}
 if(i>=deOffset)deSetup(s,i)
 s.input.oninput=()=>{$('#heard').textContent=''}
 if(devicePractice||!window.SpeechRecognition&&!window.webkitSpeechRecognition){
  s.help.open=!localReady;s.device=true
  if(localReady)s.local.textContent='Start on-device practice'
  speechNotice(s,localReady?'On-device German is ready. Tap Practice aloud to start.':'Use on-device German below to enable speech recognition here.')
 }else speechNotice(s,'Practice aloud uses your browser’s speech service. Audio may be sent to its provider.')
 if(!s.memo)dePCSetup(s)
}
function playLine(text){
 const s=interviewSession
 if(s){stopAttempt(s);speechNotice(s,'Preparing German audio…')}
 speakWord(text)
}
function hearGerman(device=false){
 const s=interviewSession
 if(!s||!modal.open)return
 if(s.cancel){
  if(s.finish)s.finish()
  else{stopAttempt(s);speechNotice(s,s.tutor?'Stopped. Tap Dictate to try again.':'Stopped. Tap Practice aloud to try again.')}
  return
 }
 speechTicket++;stopGerman();clearTimeout(earTimeout)
 if(!s.tutor)$('#heard').textContent=''
 if(s.tutor?.call&&device)return tcEndCall(s.tutor,'Call paused',true)
 if(device){s.device=true;devicePractice=true}
 if(s.device){
  if(!s.pc&&!device&&!localReady&&!devicePractice)return offerLocal(s,'Select Use on-device German below to download the speech model.')
  return startLocal(s)
 }
 const Rec=window.SpeechRecognition||window.webkitSpeechRecognition
 let rec
 try{
  rec=new Rec()
  rec.lang='de-DE';rec.interimResults=true;rec.continuous=false
  const current=()=>interviewSession===s&&s.cancel===cancel
  const cancel=()=>{rec.onresult=rec.onend=rec.onstart=rec.onerror=null;try{rec.abort()}catch{}}
  s.cancel=cancel;s.button.textContent='Cancel';s.local.disabled=true
  speechNotice(s,'Waiting for microphone access…')
  rec.onstart=()=>{
   if(!current())return
   speechNotice(s,'Listening… Say your answer in German.')
   s.button.textContent='Stop listening';s.button.setAttribute('aria-pressed','true')
   s.finish=()=>{s.finish=null;rec.stop()}
  }
  rec.onresult=e=>{
   if(!current())return
   const results=Array.from(e.results),text=results.map(r=>r[0].transcript).join(' ')
   if(results.some(r=>r.isFinal===false)){speechNotice(s,'Listening… '+text);return}
   answerText(s,text)
  }
  rec.onerror=e=>{
   if(!current())return
   const errors={'not-allowed':'Microphone access blocked. Allow the microphone for Daybloom in site settings and retry.','audio-capture':'No microphone available. Check the input device and retry.','no-speech':'No speech detected. Tap Practice aloud and speak after Listening appears.'}
   if(['network','service-not-allowed','aborted','language-not-supported'].includes(e.error)&&tcSwitchDevice(s))return
   if(errors[e.error]&&tcCallError(s,errors[e.error],e.error==='no-speech'))return
   if(errors[e.error]){stopAttempt(s);speechNotice(s,errors[e.error])}
   else offerLocal(s,'Browser recognition is unavailable. Try on-device German below or type your answer.')
  }
  rec.onend=()=>{if(current()){if(tcCallError(s,'No speech detected. Resume to continue.',true))return;stopAttempt(s);speechNotice(s,'No final answer received. Try again or choose on-device German.')}}
  s.limit=setTimeout(()=>{if(current()&&!tcCallError(s,'No words heard.',true))offerLocal(s,'Recognition timed out. Retry or use on-device German.')},22000)
  rec.start()
 }catch{if(!tcSwitchDevice(s))offerLocal(s,'Browser recognition could not start. Try on-device German below.')}
}
function startLocal(s){
 clearTimeout(earTimeout)
 const current=()=>interviewSession===s&&s.cancel===cancel
 let stream,input,processor
 const call=s.tutor?.call
 const whisper=!!s.whisper
 if(earWhisper!==whisper){releaseEar();earWhisper=whisper}
 const closeMic=()=>{
  if(stream&&call?.stream===stream&&s.tutor.call===call)stream.getTracks().forEach(track=>track.enabled=false)
  else stream?.getTracks().forEach(track=>track.stop())
  processor?.disconnect();input?.disconnect();if(processor)processor.onaudioprocess=null
 }
 const cancel=()=>{closeMic();clearTimeout(s.limit);if(!localReady||s.processing)releaseEar();s.processing=false}
 s.cancel=cancel;s.local.disabled=true;s.button.textContent='Cancel'
 const failed=msg=>{if(!current()||tcCallError(s,msg,msg.startsWith('No speech')))return;stopAttempt(s);speechNotice(s,msg)}
 const failModel=()=>{if(current()){releaseEar();failed(whisper?'Whisper could not load. Choose Fast or browser speech in microphone settings and retry.':'On-device speech could not load. Check your connection and free memory, or type your answer.');s.help.open=true}}
 try{
  sound()
  if(!localTimer||!navigator.mediaDevices?.getUserMedia)return failed('Microphone capture is unavailable here. Try a regular browser tab.')
  localEar??=whisper?new Worker('/de-local.js',{type:'module'}):new Worker('/thorsten-1.js?practice=1')
  localEar.onerror=failModel
  localEar.onmessage=({data})=>{
   if(!current())return
   if(data.error)return failModel()
   if(data.progress!=null)return speechNotice(s,'Loading on-device German · '+data.progress+'%')
   if(data.ready){
    localReady=true
    if(s.pc&&current()){stopAttempt(s);s.help.open=false;if(call)tcCallListen(s.tutor,120);else startLocal(s);return}
    stopAttempt(s);s.help.open=false
    if(call&&s.tutor.call===call){tcCallListen(s.tutor,120);return}
    s.local.textContent='Start on-device practice'
    speechNotice(s,s.memo?'Ready. Tap On-device German to dictate up to 10 seconds at a time.':s.tutor?'On-device German is ready. Tap Dictate.':'On-device German is ready. Tap Practice aloud to start.')
    return
   }
   s.processing=false;answerText(s,data.text)
  }
  if(!localReady){
   if(call)s.tutor.label.textContent='Loading on-device German…'
   releaseVoice()
   speechNotice(s,'Loading on-device German…')
   s.limit=setTimeout(failModel,180000)
   localEar.postMessage({listen:true});return
  }
  speechNotice(s,'Waiting for microphone access…')
  s.limit=setTimeout(()=>failed('Microphone request timed out. Try again.'),30000)
  const capture=call?.stream?.active?Promise.resolve(call.stream):navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,...s.pc?{channelCount:1,autoGainControl:true,...s.mic?{deviceId:{ideal:s.mic}}:{}}:{}},video:false})
  capture.then(media=>{
   stream=media
   if(!current()){if(call?.stream!==media)closeMic();return}
   if(call){call.stream=media;media.getAudioTracks().forEach(track=>track.enabled=true)}
   clearTimeout(s.limit)
   s.refreshMics?.()
   const sr=localTimer.sampleRate,pcm=new Float32Array(sr*(whisper?24:10))
   let length=0,last=0,first=-1,voiced=0
   s.finish=()=>{
    if(!current()||!s.finish)return
    s.finish=null;clearTimeout(s.limit);closeMic()
    if(!last||length<sr*.25)return failed('No speech detected. Check your microphone and try again.')
    if(whisper){
     if(voiced<sr*.14)return failed('No speech detected. Check the selected microphone.')
     s.processing=true;s.button.textContent='Cancel'
     if(call)s.tutor.label.textContent='Transcribing · Mic off'
     speechNotice(s,'Whisper · Checking your German…')
     s.limit=setTimeout(failModel,60000)
     deResample(pcm,sr,Math.max(0,first-Math.floor(sr*.35)),Math.min(length,last+Math.floor(sr*.5))).then(samples=>{
      if(current())localEar.postMessage({listen:true,samples},[samples.buffer])
     }).catch(failModel)
     return
    }
    const samples=new Float32Array(Math.floor(length*16000/sr))
    for(let i=0;i<samples.length;i++){
     const a=Math.floor(i*sr/16000),b=Math.max(a+1,Math.floor((i+1)*sr/16000))
     for(let j=a;j<b;j++)samples[i]+=pcm[j]/(b-a)
    }
    s.processing=true;s.button.textContent='Cancel'
    if(call)s.tutor.label.textContent='Transcribing · Mic off'
    speechNotice(s,'Checking your German on this device…')
    s.limit=setTimeout(failModel,60000)
    localEar.postMessage({listen:true,samples},[samples.buffer])
   }
   input=localTimer.createMediaStreamSource(stream)
   processor=localTimer.createScriptProcessor(4096,1,1)
   processor.onaudioprocess=e=>{
    if(!current()||!s.finish)return
    const frames=e.inputBuffer.getChannelData(0).subarray(0,pcm.length-length)
    pcm.set(frames,length);length+=frames.length
    if(whisper){
     let power=0
     for(const sample of frames)power+=sample*sample
     if(power>frames.length*.000016){
      if(first<0)first=length-frames.length
      last=length;voiced+=frames.length
     }
    }else if(frames.some(v=>Math.abs(v)>.012))last=length
    if(length>=pcm.length||last&&length-last>sr*1.35)s.finish()
   }
   input.connect(processor);processor.connect(localTimer.destination)
   s.button.textContent='Stop listening';s.button.setAttribute('aria-pressed','true')
   speechNotice(s,s.pc?'Listening · '+(stream.getAudioTracks()[0]?.label||'PC microphone')+(call?' · Pause to send':' · Pause to finish'):call?'Listening on this device. Pause to send your answer.':'Listening locally… Speak in German, then pause or tap Stop listening.')
   s.limit=setTimeout(s.finish,whisper?24500:10500)
  }).catch(e=>failed(e.name==='NotAllowedError'?'Allow microphone access in site settings and try again.':'Unable to record. Check your microphone and retry.'))
 }catch{failModel()}
}
document.addEventListener('visibilitychange',()=>{
 if(!ready||signedOut||!document.hidden||!prefs().countAway||timer().mode!=='Focus'||!timer().end||timer().end<Date.now())return
 change({kind:'distraction',id:uid(),date:day(),name:'Left Daybloom during focus',time:new Date().toTimeString().slice(0,5)})
})
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&ready&&!signedOut&&data.prefs){e.preventDefault();lifeSearch()}})
function calendarPlan(){
 const items=all('task').filter(t=>t.date>=day()&&!t.done)
 if(!items.length)return toast('No upcoming tasks to export.')
 const stamp=d=>d.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
 const clean=s=>s.replace(/[\\,;]/g,c=>'\\'+c).replace(/[\r\n]/g,' ')
 const events=items.flatMap(t=>['BEGIN:VEVENT','UID:'+t.id+'@daybloom','DTSTAMP:'+stamp(new Date()),t.time?'DTSTART:'+stamp(new Date(t.date+'T'+t.time)):'DTSTART;VALUE=DATE:'+t.date.replaceAll('-',''),t.time?'DURATION:PT'+t.min+'M':'DURATION:P1D','SUMMARY:'+clean(t.name),'END:VEVENT'])
 download('Daybloom-plan.ics',['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Daybloom//Planner//EN',...events,'END:VCALENDAR',''].join('\r\n'),'text/calendar')
}
async function lifeAction(a,id){
 const x=find(id)
 switch(a){
 case 'lifeFrame':if(score().total<+id*100)return toast('Earn more XP to unlock this frame.');return change({...prefs(),frame:+id})
 case 'lifeNew':return lifeForm(+id)
 case 'lifeManage':return lifeManage(x)
 case 'lifeRemove':return dialog('Remove this mission?',blank('Completed tasks will stay in your history. Mission reminders will be removed.')+check('clear','Also delete unfinished tasks from this mission',false),v=>{
 const list=[remove(id),...all('reminder').filter(r=>r.mission===id).map(r=>remove(r.id))]
 for(const t of lifeTasks(id)){
 if(!t.done&&v.clear)list.push(remove(t.id),...taskAlert({...t,notify:false}))
 else{let copy={...t};delete copy.mission;delete copy.stage;list.push(copy)}
 }
 change(...list)
 },'Remove mission')
 case 'lifeAdd':{
 const [key,stage]=id.split('_'),m=data[key]
 return taskForm('',{mission:key,stage:+stage,cat:m.cat,name:m.steps[stage],deadline:m.deadline,date:day()})
 }
 case 'lifeSearch':return lifeSearch()
 case 'lifeWidgets':return arrangeWidgets()
 case 'lifeHealth':return logHealth(id?x:find('well'+day()))
 case 'lifeMap':return muscleExplorer()
 case 'lifeMove':gymReset();tab='Workouts';exercise=gymIndex.find(m=>m.id===id)?.name||'';goto('Fitness');return gymSelect(gymIndex.find(m=>m.id===id))
 case 'lifeMuscle':gymReset();gymFilters.muscle=id;tab='Workouts';indexGym();matchGym();return goto('Fitness',true)
 case 'lifeTalk':return +id===0?tcChoose():dialogue(+id)
 case 'lifeHear':return playLine(practiceLines[+id][0])
 case 'lifeModel':return playLine(practiceLines[+id][1])
 case 'lifeMic':return hearGerman()
 case 'lifeLocal':return hearGerman(true)
 case 'lifeBrowser':devicePractice=false;return dialogue(+id)
 case 'lifeOffline':return offlineSetting()
 case 'lifeCalendar':return calendarPlan()
 case 'lifeAway':return dialog('Track interruptions',blank('When enabled, switching tabs or locking the phone during focus logs the time. No websites or app names are recorded.')+check('countAway','Count tab switches',prefs().countAway),v=>change({...prefs(),countAway:!!v.countAway}))
 case 'lifeRestore':{
 const copy=await communityAPI('copy',{day:id})
 const records=Object.values(copy).filter(x=>x.id&&x.kind!=='timer'&&x.id!=='prefs'&&x.kind!=='reminder')
 const missing=records.filter(x=>!data[x.id])
 return dialog('Restore personal records',blank('Recover '+missing.length+' missing entries from '+esc(id)+'. Your current settings, timer and reminders stay unchanged.')+check('replace','Also replace matching entries with the saved versions',false),v=>{
 const rows=v.replace?records:missing.filter(x=>!data[x.id])
 for(const row of rows)if(row.kind==='task'&&row.notify&&!data['alert_'+row.id])row.notify=false
 if(rows.length)change(...rows)
 toast(rows.length+' entries restored')
 },'Restore')
 }
 default:return studioExtra(a,id)
 }
}
function achievements(){
 const {total}=score()
 return pane('Daily & weekly challenges',[
 ['Finish three tasks today',tasks(day()).filter(t=>t.done).length,3],
 ['Study for five hours this week',weekly().minutes,300],
 ['Recall ten cards this week',all('review').filter(r=>r.correct&&r.date>=weekly().week).length,10]
 ].map(([label,n,max])=>listRow(label,n+' / '+max,n>=max?icon('award'):'')+progress(Math.min(100,n*100/max))).join('')+
 '<h2 class="gap">Profile frames</h2>'+strip(...['Classic','Leaf','Sunset','Aurora'].map((l,i)=>btn('lifeFrame:'+i,l+(total<i*100?' · '+i*100+' XP':''),(prefs().frame||0)===i?'soft':'outline'))))
}

function deDesktop(){
 return !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)&&!(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)&&
  (navigator.maxTouchPoints===0||window.matchMedia('(pointer:fine)').matches)
}
function dePCSetup(s){
 if(!deDesktop()||!s.help)return
 const config=document.createElement('div')
 config.className='dePC'
 config.innerHTML='<label>PC speech recognition<select><option value="whisper">Whisper · German</option><option value="fast">Fast · German</option></select></label><label>Microphone<select><option value="">System default</option></select></label><small>Speak in short sentences and pause to finish. Whisper runs on this computer after a download of about 102 MB. Fast mode uses about 133 MB. Device names appear after microphone permission.</small>'
 const [engine,mic]=config.querySelectorAll('select')
 if(window.SpeechRecognition||window.webkitSpeechRecognition)engine.add(new Option('Browser speech service','browser'))
 s.help.querySelector('summary').after(config)
 try{engine.value=localStorage.dePcMode||'whisper';s.mic=localStorage.dePcMic||''}catch{}
 if(!engine.value)engine.value='whisper'
 s.pc=true
 s.refreshMics=async()=>{
  try{
   const devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'&&d.deviceId&&d.deviceId!=='default')
   if(!config.isConnected)return
   mic.replaceChildren(new Option('System default',''),...devices.map((d,i)=>new Option(d.label||'Microphone '+(i+1),d.deviceId)))
   if(devices.some(d=>d.deviceId===s.mic))mic.value=s.mic
   else if(devices.some(d=>d.label))s.mic=''
  }catch{}
 }
 const apply=()=>{
  s.whisper=engine.value==='whisper';s.device=engine.value!=='browser'
  mic.disabled=!s.device
  s.local.hidden=s.device
  const p=s.help.querySelector('p')
  if(p)p.textContent=s.device?'Speech is transcribed locally. Only the transcript is used for the conversation.':'Your browser may send audio to its speech provider.'
 }
 apply()
 engine.onchange=mic.onchange=()=>{
  if(s.cancel)stopAttempt(s)
  if(engine.value!=='browser')s.mic=mic.value
  apply()
  try{localStorage.dePcMode=engine.value;localStorage.dePcMic=s.mic||''}catch{}
  speechNotice(s,'Ready · '+engine.selectedOptions[0].textContent)
 }
 s.refreshMics()
 if(s.device){
  s.help.open=false
  speechNotice(s,s.whisper?'Whisper · German on this PC · First use downloads about 102 MB.':'Fast German · On this PC')
  if(s.tutor)s.tutor.status.textContent=''
 }
}
async function deResample(pcm,rate,start,end){
 const samples=pcm.subarray(start,end)
 if(rate===16000)return samples.slice()
 const ctx=new OfflineAudioContext(1,Math.floor(samples.length*16000/rate),16000)
 const buffer=ctx.createBuffer(1,samples.length,rate)
 buffer.copyToChannel(samples,0)
 const source=ctx.createBufferSource()
 source.buffer=buffer;source.connect(ctx.destination);source.start()
 return (await ctx.startRendering()).getChannelData(0).slice()
}
