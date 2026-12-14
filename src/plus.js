const kits={Violet:['#7052e9','#6646dc','#f0edff'],Ocean:['#1767bc','#19519a','#e6f3ff'],Forest:['#107762','#126354','#e1f6ee'],Rose:['#bc396d','#a2295b','#ffe9f2']}
const sayings=[
'The first five minutes count. Give them to the task you keep putting off.',
'End today with one more thing you know how to do.',
'Small steps still move you forward on a difficult day.',
'One honest attempt teaches you more than a perfect plan.',
'Make a little room for the person you want to become.',
'You can start again at any hour of the day.',
'Every word you remember makes the next conversation easier.',
'Give yourself credit for showing up on the quiet days.',
'Finish one small thing before you open another tab.',
'Rest belongs in a good plan, too.',
'Choose a pace you can come back to tomorrow.',
'Write down what you learned. You might need it sooner than you think.',
'If the whole task feels too big, make the first step smaller.',
'Your attention is yours to spend. Choose the next ten minutes.',
'The best part of practice is getting another try.'
]
const prefs=()=>data.prefs||{},quote=()=>sayings[(Math.floor(Date.parse(day())/86400000)+(prefs().offset||0))%sayings.length]
const smallField=(label,key,v='',max=100)=>field(label,key,v,'text','maxlength='+max)
const tool=(id,i,label)=>btn('more'+id,icon(i,17)+label,'soft')
const strip=(...buttons)=>'<div class="tools">'+buttons.join('')+'</div>'
const pane=(text,contents,action='')=>'<section class="card">'+title(text,action)+contents+'</section>'
const metrics=items=>'<div class="metrics">'+items.map(([a,b])=>'<div><small>'+a+'</small><strong>'+esc(b)+'</strong></div>').join('')+'</div>'
const listRow=(a,b,c='')=>'<div class="plusRow"><div><b>'+esc(a)+'</b><small>'+esc(b)+'</small></div>'+c+'</div>'
const blank=t=>'<p>'+t+'</p>'
function customize(){
 const p=prefs(),root=document.documentElement
 if(!root)return
 const dark=p.mode==='Dark'||(p.mode==='Automatic'&&matchMedia('(prefers-color-scheme: dark)').matches)
 root.classList.toggle('dark',dark);root.dataset.page=page
 colorScene(root,dark,p)
 root.style.setProperty('--wall',p.wall?'url("'+p.wall+'")':'none')
 root.classList.toggle('hasWall',!!p.wall)
}
function appearance(){
 const p=prefs()
 dialog('Make it yours',group(select('Theme','mode',['Light','Dark','Automatic'],p.mode),select('Accent','color',Object.keys(kits),p.color))+
 '<label>Wallpaper<input type="file" id="wall" accept="image/png,image/webp,image/jpeg"></label>'+check('removeWall','Clear wallpaper',false)+
 '<label>Profile picture<input type="file" id="profilePic" accept="image/png,image/webp,image/jpeg"></label>'+check('removePic','Clear profile picture',false)+smallField('Bio','bio',p.bio,120)+
 check('publish','Share my name, bio and photo with accepted friends',p.publish)+check('rank','Share my weekly study minutes with friends',p.rank)+
 '<h2>My day</h2>'+select('First widget','first',['Focus timer','Reminders','Study review'],p.first)+check('hideQuote','Hide daily quote',p.hideQuote)+check('hideHabits','Hide habits',p.hideHabits)+check('hideTimer','Hide timer',p.hideTimer)+check('hideAlerts','Hide reminders',p.hideAlerts)+check('hideReview','Hide study review',p.hideReview),v=>{
 const a=$('#wall'),b=$('#profilePic'),save=modal.querySelector('[type=submit]')
 save.disabled=true
 Promise.all([a.files[0]?resizePhoto(a.files[0],true):v.removeWall?'':p.wall,b.files[0]?resizePhoto(b.files[0],true):v.removePic?'':p.photo]).then(([wall,photo])=>{
 if(!modal.open||a!==$('#wall'))return
 let next={...prefs(),...v,wall,photo}
 for(const k of ['hideQuote','hideHabits','hideTimer','hideAlerts','hideReview','publish','rank'])next[k]=!!v[k]
 if(JSON.stringify(next).length>57000)throw Error('Use a smaller profile photo or wallpaper.')
 modal.close();change(next);publishCard(true)
 }).catch(e=>{save.disabled=false;toast(e.message)})
 return false
 },'Save preferences')
}
function sideWidgets(){
 const p=prefs(),widgets={'Next mission':lifeSummary(),'Focus timer':p.hideTimer?'':focusCard(),Reminders:p.hideAlerts?'':reminderCard(),'Study review':p.hideReview?'':studyPrompt()}
 return widgetOrder().map(k=>widgets[k]||'').join('')
}
function dailyLine(){
 let next=tasks(day()).find(t=>!t.done),p=prefs()
 return '<div class="dailyLine">'+(p.hideQuote?'':'<div>'+icon('sparkles',19)+'<span>'+quote()+'</span>'+ib('moreQuote','refresh-cw','Another quote','',16)+'</div>')+(next?btn('focus:'+next.id,icon('play',16)+'<span>Next · '+esc(next.name)+'</span>','soft'):'')+'</div>'
}
function mobileDock(){
 return '<div class="mobileDock">'+['My day','Planner','Focus','Friends','Menu'].map((l,i)=>btn(i===4?'menu':'go:'+l,icon(nav[l]||'menu')+'<span>'+l+'</span>',page===l?'picked':'')).join('')+'</div>'
}
const periods=['Daily','Weekdays','Weekends','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
function routines(d){
 const n=new Date(d+'T12:00').getDay()
 return all('routine').filter(x=>x.freq==='Daily'||x.freq===periods[n===0?9:n+2]||x.freq===(n===0||n===6?'Weekends':'Weekdays')).map(x=>({...x,kind:'task',date:d,id:'routine_'+x.id+'_'+d,fixed:!!x.time,high:false,done:false})).filter(t=>!data[t.id])
}
function routineForm(id){
 let x=find(id)
 dialog('Routine',field('Activity','name',x.name,'text','required maxlength=90 placeholder="Lunch, commute or gym"')+group(category(x.cat),select('Repeat','freq',periods,x.freq))+group(numField('Minutes','min',x.min||30,1,1440),field('Fixed time (optional)','time',x.time,'time',''))+blank('Plan my day includes matching routines in the preview.'),v=>{
 if(v.time&&minutes(v.time)+Number(v.min)>1440){toast('Choose an earlier time');return false}
 change({...v,id:id||uid(),kind:'routine',min:+v.min})
 },'Save routine',id)
}
function routineList(){
 dialog('Recurring routines',all('routine').map(x=>listRow(x.name,x.freq+' · '+(x.time||'Flexible')+' · '+duration(x.min),ib('moreRoutine:'+x.id,'pencil','Edit routine'))).join('')+strip(tool('Routine','plus','New routine'),btn('plan','Plan my day','primary')))
}
function smartSchedule(items,start,end,gap){
 const fixed=items.filter(x=>x.fixed).sort((a,b)=>a.time.localeCompare(b.time)),rows=[...fixed],warnings=[]
 const taken=fixed.map(t=>[minutes(t.time),minutes(t.time)+t.min])
 if(taken.some(([a,b],i)=>b>1440||i&&a<taken[i-1][1]))throw Error('Fixed activities overlap. Adjust their times first.')
 const flexible=items.filter(x=>!x.fixed).sort((a,b)=>(a.deadline||'9999').localeCompare(b.deadline||'9999')||Number(!!b.high)-Number(!!a.high)||a.date.localeCompare(b.date))
 for(const task of flexible){
  let at=start
  for(const [a,b] of taken)if(at+task.min+gap>a&&at<b+gap)at=b+gap
  if(at+task.min>end){warnings.push(task.name);continue}
  rows.push({...task,date,time:clock(at)});taken.push([at,at+task.min]);taken.sort((a,b)=>a[0]-b[0])
 }
 return {rows:rows.sort((a,b)=>a.time.localeCompare(b.time)),warnings}
}
function betterPlan(){
 const items=[...tasks(date).filter(t=>!t.done),...routines(date)]
 const overdue=all('task').filter(t=>!t.done&&!t.fixed&&t.date<date&&!t.freq)
 if(!items.length&&!overdue.length){taskForm();return}
 const start=date===day()?Math.min(1379,Math.max(480,Math.ceil(minutes(new Date().toTimeString())/5)*5)):540
 dialog('Plan my day',blank('Schedule by deadline and priority around fixed activities. Review before saving.')+group(field('Start at','start',clock(start),'time'),field('Finish by','end',clock(Math.max(1320,start+60)),'time'))+field('Break in minutes','gap',5,'number','required min=0 max=180')+(overdue.length?check('carry','Reschedule '+overdue.length+' unfinished flexible tasks',true):'')+tool('Routines','repeat-2','Manage routines'),v=>{
 try{
 if(minutes(v.start)>=minutes(v.end||'23:59'))throw Error('Finish time must follow the start.')
 const {rows,warnings}=smartSchedule(items.concat(v.carry?overdue:[]),minutes(v.start),minutes(v.end||'23:59'),+v.gap)
 dialog('Your schedule',rows.map(t=>listRow(t.time+' · '+t.name,duration(t.min)+(t.fixed?' · Fixed':'')+(t.deadline?' · Due '+dateLabel(t.deadline):''))).join('')+(warnings.length?'<p class="danger">Outside your available time · '+warnings.map(esc).join(', ')+'. These tasks stay unchanged.</p>':'')+btn('plan','Adjust times','link'),rows.length?()=>{change(...rows,...rows.flatMap(taskAlert));toast('Schedule saved')}:null,'Apply schedule')
 }catch(e){toast(e.message)}
 return false
 },'Preview schedule')
}
const jobSteps=['Saved','Applied','Interview','Offer','Accepted','Closed']
let jobFilter='All'
function career(){
 const jobs=all('job').sort((a,b)=>(a.deadline||'9999').localeCompare(b.deadline||'9999'))
 return '<div class="stack">'+pane('Applications',metrics([['In progress',jobs.filter(x=>['Applied','Interview'].includes(x.stage)).length],['Interviews',jobs.filter(x=>x.stage==='Interview').length],['Offers',jobs.filter(x=>['Offer','Accepted'].includes(x.stage)).length]])+
 '<div class="tools">'+['All',...jobSteps].map(s=>btn('moreStage:'+s,s,s===jobFilter?'soft':'link')).join('')+'</div>'+
 (jobs.filter(x=>jobFilter==='All'||x.stage===jobFilter).map(x=>listRow(x.name+' · '+x.company,[x.stage,x.salary,x.deadline?'Due '+dateLabel(x.deadline):'',x.follow?'Follow up '+x.follow.replace('T',' '):''].filter(Boolean).join(' · '),btn('moreJob:'+x.id,'Update','outline'))).join('')||empty('briefcase-business','No applications here yet',tool('Job','plus','Track a job'))),tool('Job','plus','Add job'))+
 '<div class="notelist">'+['Skill','Document'].map((s,i)=>pane(i?'CV & portfolio':'Skills roadmap',all(s).map(x=>listRow(x.name,i?x.url:x.level+'% · '+x.note,(i?urlLink(x.url):'')+ib('more'+s+':'+x.id,'pencil','Edit'))+(i?'':progress(+x.level))).join('')||blank(i?'Save links to your CV, portfolio and work samples.':'Track what you want to learn next.'),tool(s,'plus','Add'))).join('')+'</div>'+pane('Interview practice',blank('Prepare an example of a challenge you faced. Explain your task, what you did and the result.')+tool('Prep','notebook-pen','Create practice cards'))+'</div>'
}
const urlLink=u=>/^https:\/\//i.test(u||'')?'<a target="_blank" rel="noopener noreferrer" href="'+esc(u)+'">Open</a>':''
function jobForm(id){
 let x=find(id)
 dialog('Job application',field('Role','name',x.name,'text','required maxlength=90')+field('Company','company',x.company,'text','required maxlength=90')+group(select('Stage','stage',jobSteps,x.stage),smallField('Salary','salary',x.salary))+smallField('Posting URL','url',x.url,500)+urlLink(x.url)+field('Deadline','deadline',x.deadline,'date','')+field('Follow-up reminder','follow',x.follow,'datetime-local','')+'<label>Interview notes<textarea name="note" maxlength="4000">'+esc(x.note)+'</textarea></label>',v=>{
 const key=id||uid(),rid='job_'+key;jobFilter='All'
 change({...v,kind:'job',id:key},...(v.follow&&v.follow!==x.follow?[{kind:'reminder',id:rid,name:'Follow up · '+v.company+' · '+v.name,when:v.follow}]:!v.follow?[remove(rid)]:[]))
 },'Save application',id)
}

const germanWords=()=>all('note').filter(n=>n.cat==='German').flatMap(cards).filter(c=>!c.q.includes('_____'))
function german(){
 let words=germanWords(),known=words.filter(c=>c.level>=3).length
 return '<div class="stack">'+pane('German practice',metrics([['Vocabulary',words.length],['Memorized',known],['Due today',words.filter(c=>c.due<=Date.now()).length]])+strip(tool('Article','languages','Der, die, das'),tool('Listening','headphones','Listening'),tool('Word','plus','Add word'),tool('VoiceSettings','volume-2','German voice'))+'<small id="voiceProgress" role="status">'+(preferredGerman(germanVoices())===thorsten?'Thorsten · First playback downloads about 93 MB.':'')+'</small>')+
 pane('My dictionary',blank('German notes with one word = translation per line appear here. Include the article to practice gender.')+'<input id="wordSearch" type="search" aria-label="Search dictionary" placeholder="Search either language">'+
 '<div id="dictionary">'+words.map((w,i)=>listRow(w.q,w.a+(w.level>=3?' · Memorized':''),ib('moreSpeak:'+i,'volume-2','Hear '+w.q)+ib('note:'+w.note,'pencil','Edit note'))).join('')+'</div>',btn('go:Notes & quiz','All notes','soft'))+'</div>'
}
let audioWord='',training=[]
let voiceChoices=[],speechTicket=0
function germanVoices(){
 return (window.speechSynthesis?.getVoices()||[]).filter(v=>/^de(?:[-_]|$)/i.test(v.lang)).sort((a,b)=>voiceRank(b)-voiceRank(a))
}
const voiceRank=v=>Number(/^de[-_]DE$/i.test(v.lang))*2+Number(!!v.localService)
const voiceKey=v=>v.voiceURI||v.name+' '+v.lang
function voiceSettings(){return chooseGerman()}
window.speechSynthesis?.getVoices()
function practice(listen){
 if(!training.length){modal.close();toast('Practice complete');return}
 let c=training[0];audioWord=c.q
 const article=c.q.split(' ')[0].toLowerCase(),answer=listen?c.q:article
 dialog(listen?'Listen and type':'Choose the article',blank(training.length+' left')+(listen?tool('Repeat','volume-2','Play again')+field('German word including its article','answer','','text','required autofocus autocomplete=off'):'<h2>'+esc(c.q.slice(4))+'</h2>'+select('Article','answer',['der','die','das']))+'<div id="wordHint"></div>',v=>{
 const ok=v.answer.toLowerCase()===answer.toLowerCase()
 let note=find(c.note),level=ok?Math.min(8,c.level+1):0
 if(note.id)change({...note,memory:{...note.memory,[c.key]:{level,due:Date.now()+(ok?2**(level-1)*86400000:0)}}},{kind:'review',id:uid(),date:day(),correct:ok})
 training.shift();if(!ok)training.push({...c,level:0})
 dialog(ok?'Correct · +5 XP':'Try again shortly','<h2>'+esc(c.q)+'</h2>'+blank(esc(c.a))+tool('Repeat','volume-2','Hear it'),()=>{practice(listen);return false},training.length?'Next word':'Finish')
 return false
 },'Check answer')
 if(listen)speakWord(c.q)
}
function reviewPdf(name,text,truncated){
 // Split at natural boundaries so each note fits both the text and quiz limits.
 function split(body){
  if(body.length<=7000&&cards({body,id:'pdf',name}).length<=150)return [body]
  const middle=Math.floor(body.length/2)
  let at=body.lastIndexOf('\n',middle)
  if(at<middle/2)at=body.lastIndexOf(' ',middle)
  if(at<middle/2)at=middle
  if(/[\uDC00-\uDFFF]/.test(body[at]))at++
  return [...split(body.slice(0,at).trim()),...split(body.slice(at).trim())].filter(Boolean)
 }
 const parts=split(text)
 if(parts.length===1){
  noteForm();modal.querySelector('[name=name]').value=name;modal.querySelector('[name=cat]').value='Study';modal.querySelector('textarea').value=text
  return
 }
 dialog('Review imported notes',field('Title','name',name,'text','required maxlength=90')+category('Study')+
 blank('Split into '+parts.length+' editable notes to fit the quiz limit. '+(truncated?'Only the first 100,000 characters were imported.':''))+
 parts.map((part,i)=>'<label>Part '+(i+1)+'<textarea name="part'+i+'" rows="5" maxlength="7000">'+esc(part)+'</textarea></label>').join(''),v=>{
 const entries=parts.map((_,i)=>v['part'+i]).filter(Boolean).map((body,i)=>({kind:'note',id:uid(),body,cat:v.cat,name:i?v.name.slice(0,78)+' · Part '+(i+1):v.name}))
 if(!entries.length){toast('Keep at least one note.');return false}
 const invalid=entries.find(n=>cards(n).length>150)
 if(invalid){toast('Shorten '+invalid.name+' to 150 cards or fewer.');return false}
 change(...entries);toast(entries.length+' notes saved')
 },'Save notes')
}
async function pdfNote(){
 dialog('Import a PDF','<label>Text PDF up to 12 MB<input id="pdfFile" type="file" accept=".pdf,application/pdf"></label><p>Extract text locally, then edit it before saving. Scanned pages need OCR first.</p><div id="pdfState"></div>',()=>{
 const el=$('#pdfFile'),f=el.files[0],state=$('#pdfState')
 if(!f||f.size>12000000){toast('Choose a PDF up to 12 MB');return false}
 const submit=el.form.querySelector('[type=submit]')
 if(submit.disabled)return false
 submit.disabled=el.disabled=true
 state.setAttribute('role','status')
 state.textContent='Reading…'
 ;(async()=>{
 const text=await readStudyPdf(f,el,state)
 if(!modal.open||el!==$('#pdfFile'))return
 reviewPdf(f.name.replace(/\.pdf$/i,'').slice(0,90)||'PDF notes',text.slice(0,100000).trim(),text.length>100000)
 })().catch(e=>{
 state.textContent=e.name==='PasswordException'?'This PDF is locked. Choose an unlocked copy.':e.name==='InvalidPDFException'?'This file could not be read as a PDF. Choose another copy.':e.message||'Try another PDF.'
 }).finally(()=>{submit.disabled=el.disabled=false})
 return false
 },'Extract text')
}
async function readStudyPdf(f,el,state){
 let pdf=await import('/pdf.min.mjs?v=2')
 pdf.GlobalWorkerOptions.workerSrc='/pdf.worker.min.mjs?v=2'
 const loading=pdf.getDocument({data:await f.arrayBuffer(),isEvalSupported:false})
 let text=''
 try{
 const doc=await loading.promise
 for(let i=1;i<=doc.numPages&&text.length<=100000;i++){
 if(!modal.open||el!==$('#pdfFile'))return
 state.textContent='Reading page '+i+' of '+doc.numPages+'…'
 const page=await doc.getPage(i),parts=await page.getTextContent()
 text+=parts.items.map(x=>typeof x.str==='string'?x.str+(x.hasEOL?'\n':' '):'').join('').replace(/[ \t]+/g,' ').replace(/ *\n/g,'\n')+'\n'
 }}finally{
 // PDF.js owns the worker on the loading task, not the document proxy.
 try{await loading.destroy()}catch{console.warn('PDF worker cleanup failed')}
 }
 if(!text.trim())throw Error('No selectable text found. Run OCR on scanned pages, then try again.')
 return text
}
const lastDays=(n,end=day())=>Array.from({length:n},(_,i)=>shift(end,i+1-n))
function analysisPage(){
 const month=day().slice(0,7),w=lastDays(7),prev=lastDays(7,shift(day(),-7)),days=lastDays(84)
 const focus=all('focus'),productive=d=>studied(d)+25*focus.filter(x=>x.date===d).length-automatic(d)
 const total=ds=>sum(ds,productive)
 const current=days.filter(d=>d.startsWith(month)),ref=all('reflection').filter(x=>x.rating&&current.includes(x.date))
 const hours=Array.from({length:24},(_,h)=>({h,n:focus.filter(x=>current.includes(x.date)&&new Date(x.at-1500000).getHours()===h).length})).sort((a,b)=>b.n-a.n)
 const peak=hours[0].n?pad(hours[0].h)+':00':'—',scroll=d=>find('scroll'+d).min
 let prevMonth=shift(month+'-01',-1)
 const prior=days.filter(d=>d.slice(0,7)===prevMonth.slice(0,7)).slice(0,current.length)
 const byRating=Array.from({length:5},(_,i)=>{let subset=ref.filter(r=>r.rating===i+1);return subset.length?listRow((i+1)+'/5 · '+subset.length+' days',duration(Math.round(sum(subset,x=>productive(x.date))/subset.length))+' average productive time'):''}).join('')
 return '<div class="stack">'+lifeWeekly()+pane('Monthly report · '+fmt(day(),{month:'long'}),metrics([['Productive time',duration(total(current))],['Last month to date',duration(total(prior))],['Top focus hour',peak]])+
 blank('Productive time includes completed focus sessions and extra study minutes. Peak hour uses session start times.')+
 metrics([['Last 7 days',duration(total(w))],['Prior 7 days',duration(total(prev))],['Logged scrolling',duration(sum(w,d=>scroll(d)||0))]])+
 '<div class="heat">'+days.map(d=>btn('moreDay:'+d,'','heat'+Math.min(4,Math.ceil(productive(d)/30)),dateLabel(d)+' · '+duration(productive(d)))).join('')+'</div><small>12 weeks through today · Darker squares mean more time. Select a day to inspect it.</small>',tool('Report','download','CSV'))+
 '<div class="notelist">'+pane('Time by subject',Object.keys(cats).map(c=>{let n=focus.filter(x=>x.cat===c&&current.includes(x.date)).length;return n?listRow(c,duration(n*25)):''}).join('')+listRow('Extra study',duration(sum(current,d=>studied(d)-automatic(d)))))+pane('Satisfaction & productivity',byRating||blank('Rate your day to compare it with your productive time.'))+'</div></div>'
}
let restUntil=0
function restClock(){
 let el=$('#restClock')
 if(!el)return
 let n=Math.max(0,Math.ceil((restUntil-Date.now())/1000))
 el.textContent=n?'Rest · '+clock(n):'Rest timer'
 if(restUntil&&!n){restUntil=0;notify('Rest complete')}
}
setInterval(()=>{if(restUntil)restClock()},500)
function trainingHub(){
 indexGym()
 const plans=all('program'),logs=all('set').sort(gymOrder),active=find(prefs().program)
 let last=new Map()
 for(const l of logs){let m=gymIndex.find(x=>x.name===l.name)?.muscle;if(m&&!last.has(m))last.set(m,l.date)}
 const recent=all('measure').sort(gymOrder)
 return '<div class="stack">'+pane('Workout programs',blank('Save a repeatable exercise list or start with a sample split.')+
 strip(tool('Split','dumbbell','Add Push / Pull / Legs'),tool('Program','plus','Build program'))+plans.map(p=>listRow(p.name,p.moves.length+' exercises',ib('moreProgram:'+p.id,'pencil','Edit')+btn('moreTrain:'+p.id,'Start','soft'))).join(''))+
 (active.moves?pane(esc(active.name),active.moves.map(n=>{let m=gymIndex.find(x=>x.name===n);return listRow(n,logs.some(x=>x.name===n&&x.date===day())?'Logged today':'',m?btn('gymAdd:'+m.id,'Log','soft'):'')}).join(''),tool('Train','check','Finish')):'')+
 '<div class="notelist">'+pane('Training calendar','<div class="heat month">'+lastDays(28).map(d=>btn('moreDay:'+d,Number(d.slice(-2)),logs.some(l=>l.date===d)?'heat4':'heat0',dateLabel(d))).join('')+'</div>'+blank('Last 28 days · Highlighted days have logged sets.')+[...last].map(([m,d])=>listRow(m,'Last trained '+dateLabel(d))).join(''))+
 pane('Body measurements',recent.map(x=>listRow(dateLabel(x.date),x.name,btn('moreMeasure:'+x.id,x.photo?'View photo':'Edit','soft'))).join('')+blank('Photos are private to your account.'),tool('Measure','plus','Log'))+'</div></div>'
}
function programForm(id){
 let p=find(id)
 dialog('Workout program',field('Program name','name',p.name,'text','required maxlength=60')+'<label>Find an exercise<input id="movePick" list="choices" placeholder="Start typing"><datalist id="choices">'+gymIndex.map(x=>'<option value="'+esc(x.name)+'"></option>').join('')+'</datalist></label>'+tool('Append','plus','Add to list')+'<label>One exercise per line<textarea name="moves" required maxlength=3000>'+esc(p.moves?.join('\n'))+'</textarea></label>',v=>{
 let moves=v.moves.split('\n').map(n=>n.trim()).filter(Boolean)
 if(moves.some(n=>!gymIndex.some(x=>x.name===n))){toast('Choose names from your exercise library.');return false}
 change({id:id||uid(),kind:'program',name:v.name,moves})
 },'Save program',id)
}

const coins=()=>Math.floor(score().total/5)-sum(all('spent'),x=>x.cost)
function garden(){
 const {total,level,streak}=score(),flowers=Math.min(12,Math.floor(total/40)+1)
 return '<div class="stack">'+pane('Your garden','<div class="garden">'+scene(prefs().scenery||0)+Array.from({length:flowers},(_,i)=>'<div style="left:'+(5+(i*29)%87)+'%;height:'+(36+(i*19)%72)+'px;filter:hue-rotate('+i*34+'deg)">'+logo+'</div>').join('')+'</div>'+
 metrics([['Level',level],['Day streak',streak],['Coins',coins()]])+blank('Grow a flower every 40 XP up to 12 blooms. Earn one coin per 5 XP. Undoing an activity also reverses its earnings.')+strip(...themes.map((n,i)=>btn('moreScene:'+i,n+(i*100>total?' · '+i*100+' XP':''),i===(prefs().scenery||0)?'soft':'outline')))+strip(tool('Badges','award','Badges'),tool('RestDay','moon','Rest today'))+blank('A rest day protects the daily streak without earning XP.'))+
 achievements()+pane('Personal rewards',all('prize').map(x=>listRow(x.name,x.cost+' coins',ib('morePrize:'+x.id,'pencil','Edit reward')+btn('moreBuy:'+x.id,'Redeem','soft'))).join('')||blank('Choose a reward you will enjoy, such as a movie night.'),tool('Prize','plus','Add reward'))+
 pane('Redeemed',all('spent').reverse().slice(0,20).map(x=>listRow(x.name,dateLabel(x.date)+' · '+x.cost+' coins')).join('')||blank('Redeemed rewards will appear here.'))+'</div>'
}
function additions(){
 const buttons={
 'My day':[btn('go:Life Missions',icon('target',17)+'Missions','soft'),btn('lifeWidgets','Widgets','soft'),tool('Customize','settings','Personalize'),tool('Routines','repeat-2','Routines')],
 Planner:[btn('lifeCalendar','Export calendar','soft'),btn('go:Life Missions','Missions','soft'),tool('Routines','repeat-2','Routines')],
 German:[btn('lifeTalk:0','Practice an interview','soft')],Focus:[btn('lifeAway','Track interruptions','soft'),tool('Zen','expand','Full screen'),btn('go:Phone break','Phone break','soft')],
 'Notes & quiz':[btn('dayCardsImport',icon('upload',16)+'Import Anki','soft'),btn('go:Study Center','Study Center','soft'),tool('PDF','upload','Import PDF'),btn('go:German','German practice','soft')],
 Fitness:[btn('lifeMap','Muscle map','soft'),btn('go:Health log','Health log','soft'),btn('go:Training','Programs & measurements','soft'),btn('moreRest',icon('timer',17)+'<span id="restClock">Rest timer</span>','soft')],
 Training:[btn('go:Fitness','Exercise library','soft'),btn('moreRest',icon('timer',17)+'<span id="restClock">Rest timer</span>','soft')],
 Progress:[btn('go:Insights','Monthly report','soft'),btn('go:Garden','My garden','soft')],
 Habits:[btn('go:Garden','My garden','soft')],
 'Phone break':[tool('Distract','plus','Log distraction'),tool('Challenge','target','Phone-free challenge'),tool('Blocker','shield-check','Website blocker')],
 Friends:[tool('Ranking','trophy','Study challenge'),tool('Customize','user','My profile')],
 'Study rooms':room?[tool('Zen','expand','Full screen'),btn('lifeMix','Sound mixer','soft'),tool('Group','users',room.permanent?'Save shortcut':'Keep group'),tool('Lobby','door-open','Back to lobby'),tool('Board','pencil','Whiteboard')]:[tool('Groups','users','Saved groups'),btn('lifeBrowse','Public rooms','soft')]
 }
 return buttons[page]?strip(...buttons[page]):''
}
function phoneExtra(){
 const target=prefs().challenge||60,count=sum(lastDays(7),phoneMinutes)
 return '<div class="zen gap">'+pane('7-day phone-free challenge',metrics([['Minutes',count],['Goal',target]])+progress(Math.min(100,count/target*100))+blank(count>=target?'Challenge complete!':'Log phone-free breaks to reach your goal.')+all('distraction').reverse().slice(0,8).map(x=>listRow(x.name,dateLabel(x.date)+' · '+x.time,ib('delete:'+x.id,'x','Remove distraction'))).join(''))+'</div>'
}
function quickSettings(){
 return strip(alertLabel(),profile?btn('lifeOffline','Offline planner','soft'):'',tool('Customize','settings','Appearance & profile'),tool('Account','shield-check','Security & backups'),btn('go:Garden','My garden','soft'))
}
function prep(){
 noteForm();modal.querySelector('[name=name]').value='Interview practice';modal.querySelector('[name=cat]').value='Career';modal.querySelector('textarea').value='Tell me about yourself = Current skills, a concrete result and why this role\nDescribe a difficult problem = Situation, task, action and result\nWhy this company = A specific project, what interests you and what you can contribute'
}
async function moreAction(a,id){
 const x=find(id),p=prefs()
 switch(a.slice(4)){
 case 'Customize':return appearance()
 case 'Quote':return change({...p,offset:(p.offset||0)+1})
 case 'Routines':return routineList()
 case 'Routine':return routineForm(id)
 case 'Job':return jobForm(id)
 case 'Stage':jobFilter=id;return render()
 case 'Prep':return prep()
 case 'Skill':case 'Document':{
 const skill=a==='moreSkill'
 return dialog(skill?'Skill milestone':'CV or work sample',field('Name','name',x.name,'text','required maxlength=90')+(skill?field('Progress (%)','level',x.level||0,'number','required min=0 max=100')+smallField('Next step','note',x.note):field('HTTPS link','url',x.url,'url','required maxlength=500 pattern="https://.+"')),v=>change({...v,kind:a.slice(4),id:id||uid()}),'Save',id)
 }
 case 'PDF':return pdfNote()
 case 'Word':return dialog('New vocabulary',field('German word with article','word','','text','required maxlength=100')+field('Translation','meaning','','text','required maxlength=160'),v=>change({name:v.word,id:uid(),kind:'note',cat:'German',body:v.word+' = '+v.meaning}))
 case 'Article':case 'Listening':{
 let listen=a==='moreListening'
 training=germanWords().filter(c=>listen||/^(der|die|das) /i.test(c.q)).sort((a,b)=>a.due-b.due).slice(0,12)
 if(!training.length)return toast('Add German words with their articles first.')
 return practice(listen)
 }
 case 'Repeat':return speakWord(audioWord)
 case 'VoiceSettings':return voiceSettings()
 case 'PreviewVoice':return speakWord('Guten Morgen! Ich lerne Deutsch. Das Mädchen liest ein Buch.',voiceChoices[+modal.querySelector('[name=voice]').value])
 case 'Speak':return speakWord(germanWords()[+id].q)
 case 'Program':return programForm(id)
 case 'Split':{
 let sets=[['Push','Barbell Bench Press - Medium Grip','Standing Military Press','Pushups'],['Pull','Pullups','Bent Over Barbell Row','Barbell Curl'],['Legs','Barbell Squat','Romanian Deadlift','Leg Press']]
 change(...sets.filter(([name])=>!all('program').some(x=>x.name===name)).map(([name,...moves])=>({name,moves,kind:'program',id:uid()})));return toast('Programs ready')
 }
 case 'Append':{
 let m=$('#movePick'),t=modal.querySelector('textarea')
 if(!gymIndex.some(x=>x.name===m.value))return toast('Select an exercise from the list.')
 t.value+=(t.value?'\n':'')+m.value;m.value='';return m.focus()
 }
 case 'Train':return change({...p,program:id||''})
 case 'Rest':return dialog('Rest timer',numField('Seconds', 'seconds',p.rest||90,1,900)+check('auto','Start after saving sets',p.autoRest),v=>{restUntil=Date.now()+1000*v.seconds;change({...p,rest:+v.seconds,autoRest:!!v.auto});restClock()},'Start timer')
 case 'Measure':return dialog('Measurements',field('Date','date',x.date||day(),'date','required max="'+day()+'"')+field('Measurements in cm','name',x.name,'text','required maxlength=200 placeholder="Waist 78, chest 95, arms 32"')+(x.photo?'<img class="measurePhoto" src="'+esc(x.photo)+'">':'')+'<label>Progress photo<input id="measurePic" type="file" accept="image/png,image/jpeg,image/webp"></label>',v=>{
 const input=$('#measurePic')
 ;(async()=>{let photo=input.files[0]?await resizePhoto(input.files[0],true):x.photo;if(modal.open&&input===$('#measurePic')){modal.close();change({...v,kind:'measure',id:id||uid(),photo})}})().catch(e=>toast(e.message));return false
 },'Save',id)
 case 'Day':return dialog(dateLabel(id),metrics([['Study',duration(studied(id))],['Focus',duration(all('focus').filter(x=>x.date===id).length*25)],['Gym sets',sum(all('set').filter(x=>x.date===id),x=>x.sets)]])+all('set').filter(x=>x.date===id).map(x=>listRow(x.name,x.kg+' kg · '+x.sets+' × '+x.reps)).join('')+tasks(id).map(t=>listRow(t.name,t.done?'Done':'Open')).join(''))
 case 'Report':return download('Daybloom-'+day()+'.csv',['Date,Study minutes,Focus minutes,Scrolling minutes,Rating,Sets',...lastDays(84).map(d=>[d,studied(d),all('focus').filter(x=>x.date===d).length*25,find('scroll'+d).min,find('day'+d).rating,sum(all('set').filter(x=>x.date===d),x=>x.sets)].join(','))].join('\n'),'text/csv')
 case 'Scene':if(+id*100>score().total)return toast('Earn '+(+id*100)+' XP to unlock.');return change({...p,scenery:+id})
 case 'Badges':return rewards()
 case 'RestDay':return change(data['rest'+day()]?remove('rest'+day()):{kind:'restDay',date:day(),id:'rest'+day()})
 case 'Prize':return dialog('Personal reward',field('Reward','name',x.name,'text','required maxlength=80')+numField('Coins','cost',x.cost||20),v=>change({kind:'prize',name:v.name,cost:+v.cost,id:id||uid()}),'Save',id)
 case 'Buy':if(coins()<x.cost)return toast('Earn '+(x.cost-coins())+' more coins.');return dialog('Redeem reward?',blank(esc(x.name)+' · '+x.cost+' coins'),()=>change({...x,kind:'spent',date:day(),id:uid()}),'Redeem')
 case 'Distract':return dialog('Log distraction',field('What pulled your attention away?','name','','text','required maxlength=120'),v=>change({...v,id:uid(),kind:'distraction',date:day(),time:new Date().toTimeString().slice(0,5)}))
 case 'Challenge':return dialog('Phone-free challenge',numField('Minutes in seven days','min',p.challenge||60,1,10080),v=>change({...p,challenge:+v.min}))
 case 'Zen':{
 if(document.fullscreenElement)return document.exitFullscreen()
 if(document.body.classList.contains('immerse')){document.body.classList.remove('immerse');return}
 if(document.documentElement.requestFullscreen)try{await document.documentElement.requestFullscreen()}catch{}
 document.body.classList.toggle('immerse',!!document.fullscreenElement||!document.body.classList.contains('immerse'));return
 }
 default:return communityAction(a.slice(4),id)
 }
}
document.addEventListener('fullscreenchange',()=>document.body.classList.toggle('immerse',!!document.fullscreenElement))
document.addEventListener('input',e=>{if(e.target.id==='wordSearch')for(let r of $$('#dictionary .plusRow'))r.style.display=r.textContent.toLowerCase().includes(e.target.value.toLowerCase())?'':'none'})

