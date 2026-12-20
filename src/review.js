const recallEngine=FSRS.fsrs({enable_fuzz:false,request_retention:.9})
const recallNames=['Again','Hard','Good','Easy']
const recallOwner=c=>c.note||c.chapter
function recallId(c){
 if(c.chapter)return c.id
 const text=JSON.stringify([c.q,c.a,c.pic?c.key:''])
 return 'nr_'+c.note+'_'+studyHash(text)+'_'+studyHash([...text].reverse().join(''))
}
function recallCard(c){
 const rid=recallId(c),m=data[rid]
 const when=m?.next??(c.note?c.due:m?.due?Date.parse(m.due+'T00:00'):0)
 return {...c,rid,when,level:m?.level??c.level,miss:m?.miss??!!c.miss,due:c.note?when:when<=Date.now()}
}
function recallPlan(c){
 const now=new Date(),state=data[c.rid]?.fs
 return recallEngine.repeat(state?{...state,last_review:new Date(state.last_review),due:new Date(state.due)}:FSRS.createEmptyCard(now),now)
}
function recallSave(c,score){
 const card=recallPlan(c)[score].card,ok=score>1,old=data[c.rid]||{},at=Date.now(),next=+card.due
 const row={kind:c.note?'noteReview':'studyMemory',id:c.rid,note:c.note,chapter:c.chapter,level:ok?(old.level??c.level)+1:0,miss:!ok,next,due:day(card.due),lapses:(old.lapses||0)+Number(!ok),fs:card}
 change(row,{kind:'review',id:uid(),note:c.note,chapter:c.chapter,card:c.rid,rating:score,correct:ok,date:day(),at})
 return next
}
function recallTime(t){
 const mins=Math.max(1,Math.round((t-Date.now())/60000))
 return mins<60?mins+'m':mins<1440?Math.round(mins/60)+'h':Math.round(mins/1440)+'d'
}
function recallBars(label,rows,future){
 const max=Math.max(1,...rows.map(x=>x.total))
 return '<div class="rcChart"><b>'+label+'</b><div class="rcCols">'+rows.map(x=>{
 const info=fmt(x.date)+' · '+x.total+(future?' scheduled':' reviews · '+x.miss+' missed')
 return '<div title="'+esc(info)+'" aria-label="'+esc(info)+'"><small>'+x.total+'</small><div class="rcBar"><i style="height:'+x.total/max*100+'%;background:'+(future?'var(--purple)':'linear-gradient(to top,#de8650 '+(x.miss/(x.total||1)*100)+'%,var(--purple) 0)')+'"></i></div><small>'+fmt(x.date,{weekday:'short'})+'</small></div>'
 }).join('')+'</div></div>'
}
function recallHistory(pool){
 const logs=new Map()
 for(const r of all('review').filter(x=>x.card).sort((a,b)=>b.at-a.at)){
 if(!logs.has(r.card))logs.set(r.card,[])
 const list=logs.get(r.card)
 if(list.length<6)list.push(r)
 }
 const sorted=pool.slice().sort((x,y)=>Number(y.miss)-Number(x.miss)||(logs.get(y.rid)?.[0]?.at||0)-(logs.get(x.rid)?.[0]?.at||0))
 dialog('Card history','<input type="search" id="rcFind" placeholder="Search questions or answers" aria-label="Search cards"><div id="rcList"></div>')
 const input=$('#rcFind'),list=$('#rcList')
 function paint(){
 const q=input.value.toLowerCase().trim(),matches=sorted.filter(c=>(c.q+' '+c.a).toLowerCase().includes(q))
 list.innerHTML='<p>'+matches.length+(matches.length===1?' card':' cards')+(matches.length>50?' · Showing 50. Search to narrow the list.':'')+'</p>'+matches.slice(0,50).map(c=>{
 const m=data[c.rid],events=logs.get(c.rid)||[]
 return '<details class="scLine"><summary>'+esc(c.q)+'</summary><p>'+picAnswer(c)+'</p><small>'+(m?.fs?.reps||0)+' ratings · '+(m?.lapses||0)+(m?.lapses===1?' miss · ':' misses · ')+(c.when?'Next '+new Date(c.when).toLocaleString():'New')+'</small>'+events.map(r=>listRow(recallNames[r.rating-1],new Date(r.at).toLocaleString())).join('')+btn('rcSingle:'+c.rid,'Review this card','soft')+'</details>'
 }).join('')
 }
 input.oninput=paint;paint()
}
function recallActivity(ids){
 const dates=Array.from({length:28},(_,i)=>shift(day(),i-27)),days=new Map()
 for(const e of all('review'))if(ids.has(e.card))days.set(e.date,(days.get(e.date)||0)+1)
 let streak=0,d=days.has(day())?day():shift(day(),-1)
 while(days.has(d)){streak++;d=shift(d,-1)}
 return '<div class="rcActivity"><b>Study streak · '+streak+(streak===1?' day':' days')+'</b><small>'+dates.filter(d=>days.has(d)).length+' of 28 days active</small></div><div class="rcHeat">'+dates.map(d=>{
 const count=days.get(d)||0
 return '<i title="'+fmt(d)+' · '+count+' reviews" style="'+(count?'background:var(--purple);opacity:'+Math.min(1,.35+count*.065):'')+'"></i>'
 }).join('')+'</div>'
}
let refreshRecallAt=Infinity
function refreshRecall(){
 if(Date.now()>=refreshRecallAt&&!modal.open&&(page==='Notes & quiz'||page==='Study Center')){
 refreshRecallAt=Infinity
 render()
 }
}
function recallStats(deck){
 refreshRecallAt=deck.reduce((t,c)=>c.when>Date.now()?Math.min(t,c.when):t,Infinity)
 const ids=new Set(deck.map(c=>c.rid)),logs=all('review').filter(x=>ids.has(x.card)&&x.date>=shift(day(),-6))
 const days=Array.from({length:7},(_,i)=>shift(day(),i-6)),coming=days.map(d=>shift(d,6)),now=Date.now()
 const past=days.map(date=>{const group=logs.filter(l=>l.date===date);return {date,total:group.length,miss:group.filter(x=>!x.correct).length}})
 const forecast=coming.map(date=>({date,total:deck.filter(x=>x.when>now&&day(new Date(x.when))===date).length}))
 const weak=deck.filter(x=>x.miss||data[x.rid]?.lapses>=2).sort((a,b)=>Number(b.miss)-Number(a.miss)||(data[b.rid]?.lapses||0)-(data[a.rid]?.lapses||0))
 const accuracy=logs.length?Math.round(logs.filter(l=>l.correct).length/logs.length*100)+'%':'—'
 return '<div class="rcStats">'+title('Review trends',btn('rcDetails','Card history','link'))+'<small>Last 7 days · '+logs.length+' reviews · '+accuracy+' recalled</small><div class="rcGrid">'+recallBars('Reviews · last 7 days',past,false)+recallBars('Upcoming · next 7 days',forecast,true)+'</div><small><span class="rcDot"></span> Recalled &nbsp; <span class="rcDot rcRust"></span> Missed &nbsp; · &nbsp; Forecast excludes cards already due.</small>'+
 recallActivity(ids)+(weak.length?'<details class="scLine"><summary>Needs attention · '+weak.length+'</summary>'+weak.slice(0,12).map(x=>listRow(x.q,(data[x.rid]?.lapses||1)+(data[x.rid]?.lapses>1?' missed attempts · ':' missed attempt · ')+(x.miss?'Try again':'Recalled last time'),btn('rcSingle:'+x.rid,'Review','link'))).join('')+'</details>':'')+'</div>'
}
function recallDashboard(deck){
 const due=deck.filter(c=>c.when<=Date.now()),miss=deck.filter(c=>c.miss),fresh=due.filter(c=>!c.when).length
 const next=Math.min(...deck.filter(c=>c.when>Date.now()).map(c=>c.when))
 return '<section class="card rcTop">'+title('Daily review',strip(btn('dayCardsAlerts',icon('bell',15)+'Reminders','soft'),btn('rcHelp',icon('brain',17)+'How it works','link')))+
 (deck.length?metrics([['New',fresh],['Due now',due.length-fresh],['Missed',miss.length]])+strip(btn('quiz:due',due.length?'Review · '+Math.min(30,due.length):'Check due cards','primary'),btn('rcMiss','Retry missed','soft'),btn('rcAll','Study all','outline'),btn('rcGroups','Card groups','soft'))+(isFinite(next)?'<p>Next scheduled review · '+new Date(next).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})+'</p>':'')+recallStats(deck):'<p>Create your first note to start a personalized review schedule.</p>')+'</section>'
}
function recallScope(){
 if(page!=='Study Center')return all('note').flatMap(cards)
 return (data[studyChapter]?[data[studyChapter]]:data[studySubject]?studyChapters(studySubject):all('chapter')).flatMap(studyCards)
}
function recallStart(pool,mode='all',reverse=false,group=''){
 pool=pool.map(c=>c.original||c)
 let deck=pool.filter(x=>mode==='miss'?x.miss:mode==='due'?x.when<=Date.now():true)
 if(mode==='due')deck.sort((a,b)=>Number(b.miss)-Number(a.miss)||(data[b.rid]?.lapses||0)-(data[a.rid]?.lapses||0)||Number(!a.when)-Number(!b.when)||a.when-b.when)
 if(!deck.length)return toast(mode==='miss'?'No missed cards left.':'All caught up. Try Study all for extra practice.')
 if(deck.length>30&&mode==='all')studyShuffle(deck)
 const queue=deck.slice(0,30)
 quiz={queue,pool,reverse,group,total:queue.length,missed:new Map(),seen:new Set(),count:0,tries:0}
 showCard()
}
function recallDiff(expected,typed){
 const split=s=>s.toLowerCase().normalize('NFC').match(/[\p{L}\p{N}]+/gu)||[]
 const given=split(typed),missing=[]
 for(const word of split(expected)){
 const i=given.indexOf(word)
 if(i<0)missing.push(word)
 else given.splice(i,1)
 }
 return (missing.length?'<p><b>Missing or different</b> · '+esc(missing.join(' '))+'</p>':'')+(given.length?'<p><b>Extra or different</b> · '+esc(given.join(' '))+'</p>':'')+(!given.length&&!missing.length?'<p>Check word order or punctuation.</p>':'')
}
function recallRecap(missed){
 return missed.length?'<h3>What you missed</h3>'+missed.map(c=>'<details class="scLine" open><summary>'+esc(c.q)+'</summary>'+ (c.attempt?'<p>Your answer · '+esc(c.attempt)+'</p>':'')+'<p>'+picAnswer(c)+'</p><small>'+(data[c.rid]?.miss?'Still learning':'Recalled on retry')+'</small></details>').join('')+btn('rcRetry','Practice these again','soft'):'<p>Every card recalled. Your next reviews are scheduled.</p>'
}
function showCard(feedback,attempt=''){
 const r=quiz,base=r.queue[0],c=base&&rcFace(base,r)
 if(!feedback)rcSilence()
 if(!c){
 const misses=[...r.missed.values()]
 r.recap=misses
 return dialog('Review complete',metrics([['Cards',r.total],['First try',r.total-misses.length],['Recovered',misses.filter(x=>!data[x.rid]?.miss).length]])+recallRecap(misses)+btn('close','Done','primary'))
 }
 r.feedback=feedback;r.attempt=attempt
 const head=(r.group?esc(r.group):'Review')+' · '+r.queue.length+' left'
 const text=progress(Math.min(100,r.seen.size/r.total*100))+(feedback?'':rcDirection(r,c))+'<small class="rcSource">'+esc(find(recallOwner(c)).name)+' · '+(r.seen.has(c.rid)?'Retry':c.when?'Review':'New')+'</small><div class="question" dir="auto">'+esc(c.q)+'</div>'+rcListen(c,'q')+(find(recallOwner(c)).libFrom&&(!c.original||feedback)&&libQuote(base)?'<details '+(feedback?'open':'')+'><summary>Sentence hint</summary>'+libQuote(base)+'</details>':'')
 if(!feedback){
 const reveal=btn('reveal','Show answer','soft')
 if(c.pic)return dialog(head,text+picOptions(c,r.pool.filter(x=>recallOwner(x)===recallOwner(c)),'studyQuick')+reveal)
 return dialog(head,text+field('Your answer','answer','','text','autofocus autocomplete="off"')+reveal,v=>{
 const norm=s=>s.toLowerCase().normalize('NFC').trim().replace(/\s+/g,' ')
 showCard(!v.answer?'show':norm(v.answer)===norm(c.a)?'correct':'wrong',v.answer);return false
 },'Check answer')
 }
 const plan=recallPlan(c)
 const wrong=feedback==='wrong'
 const detail=wrong&&attempt?'<p>Your answer · '+esc(attempt)+'</p>'+recallDiff(c.a,attempt):''
 dialog(head,text+'<section class="rcAnswer"><b>'+(wrong?'Review this answer':feedback==='correct'?'Correct':'Answer')+'</b><p>'+picAnswer(c)+'</p>'+rcListen(c,'a')+detail+'</section><small>'+(wrong?'Choose Again to retry. Override only if your answer was equivalent.':'How well did you remember? Choose the next review interval.')+'</small><div class="rcRates">'+recallNames.map((name,i)=>btn('rcRate:'+(i+1),name+'<small>'+recallTime(plan[i+1].card.due)+'</small>',i===0&&wrong||i===2&&!wrong?'primary':'soft')).join('')+'</div>')
}
function grade(value){
 const score=typeof value==='boolean'?value?3:1:value,r=quiz,c=r.queue.shift()
 if(!c||!data[recallOwner(c)])return modal.close()
 recallSave(c,score)
 if(score===1){
 if(!r.missed.has(c.rid)){r.missed.set(c.rid,{...rcFace(c,r),attempt:r.attempt});r.queue.push(recallCard(c))}
 }else r.count++
 r.seen.add(c.rid);r.tries++
 showCard()
}
function recallAction(a,id){
 if(a==='rcFlip'||a==='rcSpeak')return rcSessionAction(a,id)
 if(a.endsWith('Group')||['rcGroups','rcSelect','rcUnselect'].includes(a))return rcGroupAction(a,id)
 if(a==='rcRate'&&quiz?.feedback)return grade(+id)
 if(a==='rcRetry')return recallStart(quiz.recap.map(c=>recallCard(c.original||c)),'all',quiz.reverse,quiz.group)
 if(a==='rcHelp')return dialog('How review works','<p>Try to recall the answer before revealing it. Rate your memory with keys 1–4 or tap a rating.</p>'+recallNames.map((x,i)=>listRow((i+1)+' · '+x,['Forgot or got it wrong. Retry once this session.','Correct with effort.','Correct at a normal pace.','Effortless recall.'][i])).join('')+'<p>FSRS adjusts the next review after each rating. Sessions include up to 30 cards. Missed cards stay available until recalled. Charts count graded attempts, including retries, from this update onward.</p>')
 const pool=recallScope()
 if(a==='rcDetails')return recallHistory(pool)
 return recallStart(a==='rcSingle'?pool.filter(c=>c.rid===id):pool,a==='rcMiss'?'miss':'all')
}
document.addEventListener('keydown',e=>{
 if(e.target.tagName==='SELECT'||!modal.open||e.repeat||e.ctrlKey||e.altKey||e.metaKey||!quiz?.feedback||!modal.querySelector('.rcRates')||!['1','2','3','4'].includes(e.key))return
 e.preventDefault();grade(+e.key)
})

