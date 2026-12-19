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
 (deck.length?metrics([['New',fresh],['Due now',due.length-fresh],['Missed',miss.length]])+strip(btn('quiz:due',due.length?'Review · '+Math.min(30,due.length):'Check due cards','primary'),btn('rcMiss','Retry missed','soft'),btn('rcAll','Study all','outline'))+(isFinite(next)?'<p>Next scheduled review · '+new Date(next).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})+'</p>':'')+recallStats(deck):'<p>Create your first note to start a personalized review schedule.</p>')+'</section>'
}
function recallScope(){
 if(page!=='Study Center')return all('note').flatMap(cards)
 return (data[studyChapter]?[data[studyChapter]]:data[studySubject]?studyChapters(studySubject):all('chapter')).flatMap(studyCards)
}
function recallStart(pool,mode='all'){
 let deck=pool.filter(x=>mode==='miss'?x.miss:mode==='due'?x.when<=Date.now():true)
 if(mode==='due')deck.sort((a,b)=>Number(b.miss)-Number(a.miss)||(data[b.rid]?.lapses||0)-(data[a.rid]?.lapses||0)||Number(!a.when)-Number(!b.when)||a.when-b.when)
 if(!deck.length)return toast(mode==='miss'?'No missed cards left.':'All caught up. Try Study all for extra practice.')
 if(deck.length>30&&mode==='all')studyShuffle(deck)
 const queue=deck.slice(0,30)
 quiz={queue,pool,total:queue.length,missed:new Map(),seen:new Set(),count:0,tries:0}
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
 const r=quiz,c=r.queue[0]
 if(!c){
 const misses=[...r.missed.values()]
 r.recap=misses
 return dialog('Review complete',metrics([['Cards',r.total],['First try',r.total-misses.length],['Recovered',misses.filter(x=>!data[x.rid]?.miss).length]])+recallRecap(misses)+btn('close','Done','primary'))
 }
 r.feedback=feedback;r.attempt=attempt
 const head='Review · '+r.queue.length+' left'
 const text=progress(Math.min(100,r.seen.size/r.total*100))+'<small class="rcSource">'+esc(find(recallOwner(c)).name)+' · '+(r.seen.has(c.rid)?'Retry':c.when?'Review':'New')+'</small><div class="question" dir="auto">'+esc(c.q)+'</div>'+(find(recallOwner(c)).libFrom?(libQuote(c)?'<details '+(feedback?'open':'')+'><summary>Sentence hint</summary>'+libQuote(c)+'</details>':'')+btn('libReviewVoice',icon('volume-2')+' Hear word','soft'):'')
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
 dialog(head,text+'<section class="rcAnswer"><b>'+(wrong?'Review this answer':feedback==='correct'?'Correct':'Answer')+'</b><p>'+picAnswer(c)+'</p>'+detail+'</section><small>'+(wrong?'Choose Again to retry. Override only if your answer was equivalent.':'How well did you remember? Choose the next review interval.')+'</small><div class="rcRates">'+recallNames.map((name,i)=>btn('rcRate:'+(i+1),name+'<small>'+recallTime(plan[i+1].card.due)+'</small>',i===0&&wrong||i===2&&!wrong?'primary':'soft')).join('')+'</div>')
}
function grade(value){
 const score=typeof value==='boolean'?value?3:1:value,r=quiz,c=r.queue.shift()
 if(!c||!data[recallOwner(c)])return modal.close()
 recallSave(c,score)
 if(score===1){
 if(!r.missed.has(c.rid)){r.missed.set(c.rid,{...c,attempt:r.attempt});r.queue.push(recallCard(c))}
 }else r.count++
 r.seen.add(c.rid);r.tries++
 showCard()
}
function recallAction(a,id){
 if(a==='rcRate'&&quiz?.feedback)return grade(+id)
 if(a==='rcRetry')return recallStart(quiz.recap.map(recallCard))
 if(a==='rcHelp')return dialog('How review works','<p>Try to recall the answer before revealing it. Rate your memory with keys 1–4 or tap a rating.</p>'+recallNames.map((x,i)=>listRow((i+1)+' · '+x,['Forgot or got it wrong. Retry once this session.','Correct with effort.','Correct at a normal pace.','Effortless recall.'][i])).join('')+'<p>FSRS adjusts the next review after each rating. Sessions include up to 30 cards. Missed cards stay available until recalled. Charts count graded attempts, including retries, from this update onward.</p>')
 const pool=recallScope()
 if(a==='rcDetails')return recallHistory(pool)
 return recallStart(a==='rcSingle'?pool.filter(c=>c.rid===id):pool,a==='rcMiss'?'miss':'all')
}
document.addEventListener('keydown',e=>{
 if(!modal.open||e.repeat||e.ctrlKey||e.altKey||e.metaKey||!quiz?.feedback||!modal.querySelector('.rcRates')||!['1','2','3','4'].includes(e.key))return
 e.preventDefault();grade(+e.key)
})
