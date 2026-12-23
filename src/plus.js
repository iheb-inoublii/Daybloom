const kits={Violet:['#7052e9','#6646dc','#f0edff'],Ocean:['#1767bc','#19519a','#e6f3ff'],Forest:['#107762','#126354','#e1f6ee'],Rose:['#bc396d','#a2295b','#ffe9f2']}
const prefs=()=>data.prefs||{}
const reflections=[
 [
  "Begin again",
  "A late start still leaves you a whole first step.",
  "The morning you planned is gone. The next ten minutes are yours.",
  "Start with the part you know how to do. Let it teach you the next part.",
  "Yesterday was one page. Leave room for a different ending.",
  "Give the idea five minutes outside your head.",
  "You can miss a day without giving up the thing you love.",
  "A blank page only needs one imperfect sentence.",
  "The first try has a simple job. Give yourself something to improve.",
  "There is no debt to pay before you can begin again.",
  "Some mornings, courage looks like opening the book you closed in frustration.",
  "The next hour can have a different story from the last one.",
  "Begin where your feet are, even if you expected to be further along.",
  "You still get to choose what happens after a difficult morning."
 ],
 [
  "The climb",
  "Halfway up, turn around. The view behind you counts too.",
  "Choose a pace that lets you come back tomorrow.",
  "A hill feels different once you stop measuring it from the bottom.",
  "The hardest part of a long climb is believing the small steps count.",
  "Your first easy mile was built from days when a mile felt impossible.",
  "A slower route can still lead to the life you want.",
  "You can be proud of the distance and still want to go further.",
  "There will be days when keeping your footing is the achievement.",
  "Remember when the weight you warm up with was your goal?",
  "Save a little strength for the part of the path you cannot see.",
  "You only need enough courage for the stretch of road in front of you.",
  "When the summit disappears into cloud, the path is still there.",
  "A step you can repeat will take you farther than a leap you dread."
 ],
 [
  "Quiet growth",
  "A seed spends its first days growing in a direction nobody can see.",
  "Give your best idea the same patient care you give a new plant.",
  "The work you do in private changes how you show up in public.",
  "Let yourself be a beginner long enough to get good.",
  "A garden grows from what you return to.",
  "Make the good habit easy to reach on a hard day.",
  "There is a season for growing roots and a season for being seen.",
  "Look for progress in what takes less effort than it used to.",
  "One small promise kept is a reason to trust yourself tomorrow.",
  "The day you plant a tree is a good day, even without shade.",
  "What feels ordinary now may be exactly what you once wished for.",
  "A little care given often can bring a neglected dream back to life.",
  "Give one thing enough time to surprise you."
 ],
 [
  "Find your course",
  "You can change direction without calling the journey a mistake.",
  "When the wind shifts, it is wise to adjust the sail.",
  "Before you say yes, ask what you will have to set down.",
  "A clear reason to keep going is worth more than a crowded plan.",
  "You can leave a familiar shore before you feel completely ready.",
  "A rejection answers one question about one opportunity. Keep asking.",
  "The bravest sentence in a meeting can be “I need help.”",
  "You learn which way to steer by moving a little.",
  "When everyone is moving fast, take a moment to check your direction.",
  "You can admire someone else’s journey and still choose your own.",
  "One honest conversation can save months of guessing.",
  "The first application gives someone a chance to say yes.",
  "Keep a promise to the person you hope to be a year from now."
 ],
 [
  "Stay curious",
  "The word you struggle to say today may start a friendship tomorrow.",
  "A question asked out loud can unlock the room for someone else.",
  "Close the book and explain one idea in your own words.",
  "Every fluent speaker once had to stop and search for a word.",
  "The mistake you understand is a lesson you get to keep.",
  "Try the sentence while it still feels awkward. That is how it becomes yours.",
  "If you can name the part you do not understand, you have a place to begin.",
  "Read slowly enough to let one good idea change your mind.",
  "An error message is a clue. Read it like a detective.",
  "The best test of a lesson is what you can do with it tomorrow.",
  "Take one thing you learned today and teach it to a friend.",
  "One page read with curiosity can stay with you for years.",
  "Your accent carries the sound of another language you already know."
 ],
 [
  "One clear light",
  "Give one important thing the quiet it deserves.",
  "Every time you notice your mind wandering, you get to practice coming back.",
  "Put the phone out of reach and see which thought finally gets to finish.",
  "Choose the task that would make tonight feel lighter.",
  "The world can wait twenty-five minutes while you build something of your own.",
  "An hour has room for a lot when you give it one purpose.",
  "Protect a little time for the work that nobody reminds you to do.",
  "When everything feels urgent, write down what actually matters.",
  "Leave a clear next step for the person who opens this tomorrow.",
  "Finish one small thing before inviting ten more into your day.",
  "What deserves your attention before the next notification gets it?",
  "Make space in your day for something you want to remember.",
  "You can spend the next few minutes making one future worry smaller."
 ],
 [
  "Room to rest",
  "You are allowed to rest before you run out of strength.",
  "Some answers arrive on the walk you almost skipped.",
  "A difficult day deserves a gentle ending.",
  "The work will still be there after a glass of water and a deep breath.",
  "You can close the laptop with unfinished work and still have done enough.",
  "Speak to yourself the way you would speak to a tired friend.",
  "Leave a little room in your plan for being human.",
  "A pause can be the kindest decision you make for tomorrow.",
  "Your worth stays the same on a day when the list stays full.",
  "Give your eyes a horizon after a long hour on a screen.",
  "Some days the most useful thing you can do is sleep.",
  "Take a moment to enjoy the life you are working so hard to build.",
  "Let one good thing about today be enough to remember it by."
 ]
]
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
 root.classList.toggle('oled',p.mode==='OLED')
 const dark=p.mode==='OLED'||p.mode==='Dark'||(p.mode==='Automatic'&&matchMedia('(prefers-color-scheme: dark)').matches)
 root.classList.toggle('dark',dark);root.dataset.page=page
 colorScene(root,dark,p)
 root.style.setProperty('--wall',p.wall?'url("'+p.wall+'")':'none')
 root.classList.toggle('hasWall',!!p.wall)
}
function appearance(editProfile=false){
 const p=prefs()
 const body=editProfile?
 field('First name (optional)','name',p.name||'','text','maxlength=24')+smallField('Bio','bio',p.bio,120)+
 '<label>Profile picture<input type="file" id="profilePic" accept="image/png,image/webp,image/jpeg"></label>'+
 (p.photo?check('removePic','Remove profile picture',false):'')+
 check('publish','Share my name, bio and photo with accepted friends',p.publish)+
 check('rank','Share my weekly study minutes with friends',p.rank)+
 (profile?btn('recoveryEmail','Recovery email','link gap'):''):
 group(select('Theme','mode',['Light','Dark','Automatic','OLED'],p.mode),select('Accent','color',Object.keys(kits),p.color))+
 select('Home animation','weather',['Clear','Fireflies','Rain','Snow'],p.weather)+
 '<label>Wallpaper<input type="file" id="wall" accept="image/png,image/webp,image/jpeg"></label>'+
 (p.wall?check('removeWall','Remove wallpaper',false):'')
 dialog(editProfile?'Edit profile':'Appearance',body,v=>{
  const picker=modal.querySelector('input[type=file]'),save=modal.querySelector('[type=submit]')
  save.disabled=true
  const imageField=editProfile?'photo':'wall',clear=editProfile?v.removePic:v.removeWall
  Promise.resolve(picker.files[0]?resizePhoto(picker.files[0],true):clear?'':p[imageField]).then(image=>{
   if(!modal.open||!picker.isConnected)return
   const next={...prefs(),[imageField]:image}
   if(editProfile)Object.assign(next,{name:v.name,bio:v.bio,publish:!!v.publish,rank:!!v.rank})
   else Object.assign(next,{mode:v.mode,color:v.color,weather:v.weather})
   if(JSON.stringify(next).length>57000)throw Error('Use a smaller profile photo or wallpaper.')
   change(next)
   if(editProfile&&!file)publishCard(true)
   settings()
  }).catch(e=>{save.disabled=false;toast(e.message)})
  return false
 },editProfile?'Save profile':'Save appearance')
}
function sideWidgets(){
 const widgets={'Next mission':lifeSummary,'Focus timer':focusCard,Reminders:reminderCard,'Study review':studyPrompt}
 return widgetOrder().filter(k=>miniShown(k)&&!prefs()[miniHidden[k]]).map(k=>widgets[k]()).join('')+(miniShown('Job matches')?'<div id="huntDigest">'+huntDigest()+'</div>':'')
}
const quotePeriod=14400000
function quoteIndex(now=Date.now(),offset=prefs().offset||0){
 return (Math.floor(now/quotePeriod)+Number(offset))%(reflections.length*(reflections[0].length-1))
}
function quoteScene(i,variant){
 const [night,sky,haze,light]=[
 ['#40224d','#de7183','#ffc98a','#fff2bc'],['#182d56','#738dc9','#ffb79c','#ffead6'],
 ['#113d3d','#448c77','#bddc95','#fff0ac'],['#113355','#4294ac','#fdd59e','#fff3ce'],
 ['#382451','#9c76be','#ffc693','#fff4d6'],['#1b2145','#465898','#f6977c','#ffe6ab'],
 ['#141d42','#505ba5','#cf92be','#ffefcc']][i]
 const sun=240+variant*6, stars=i>=5?Array.from({length:38},(_,k)=>'<circle cx="'+(k*71%398)+'" cy="'+(k*k*13%96)+'" r="'+(k%4===0?1.4:.7)+'"/>').join(''):''
 const waves='<path fill="'+night+'" opacity=".65" d="M0 126H400V200H0Z"/>'+Array.from({length:18},(_,k)=>'<path stroke="'+light+'" opacity=".55" stroke-linecap="round" d="M'+(sun-29+k*43%50)+' '+(129+4*k)+'h'+(k*13%37+4)+'"/>').join('')
 const trees=Array.from({length:18},(_,k)=>'<path transform="translate('+(k*23)+' '+(177+14*Math.sin(k))+') scale('+(.3+(k*19%9)/11)+')" d="M-1 18V0H-19L-8-19H-15L-6-36H-11L0-69L11-36H6L15-19H8L19 0H2V18Z"/>').join('')
 const art=[
 '<path fill="'+light+'" d="M251 132Q140 150 232 159T165 200H249Q348 174 244 157T251 132"/>',
 '<path d="M80 200L242 48L332 139L400 110V200Z"/><path fill="'+light+'" d="M242 48L191 96L227 80L219 100L243 74L272 104L264 81L286 93Z"/>',
 '<path d="M0 194Q215 159 400 190V200H0Z"/><path fill="none" stroke="'+night+'" stroke-width="5" d="M250 196Q232 133 267 82"/><path d="M247 152Q183 142 184 97Q238 101 247 152M251 129Q260 70 323 73Q311 126 251 129"/><path fill="'+light+'" d="M258 117Q268 83 311 79Z"/>',
 waves+'<path d="M174 139H270L253 151H190Z"/><path fill="'+light+'" d="M229 43V134H175Q212 97 229 43M235 71V133H271Z"/>',
 '<path d="M132 118Q191 109 244 146Q290 111 359 118L353 166Q288 158 244 179Q203 159 137 166Z"/><path fill="'+light+'" d="M143 106Q198 104 242 139V169Q202 147 149 151ZM247 139Q290 104 348 106L342 151Q287 147 247 169Z"/><path fill="'+light+'" d="M231 84L237 68L243 84L258 90L243 95L237 112L231 95L216 90Z"/>',
 waves+'<path fill="'+light+'" opacity=".35" d="M236 68L400 32V96Z"/><path d="M0 171L155 153L245 142L321 170L400 187V200H0ZM204 152L218 76H243L255 152ZM210 76V70H251V76ZM215 56L231 42L247 56Z"/><path fill="'+light+'" d="M220 57H242V69H220ZM218 87H242L245 102H215Z"/>',
 waves+trees][i]
 return `<svg aria-hidden="true" viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" style="--dusk:${night}"><defs><linearGradient id="dbHorizon" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".68" stop-color="${haze}"/><stop offset="1" stop-color="${sky}"/></linearGradient></defs>
 <rect width="400" height="200" fill="url(#dbHorizon)"/><g fill="${light}">${stars}<circle cx="${sun}" cy="66" r="52" opacity=".14"/><circle cx="${sun}" cy="66" r="36"/></g>
 <g fill="${night}"><path opacity=".24" d="M0 130L91 61L134 90L198 60L307 126L380 81L400 94V146H0Z"/><path opacity=".48" d="M0 90Q115 84 207 125T400 93V${i===3||i>4?126:200}H0Z"/>${art}<path d="M0 130Q89 137 152 184L203 200H0ZM400 155L295 200H400Z"/></g></svg>`
}
function dailyLine(){
 const index=quoteIndex(),n=index%reflections.length,v=Math.floor(index/reflections.length),group=reflections[n]
 return '<section class="reflection" data-index="'+index+'">'+quoteScene(n,v)+'<div class="thought"><small>'+icon('sparkles',16)+group[0]+'</small><blockquote>'+esc(group[v+1])+'</blockquote></div><div class="thoughtActions">'+ib('moreQuote','refresh-cw','Another quote')+ib('go:Life Missions','target','Life Missions')+'</div></section>'
}
function renewReflection(){
 const card=document.querySelector('.reflection')
 if(card&&Number(card.dataset.index)!==quoteIndex())card.outerHTML=dailyLine()
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)renewReflection()})
setInterval(()=>{if(!document.hidden&&page==='My day')renewReflection()},15000)