function rcCanFlip(c){
 return !c.pic&&!!c.a&&!c.q.includes('_____')&&!/^Recall item \d+ from /.test(c.q)
}
function rcFace(c,run){
 return run.reverse&&rcCanFlip(c)?{...c,q:c.a,a:c.q,original:c}:c
}
function rcDirection(run,c){
 if(!run.pool.some(rcCanFlip))return ''
 return '<div class="rcSides" role="group" aria-label="Quiz direction">'+['A = B','B = A'].map((label,i)=>'<button type="button" data-action="rcFlip:'+i+'" aria-pressed="'+(!!i===!!run.reverse)+'">'+label+'</button>').join('')+'</div>'+(!rcCanFlip(c)?'<small>This card stays in its original direction.</small>':'')
}
function rcLang(c,side){
 const n=find(recallOwner(c)),subject=data[n.subject]
 const sideKey=c.original?(side==='q'?'a':'q'):side
 const key='daybloom.voice.'+account+'.'+recallOwner(c)+'.'+sideKey
 let lang=sideKey==='q'?n.libFrom:n.libTo
 try{lang=localStorage.getItem(key)||lang}catch{}
 if(!libLanguages[lang]){
 const title=[n.cat,n.name,subject?.name].join(' ')
 lang=/[\u0600-\u06ff]/.test(c[side])?'ar':sideKey==='a'&&!c.q.includes('_____')?'en':/german|deutsch/i.test(title)?'de':/french|français/i.test(title)?'fr':/arabic/i.test(title)?'ar':'en'
 }
 return {key,lang}
}
function rcListen(c,side){
 if(!c[side])return ''
 const {key,lang}=rcLang(c,side),label=side==='q'?'question':'answer'
 return '<div class="rcListen">'+btn('rcSpeak:'+side,icon('volume-2',17)+' Hear '+label,'soft')+'<select aria-label="Voice for '+label+'" data-rc-lang="'+esc(key)+'">'+Object.entries(libLanguages).map(([v,name])=>'<option value="'+v+'" '+(lang===v?'selected':'')+'>'+name+'</option>').join('')+'</select></div>'
}
document.addEventListener('change',e=>{
 const key=e.target.dataset?.rcLang
 if(key)try{localStorage.setItem(key,e.target.value)}catch{}
})
let rcSpeaking=0
function rcSilence(){
 if(rcSpeaking&&rcSpeaking===speechTicket){speechTicket++;stopGerman()}
 rcSpeaking=0
}
modal.addEventListener('close',rcSilence)
function rcSessionAction(a,id){
 const exam=!!modal.querySelector('.rcExam'),run=exam?studyRun:quiz
 const base=exam?run.deck[run.i]:run.queue[0]
 if(a==='rcFlip'){
  if(run.reverse===!!+id)return
  rcSilence();run.reverse=!!+id
  return exam?studyShow():showCard()
 }
 const text=rcFace(base,run)[id].replace(/_{3,}/g,' … ')
 const lang=modal.querySelector('[data-action="rcSpeak:'+id+'"]').parentElement.querySelector('select').value
 libSpeak(text,lang);rcSpeaking=speechTicket
}
function rcGroups(){
 const pool=dailyPool(),byID=new Map(pool.map(x=>[x.rid,x]))
 const list=all('cardGroup').map(g=>{
 const set=g.members.map(id=>byID.get(id)).filter(Boolean)
 const due=set.filter(c=>c.when<=Date.now()).length
 return '<section class="rcGroup"><div class="row"><b dir="auto">'+esc(g.name)+'</b>'+ib('rcEditGroup:'+g.id,'pencil','Edit group')+'</div><small>'+set.length+' cards · '+due+' due</small>'+strip(set.length?btn('rcStudyGroup:'+g.id,'Study','soft'):'',due?btn('rcDueGroup:'+g.id,'Review due','outline'):'')+'</section>'
 }).join('')
 dialog('Card groups',btn('rcEditGroup','+ New group','primary')+(list||'<p>Choose cards from your notes and chapters to study together. A card can belong to several groups.</p>'))
}
function rcEditGroup(g){
 const chosen=new Set(g?.members||[]),unique=new Map(dailyPool().map(c=>[c.rid,c]))
 const rows=[...unique.values()].sort((a,b)=>Number(chosen.has(b.rid))-Number(chosen.has(a.rid)))
 dialog(g?'Edit group':'New group',field('Group title','name',g?.name||'','text','required maxlength=70 placeholder="Travel"')+
 '<input type="search" id="rcFilter" placeholder="Find a card, note or chapter" aria-label="Find cards"><div class="row wrapline"><small id="rcCount" aria-live="polite"></small>'+btn('rcSelect','Select visible','link')+btn('rcUnselect','Clear visible','link')+'</div><div class="rcChoices">'+rows.map(c=>'<label><input type="checkbox" value="'+esc(c.rid)+'" '+(chosen.has(c.rid)?'checked':'')+'><span><small>'+esc(find(recallOwner(c)).name)+'</small><b dir="auto">'+esc(c.q)+'</b><span dir="auto">'+esc(c.a||'Image')+'</span></span></label>').join('')+'</div>'+strip(btn('rcGroups','Back to groups','link'),g?btn('rcDeleteGroup:'+g.id,'Delete group','link'):''),
 v=>{
 const members=Array.from(modal.querySelectorAll('.rcChoices input:checked'),el=>el.value)
 if(!members.length||members.length>300){toast('Choose 1 to 300 cards.');return false}
 if(all('cardGroup').some(x=>x.id!==g?.id&&x.name.toLowerCase()===v.name.toLowerCase())){toast('Choose a different group title.');return false}
 change({id:g?.id||uid(),kind:'cardGroup',name:v.name,members})
 rcGroups();return false
 },'Save group')
 const list=$('.rcChoices'),filter=$('#rcFilter')
 const count=()=>$('#rcCount').textContent=list.querySelectorAll('input:checked').length+' selected · '+list.querySelectorAll('label:not([hidden])').length+' shown'
 filter.oninput=()=>{for(const row of list.children)row.hidden=!row.innerText.toLowerCase().includes(filter.value.trim().toLowerCase());count()}
 list.onchange=count;count()
}
function rcGroupAction(a,id){
 const g=data[id]
 if(a==='rcGroups')return rcGroups()
 if(a==='rcEditGroup')return rcEditGroup(g)
 if(a==='rcSelect'||a==='rcUnselect'){
 const list=$('.rcChoices')
 for(const el of list.querySelectorAll('label:not([hidden]) input'))el.checked=a==='rcSelect'
 return list.onchange()
 }
 if(a==='rcDeleteGroup')return dialog('Delete group?', '<p>Your cards and review history will stay in place.</p>'+btn('rcGroups','Cancel','soft'),()=>{change(remove(id));rcGroups();return false},'Delete group')
 const ids=new Set(g.members)
 return recallStart(dailyPool().filter(c=>ids.has(c.rid)),a==='rcDueGroup'?'due':'all',false,g.name)
}