function mobileDock(){return '<div class="mobileDock">'+miniNav(true)+'</div>'}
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
function careerPrep(){
 return '<div class="stack">'+'<div class="notelist">'+['Skill','Document'].map((s,i)=>pane(i?'CV & portfolio':'Skills roadmap',all(s).map(x=>listRow(x.name,i?x.url:x.level+'% · '+x.note,(i?urlLink(x.url):'')+ib('more'+s+':'+x.id,'pencil','Edit'))+(i?'':progress(+x.level))).join('')||blank(i?'Save links to your CV, portfolio and work samples.':'Track what you want to learn next.'),tool(s,'plus','Add'))).join('')+'</div>'+pane('Interview practice',blank('Prepare an example of a challenge you faced. Explain your task, what you did and the result.')+tool('Prep','notebook-pen','Create practice cards'))+'</div>'
}
const urlLink=u=>/^https:\/\//i.test(u||'')?'<a target="_blank" rel="noopener noreferrer" href="'+esc(u)+'">Open</a>':''
function jobForm(id){
 let x=find(id)
 dialog('Job application',field('Role','name',x.name,'text','required maxlength=180')+field('Company','company',x.company,'text','required maxlength=180')+group(select('Stage','stage',jobSteps,x.stage),smallField('Salary','salary',x.salary))+smallField('Posting URL','url',x.url,500)+urlLink(x.url)+field('Deadline','deadline',x.deadline,'date','')+field('Follow-up reminder','follow',x.follow,'datetime-local','')+'<label>Interview notes<textarea name="note" maxlength="4000">'+esc(x.note)+'</textarea></label>',v=>{
 const key=id||uid(),rid='job_'+key;jobFilter='All';jobView='Applications'
 if(v.url&&!jobSafe(v.url)){toast('Enter a secure https link.');return false}
 change({...jobTransition(x,v.stage),...v,kind:'job',id:key},...(v.follow&&v.follow!==x.follow?[{kind:'reminder',id:rid,name:'Follow up · '+v.company+' · '+v.name,when:v.follow}]:!v.follow?[remove(rid)]:[]))
 },'Save application',id)
}

const germanWords=()=>all('note').filter(n=>n.cat==='German').flatMap(cards).filter(c=>!c.q.includes('_____'))
function german(){
 let words=germanWords(),known=words.filter(c=>c.level>=3).length
 return '<div class="stack">'+deShelf()+pane('German practice',metrics([['Vocabulary',words.length],['Memorized',known],['Due today',words.filter(c=>c.due<=Date.now()).length]])+strip(tool('Article','languages','Der, die, das'),tool('Listening','headphones','Listening'),tool('Word','plus','Add word'),tool('VoiceSettings','volume-2','German voice'))+'<small id="voiceProgress" role="status">'+(preferredGerman(germanVoices())===thorsten?'Thorsten · First playback downloads about 93 MB.':'')+'</small>')+
 pane('My dictionary',blank('German notes with one word = translation per line appear here. Include the article to practice gender.')+'<input id="wordSearch" type="search" aria-label="Search dictionary" placeholder="Search either language">'+
 '<div id="dictionary">'+words.map((w,i)=>'<div class="deEntry">'+listRow(w.q,w.a+(w.level>=3?' · Memorized':''),ib('moreSpeak:'+i,'volume-2','Hear '+w.q)+ib('note:'+w.note,'pencil','Edit note')) +libQuote(w)+'</div>').join('')+'</div>',btn('go:Notes & quiz','All notes','soft'))+'</div>'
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
async function pdfNote(toStudio=false){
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
 if(toStudio===true)return memoForm(null,{title:f.name.replace(/\.pdf$/i,''),text:text.trim()})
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

const coins=()=>groveMax()
function additions(){
 const buttons={
 Planner:[btn('vCalendar','Sync calendar','soft'),btn('dbCalendar','Google Calendar','soft'),btn('lifeCalendar','Export calendar','soft'),tool('Routines','repeat-2','Routines')],
 German:[btn('dbLevels','A1 – C2','soft'),btn('dbTalk','AI conversation','soft'),btn('tcChoose','Interview practice','soft')],Focus:[btn('lifeAway','Track interruptions','soft'),tool('Zen','expand','Full screen'),btn('moreBlocker',icon('shield-check',16)+'<span id="blockerState">Set up website blocker</span>','soft'),alertLabel()],
 'Notes & quiz':[btn('dbStudy','Study assistant','soft'),btn('dbHeat','Mastery map','soft'),btn('dayCardsImport',icon('upload',16)+'Import Anki','soft'),btn('reviseNew','Question for later','soft'),tool('PDF','upload','Import PDF'),btn('go:German','German practice','soft')],
 Fitness:[btn('huntMonth','Monthly wrap','soft'),btn('lifeMap','Muscle map','soft'),btn('moreRest',icon('timer',17)+'<span id="restClock">Rest timer</span>','soft')],
 Training:[btn('moreRest',icon('timer',17)+'<span id="restClock">Rest timer</span>','soft')],
 Insights:[btn('huntMonth','Monthly wrap','soft')],Progress:[btn('betaStory:0','Monthly story','soft'),btn('huntMonth','Monthly wrap','soft'),btn('dbRecap','Weekly recap','soft')],
 Habits:[btn('go:Garden','My garden','soft')],
 'Phone break':[tool('Distract','plus','Log distraction'),tool('Challenge','target','Phone-free challenge'),tool('Blocker','shield-check','Website blocker')],
 Friends:[btn('dbClub','Challenges & gardens','soft'),btn('notifications',icon('bell',16)+'Message & call alerts','soft'),tool('Ranking','trophy','Study challenge'),tool('Customize','user','My profile')],
 'Study rooms':room ?[btn('dbSpace','Decorate','soft'),tool('Zen','expand','Full screen'),btn('lifeMix','Sound mixer','soft'),tool('Group','users',room.permanent?'Save shortcut':'Keep group'),tool('Lobby','door-open','Back to lobby'),tool('Board','pencil','Whiteboard')]:[tool('Groups','users','Saved groups'),btn('lifeBrowse','Public rooms','soft')]
 }
 if(page==='My day')return ''
 if(page==='Study rooms'&&(room?.direct||room?.game))return ''
 if(['Focus','Study rooms','Notes & quiz','Study Center'].includes(page))(buttons[page]??=[]).unshift(spotifyButton())
 const actions=buttons[page]||[]
 if(!actions.length)return ''
 if(page==='German')return '<div class="practiceLinks">'+[actions[1],actions[2],actions[0]].join('')+'</div>'
 const pin=['Focus','Study rooms','Notes & quiz','Study Center'].includes(page)?actions.shift():['Fitness','Training'].includes(page)?actions.pop():actions.length===1?actions.shift():''
 return '<div class="pageActions">'+pin+(actions.length?pageMenu('Tools',actions.join('')):'')+'</div>'
}
function phoneExtra(){
 const target=prefs().challenge||60,count=sum(lastDays(7),phoneMinutes)
 return '<div class="zen gap">'+pane('7-day phone-free challenge',metrics([['Minutes',count],['Goal',target]])+progress(Math.min(100,count/target*100))+blank(count>=target?'Challenge complete!':'Log phone-free breaks to reach your goal.')+all('distraction').reverse().slice(0,8).map(x=>listRow(x.name,dateLabel(x.date)+' · '+x.time,ib('delete:'+x.id,'x','Remove distraction'))).join(''))+'</div>'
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
 case 'Scene':if(groveCosts[+id]>score().total)return toast((groveCosts[+id]-score().total)+' more XP to unlock.');change({...p,scenery:+id});document.querySelector('.gpScene')?.scrollIntoView?.({block:'center'});return toast(groveThemes[+id][0]+' selected')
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
document.addEventListener('input',e=>{if(e.target.id==='wordSearch')for(let r of $$('#dictionary .deEntry'))r.style.display=r.textContent.toLowerCase().includes(e.target.value.toLowerCase())?'':'none'})

