// Name, primary muscle, equipment, photo directory and supporting muscles.
// Catalog and reference photos from https://github.com/yuhonas/free-exercise-db (Unlicense).
const motions=exerciseDB.map(([name,muscle,gear,folder,other],i)=>({id:'db'+i,name,muscle,gear,folder,other}))
const regions={'Upper body':['Chest','Shoulders','Biceps','Triceps','Forearms','Lats','Middle back','Traps','Neck'],'Lower body':['Quadriceps','Glutes','Hamstrings','Calves','Adductors','Abductors'],Core:['Abdominals','Lower back','Obliques'],'Full body':['Full body']}
const muscles=Object.values(regions).flat(),equipment=[...new Set(motions.map(x=>x.gear))].sort()
const fullMove=x=>x.muscle==='Full body'||/burpee|clean and|clean &|thruster|snatch|mountain climber|turkish get|man maker|jumping jack|bear crawl|jump rope|rowing,|swimming|kettlebell swing|barbell deadlift|farmer.s walk|battling ropes|sled push/i.test(x.name)
let gymFilters={region:'All',muscle:'All muscles',gear:'All equipment',search:'',view:'All exercises'},gymLimit=18,gymMetric='Weight',gymRange='All time',gymIndex=[],gymLogs=new Map()
const gymName=s=>s.trim().toLowerCase()
const gymOrder=(a,b)=>b.date.localeCompare(a.date)||(b.at||0)-(a.at||0)
const gymHistory=x=>gymLogs.get(gymName(x.name))||[]
const chosenMotion=()=>gymIndex.find(x=>gymName(x.name)===gymName(exercise))
const favorite=x=>all('favorite').find(t=>t.name===x.name)
const gymVol=l=>sum(l,x=>x.kg*x.reps*x.sets)
const gymReps=l=>sum(l,x=>x.reps*x.sets)
const rounded=n=>Math.round(n*100)/100
function indexGym(){
 gymLogs=new Map()
 let seen=new Set()
 for(let s of all('set').sort(gymOrder)){
  let key=gymName(s.name)
  if(!gymLogs.has(key))gymLogs.set(key,[])
  gymLogs.get(key).push(s)
 }
 gymIndex=[]
 for(let x of [...all('movement'),...motions,...Array.from(gymLogs.values(),([s])=>({id:s.id,name:s.name,muscle:'Uncategorized',gear:'Other',legacy:true}))]){
  let key=gymName(x.name)
  if(seen.has(key))continue
  seen.add(key);gymIndex.push(x)
 }
 let order=[...gymLogs.keys()]
 for(let x of gymIndex)x.rank=gymLogs.has(gymName(x.name))?order.indexOf(gymName(x.name)):100000
 gymIndex.sort((a,b)=>a.rank-b.rank)
 if(!chosenMotion())exercise=gymIndex[0].name
}
function gymPhoto(x,second=0){
 let src=x.folder?'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/'+encodeURIComponent(x.folder)+'/'+second+'.jpg':x.photo
 return '<span class="gymPic">'+icon('dumbbell',25)+(src?'<img loading="lazy" referrerpolicy="no-referrer" alt="'+esc(x.name)+'" src="'+esc(src)+'">':'')+'</span>'
}
document.addEventListener('error',e=>{if(e.target?.closest?.('.gymPic'))e.target.remove()},true)
function gymList(){
 const f=gymFilters,q=f.search.toLowerCase().replace(/[- ]/g,'')
 return gymIndex.filter(x=>{
  const choices=[x.muscle,...x.other||[]]
  return (f.region==='All'||(f.region==='Full body'?fullMove(x):regions[f.region].includes(x.muscle)))&&
   (f.muscle==='All muscles'||x.muscle===f.muscle||f.muscle==='Obliques'&&/oblique|side plank|side bend|russian twist/i.test(x.name))&&
   (f.gear==='All equipment'||x.gear===f.gear)&&
   (f.view==='All exercises'||f.view==='Favorites'&&favorite(x)||f.view==='Logged'&&gymHistory(x).length||f.view==='Custom'&&!x.folder&&(x.kind||x.legacy))&&
   (!q||[x.name,x.gear,...choices,x.muscle==='Quadriceps'?'quads':x.muscle==='Abdominals'?'abs core':''].join(' ').toLowerCase().replace(/[- ]/g,'').includes(q))
 })
}
function gymResults(){
 const list=gymList()
 return '<div class="row gymCount"><small>'+list.length+' exercises</small>'+(gymFilters.search||gymFilters.region!=='All'||gymFilters.muscle!=='All muscles'||gymFilters.gear!=='All equipment'||gymFilters.view!=='All exercises'?btn('gymClear','Clear filters','link'):'')+'</div><div class="exerciseScroll">'+list.slice(0,gymLimit).map(x=>{
  const last=gymHistory(x)[0]
  return btn('gymChoose:'+x.id,gymPhoto(x)+'<span><b>'+esc(x.name)+'</b><small>'+esc(x.muscle)+' · '+esc(x.gear)+'</small>'+(last?'<small class="liftLast">'+last.kg+' kg × '+last.reps+' · '+dateLabel(last.date)+'</small>':'')+'</span>'+(favorite(x)?icon('star',16):''),'exerciseRow '+(x.name===exercise?'chosen':''),x.name)
 }).join('')+(list.length>gymLimit?btn('gymMore','Show more','outline gap'):'')+(!list.length?empty('dumbbell','No exercises match',btn('gymNew','Create your own','soft')):'')+'</div>'
}
function gymDetail(x){
 if(!x)return ''
 const list=gymHistory(x),last=list[0],best=Math.max(...list.map(s=>s.kg),0)
 const days=[...new Set(list.map(s=>s.date))],daily=days.map(d=>list.filter(s=>s.date===d))
 const unit=gymMetric==='Reps'?'reps':'kg'
 const points=daily.map((l,i)=>({id:l[0].id,d:days[i],v:gymMetric==='Reps'?gymReps(l):gymMetric==='Volume'?rounded(gymVol(l)):Math.max(...l.map(x=>x.kg))})).reverse().filter(p=>gymRange==='All time'||p.d>=shift(day(),1-parseInt(gymRange)))
 const delta=points.length>1?rounded(points.at(-1).v-points[0].v):null
 return '<div class="row"><small class="gymKicker">'+esc(x.muscle)+' · '+esc(x.gear)+'</small><div class="flex">'+(x.kind||x.legacy?ib('gymNew:'+x.id,'pencil','Edit exercise'): '')+ib('gymStar:'+x.id,'star',favorite(x)?'Remove favorite':'Add favorite',favorite(x)?'starred':'')+'</div></div><h2>'+esc(x.name)+'</h2>'+
 (x.other?.length?'<p>Also works '+esc(x.other.join(', ').toLowerCase())+'</p>':'')+
 (x.folder||x.photo?'<div class="gymDemo">'+gymPhoto(x)+(x.folder?gymPhoto(x,1):'')+'</div>':'')+
 btn('gymAdd:'+x.id,icon('plus',18)+'Log sets','primary logSets')+(last?liftCompare(list):'')+
 (last?'<div class="gymNumbers"><div><small>Best lift</small><strong>'+best+' kg</strong></div><div><small>Most reps</small><strong>'+Math.max(...list.map(s=>s.reps))+' reps</strong></div><div><small>Days logged</small><strong>'+days.length+'</strong></div></div>'+
 '<div class="row gymTrend"><h2>Progress</h2><select aria-label="Progress period" id="gymRange">'+['30 days','90 days','All time'].map(t=>'<option '+(gymRange===t?'selected':'')+'>'+t+'</option>').join('')+'</select></div>'+tabs('gymMetric',['Weight','Reps','Volume'],gymMetric)+
 '<p>'+({Weight:'Heaviest lift per day',Volume:'Total kg lifted per day · weight × sets × reps',Reps:'Total reps per day'})[gymMetric]+(delta==null?'':'<br><b>'+(delta>0?'+':'')+delta+' '+unit+' since '+fmt(points[0].d)+'</b>')+'</p>'+
 (points.length?liftChart(points,unit):'<p>No entries in this period.</p>')+
 liftRecords(list)+title('Workout history')+liftHistory(list,true):
 '<div class="firstSet">'+icon('trending-up',24)+'<div><b>Track your first session</b><p>Log a set to see your personal records and progress in weight, reps and volume.</p></div></div>')
}
function gymPage(){
 indexGym()
 const f=gymFilters
 let top=liftTabs()
 if(tab==='My lifts')return top+myLifts()
 if(tab==='Progress')return top+liftReport()
 if(tab==='History'){
  let list=all('set').sort(gymOrder),recent=list.filter(x=>x.date>=shift(day(),-6))
  return top+'<section class="card gap">'+title('Last 7 days')+'<div class="gymNumbers"><div><small>Training days</small><strong>'+new Set(recent.map(x=>x.date)).size+'</strong></div><div><small>Sets</small><strong>'+sum(recent,x=>x.sets)+'</strong></div><div><small>Volume</small><strong>'+rounded(gymVol(recent))+' kg</strong></div></div>'+title('All workouts',btn('go:Training','Programs','soft'))+blank('Grouped by date and workout name. Use Organize to separate exercises or rename a workout.')+(list.length?liftHistory(list):empty('dumbbell','No workouts yet',btn('fitness:Workouts','Browse exercises','soft')))+'</section>'
 }
 return top+'<div class="gymLayout gap"><section class="card gymLibrary" id="gymLibrary">'+title('Exercise library',btn('gymNew',icon('plus',16)+'Custom','soft','Add custom exercise'))+
 '<input id="gymSearch" aria-label="Search exercises" type="search" placeholder="Search exercises or muscles" value="'+esc(f.search)+'">'+
 '<details class="filterShelf"'+(f.region!=='All'||f.muscle!=='All muscles'||f.gear!=='All equipment'||f.view!=='All exercises'?' open':'')+'><summary>'+icon('list-filter',17)+'Exercise filters</summary>'+
 '<div class="gymRegions">'+['All',...Object.keys(regions)].map(t=>btn('gymRegion:'+t,t,f.region===t?'selected':'')).join('')+'</div>'+
 '<div class="gymSelects">'+select('Muscle','gymMuscle',['All muscles',...(['All','Full body'].includes(f.region)?muscles:regions[f.region])],f.muscle)+select('Equipment','gymGear',['All equipment',...equipment],f.gear)+select('Show','gymView',['All exercises','Favorites','Logged','Custom'],f.view)+'</div></details><div id="gymResults">'+gymResults()+'</div><small class="sourceLine">Catalog and photos from <a target="_blank" rel="noreferrer" href="https://github.com/yuhonas/free-exercise-db">Free Exercise DB</a></small></section>'+
 '<section id="gymDetail" class="card gymDetail">'+gymDetail(chosenMotion())+'</section></div>'
}
function matchGym(){
 const matches=gymList()
 if(matches.length&&!matches.some(x=>x.name===exercise)){
  exercise=matches[0].name
  if($('#gymDetail'))$('#gymDetail').innerHTML=gymDetail(matches[0])
 }
}
function gymPaint(){
 const results=$('#gymResults')
 if(results)results.innerHTML=gymResults()
}
function gymSelect(x,scroll=true){
 exercise=x.name
 if(tab!=='Workouts'){tab='Workouts';render()}
 else{
  const area=$('.exerciseScroll'),pos=area?.scrollTop||0
  gymPaint();$('#gymDetail').innerHTML=gymDetail(x)
  if($('.exerciseScroll'))$('.exerciseScroll').scrollTop=pos
 }
 if(scroll)$('#gymDetail')?.scrollIntoView?.({block:'start'})
}
function customMovement(x){
 const start=x?.name||gymFilters.search
 const target=muscles.includes(x?.muscle)?x.muscle:muscles.includes(gymFilters.muscle)?gymFilters.muscle:regions[gymFilters.region]?.[0]||'Full body'
 dialog(x?'Edit exercise':'Custom exercise',field('Exercise name','name',start,'text','required autofocus maxlength=90')+
 group(select('Main muscle','muscle',muscles,target),select('Equipment','gear',equipment,x?.gear||'Other'))+
 '<label>Exercise photo (optional)<input type="file" id="customPic" accept="image/jpeg,image/png,image/webp"></label><p>JPG, PNG or WebP up to 16 MB. Only you can see your custom exercises.</p>'+(x?.photo?gymPhoto(x)+check('removePic','Remove photo',false):''),v=>{
  if(gymIndex.some(y=>y!==x&&gymName(y.name)===gymName(v.name))){toast('That exercise is already in your library.');return false}
  const input=$('#customPic'),pic=input.files[0],save=modal.querySelector('button[type=submit]')
  const saveMotion=photo=>{
   if(!modal.open||input!==$('#customPic'))return
   let item={id:x?.kind?x.id:uid(),kind:'movement',name:v.name,muscle:v.muscle,gear:v.gear,photo}
   const updated=x&&x.name!==v.name?[...gymHistory(x),...favorite(x)?[favorite(x)]:[]].map(s=>({...s,name:v.name})):[]
   gymReset();exercise=v.name;tab='Workouts';modal.close();change(item,...updated);toast('Exercise saved');$('#gymDetail')?.scrollIntoView?.({block:'nearest'})
  }
  save.disabled=true
  if(pic)resizePhoto(pic,true).then(saveMotion).catch(e=>{save.disabled=false;toast(e.message)})
  else saveMotion(v.removePic?'':x?.photo||'')
  return false
 },'Save exercise',x?.kind&&!gymHistory(x).length?x.id:'')
}
function setFields(i,s){
 return '<div class="group setRow">'+field('Weight (kg)','kg'+i,s.kg??'','number','required min=0 step=0.01 max=2000 inputmode="decimal"')+field('Reps','reps'+i,s.reps??'','number','required min=1 max=10000 inputmode="numeric"')+field('Sets','sets'+i,s.sets||1,'number','required min=1 max=100 inputmode="numeric"')+(i?ib('gymDrop','minus','Remove row'):'')+'</div>'
}
let nextSet=0
function logMovement(x,s){
 const last=gymHistory(x)[0],best=Math.max(0,...gymHistory(x).map(a=>a.kg))
 const label=s?s.session:page==='Training'?find(prefs().program).name:''
 nextSet=1
 dialog(s?'Edit entry':'Log sets','<h2>'+esc(x.name)+'</h2>'+(last?'<p>Last time · '+last.kg+' kg × '+last.reps+' reps · '+dateLabel(last.date)+'</p>':'')+field('Date','date',s?.date||day(),'date','required max="'+day()+'"')+liftSessionField(label)+'<div id="setGroup">'+setFields(0,s||last||{kg:x.gear==='Bodyweight'?0:''})+'</div>'+(s?'':btn('gymRow',icon('plus',16)+'Add another weight or rep count','link'))+'<p>For bodyweight sets, enter 0 kg or just the extra weight.</p>'+field('Notes (optional)','note',s?.note,'text','maxlength=250 placeholder="Grip, technique, effort…"'),v=>{
  const rows=Object.keys(v).filter(k=>/^kg\d+$/.test(k)).map((k,i)=>({kind:'set',id:s?.id||uid(),name:x.name,date:v.date,session:v.session||'',at:s?.at||Date.now()+i,kg:+v[k],reps:+v['reps'+k.slice(2)],sets:+v['sets'+k.slice(2)],note:v.note}))
  if(!rows.length||v.date>day())return false
  if(!s&&prefs().autoRest)restUntil=Date.now()+1000*(prefs().rest||90)
  exercise=x.name;change(...rows);restClock();toast(!s&&last&&rows.some(r=>r.kg>best)?'New weight record!':'Saved · '+sum(rows,r=>r.sets)+' sets')
 },s?'Update entry':'Save sets',s?.id)
}
function gymReset(){gymFilters={region:'All',muscle:'All muscles',gear:'All equipment',search:'',view:'All exercises'};gymLimit=18}
function gymAction(a,id,b){
 if(['gymOlder','gymDivide','gymAllTime','gymGroup','gymBreakdown'].includes(a))return liftAction(a,id)
 const x=gymIndex.find(x=>x.id===id)
 if(a==='gymQuick'){liftFilter='';liftFocus=gymName(x.name);liftPeriod='All time';gymMetric='Reps';tab='Progress';render();$('.liftGrid')?.scrollIntoView?.({block:'start'});return}
 if(a==='gymInspect')return inspectLift(id)
 if(a==='gymNew')customMovement(x)
 if(a==='gymChoose')gymSelect(x)
 if(a==='gymPast'){gymReset();gymSelect(gymIndex.find(x=>gymName(x.name)===gymName(find(id).name)))}
 if(a==='gymAdd')logMovement(x||chosenMotion())
 if(a==='gymEdit')logMovement(gymIndex.find(x=>gymName(x.name)===gymName(find(id).name)),find(id))
 if(a==='gymStar'){let f=favorite(x);change(f?remove(f.id):{id:uid(),kind:'favorite',name:x.name});toast(f?'Removed from favorites':'Saved to favorites')}
 if(a==='gymMetric'){gymMetric=id;if(tab==='Progress')return render();$('#gymDetail').innerHTML=gymDetail(chosenMotion())}
 if(a==='gymRegion'){gymFilters.region=id;gymFilters.muscle='All muscles';gymLimit=18;matchGym();render()}
 if(a==='gymClear'){gymReset();render()}
 if(a==='gymMore'){let pos=$('.exerciseScroll').scrollTop;gymLimit+=30;gymPaint();$('.exerciseScroll').scrollTop=pos}
 if(a==='gymDrop')b.closest('.setRow').remove()
 if(a==='gymRow'){
  if($$('.setRow').length>=20)return toast('Save these sets before adding more.')
  const [kg,reps]=$$('.setRow').at(-1).querySelectorAll('input')
  $('#setGroup').insertAdjacentHTML('beforeend',setFields(nextSet++,{kg:kg.value,reps:reps.value}))
  $$('.setRow').at(-1).querySelector('input').focus()
 }
}
document.addEventListener('input',e=>{if(e.target.id==='gymSearch'){gymFilters.search=e.target.value;gymLimit=18;matchGym();gymPaint()}})
document.addEventListener('change',e=>{
 const k={gymMuscle:'muscle',gymGear:'gear',gymView:'view'}[e.target.name]
 if(k){gymFilters[k]=e.target.value;gymLimit=18;matchGym();gymPaint()}
 if(e.target.id==='gymRange'){gymRange=e.target.value;$('#gymDetail').innerHTML=gymDetail(chosenMotion())}
})


// A session is a day and an optional label. Older entries remain untouched.
const liftTabs=()=>'<div class="liftTabs"><div class="tabs">'+['My lifts','Workouts','Progress','History','Body weight'].map(t=>btn('fitness:'+t,t==='Workouts'?'Library':t,t===tab?'on':'')).join('')+'</div></div>'
let liftPeriod='30 days',liftGroup='Muscle',liftFilter='',liftFocus='',liftHistoryLimit=12
function liftBuckets(rows,key){
 const map=new Map()
 for(const row of rows){
  const k=key(row)
  if(!map.has(k))map.set(k,[])
  map.get(k).push(row)
 }
 return [...map.values()]
}
const liftSessionKey=s=>s.date+'|'+gymName(s.session||'')
const liftSets=rows=>sum(rows,s=>s.sets)
const liftByName=rows=>liftBuckets(rows,s=>gymName(s.name))
const liftSessions=rows=>liftBuckets(rows,liftSessionKey)
const liftBest=rows=>rows.reduce((a,b)=>a.kg>b.kg||a.kg===b.kg&&a.reps>=b.reps?a:b)
const liftWeight=x=>x.kg?x.kg+' kg':'BW'
const liftText=x=>liftWeight(x)+' × '+x.reps
const liftNumber=n=>rounded(n).toLocaleString('en-US',{maximumFractionDigits:2})
const liftMoves=()=>new Map(gymIndex.map(x=>[gymName(x.name),x]))
const liftDate=d=>fmt(d,{day:'numeric',month:'short',year:'numeric'})
function liftSplit(m){
 if(['Chest','Shoulders','Triceps'].includes(m))return 'Push'
 if(['Lats','Middle back','Traps','Biceps','Forearms'].includes(m))return 'Pull'
 if(regions['Lower body'].includes(m))return 'Legs'
 if(regions.Core.includes(m))return 'Core'
 return m
}
function liftLabel(rows,moves){
 if(rows[0].session)return rows[0].session
 const tags=[...new Set(rows.map(r=>liftSplit(moves.get(gymName(r.name))?.muscle||'Uncategorized')))]
 return tags.length<=2?tags.join(' + '):'Mixed workout'
}
function liftCompare(rows){
 const [a,b]=liftSessions(rows)
 if(!a)return ''
 const top=liftBest(a),prev=b&&liftBest(b)
 const kg=prev?rounded(top.kg-prev.kg):0,reps=prev?top.reps-prev.reps:0
 const diff=kg||reps
 const result=!prev?'First session':!diff?'Same top set':(diff>0?'+':'')+diff+(kg?' kg':Math.abs(reps)===1?' rep':' reps')
 return '<div class="liftCompare"><div><small>Previous best set</small><b>'+(prev?liftText(prev):'—')+'</b><small>'+(prev?liftDate(prev.date):'No earlier log')+'</small></div><div><small>Latest best set</small><b>'+liftText(top)+'</b><small>'+liftDate(top.date)+'</small></div><span class="liftBadge">'+esc(result)+'</span></div>'
}
function liftRecords(rows){
 const best=liftBuckets(rows,s=>s.reps).map(liftBest).sort((a,b)=>a.reps-b.reps)
 return '<details class="liftRecords"><summary>Best weight by rep count</summary>'+best.map(s=>listRow(s.reps+' reps',liftDate(s.date),'<b>'+liftWeight(s)+'</b>')).join('')+'</details>'
}
function liftHistory(rows,one=false){
 const moves=liftMoves(),groups=liftSessions(rows)
 const list=groups.slice(0,one?10:liftHistoryLimit)
 return '<div class="liftHistory">'+list.map((session,i)=>{
 const r=session[0],items=liftByName(session)
 return '<details '+(i===0?'open':'')+'><summary><span><small>'+esc(liftDate(r.date))+'</small><b>'+esc(one?r.session||'Workout':liftLabel(session,moves))+'</b></span><span class="liftTotals"><b>'+liftSets(session)+' sets</b><small>'+liftNumber(gymVol(session))+' kg</small></span></summary>'+
 (!one?'<div class="liftManage"><small>'+items.length+' exercise'+(items.length===1?'':'s')+' · '+gymReps(session)+' reps</small>'+btn('gymDivide:'+r.id,'Organize','soft')+'</div>':'')+
 items.map(group=>{
 const x=group[0],motion=moves.get(gymName(x.name))
 return '<div class="liftMove">'+(one?'':btn('gymPast:'+x.id,esc(x.name)+icon('chevron-right',16),'link')+'<small>'+esc(motion?.muscle)+' · '+liftNumber(gymVol(group))+' kg total</small>')+
 [...group].reverse().map(s=>'<div class="liftEntry"><span>'+s.sets+' × '+s.reps+' reps</span><b>'+liftWeight(s)+'</b>'+ib('gymEdit:'+s.id,'pencil','Edit set')+(s.note?'<small>'+esc(s.note)+'</small>':'')+'</div>').join('')+'</div>'
 }).join('')+'</details>'
 }).join('')+(groups.length>list.length?(one?btn('fitness:History','Full history','link'):btn('gymOlder','Show older workouts','outline gap')):'')+'</div>'
}
function liftSessionField(value=''){
 const names=[...new Set(['Push','Pull','Legs','Upper body','Lower body','Core','Full body',...all('program').map(p=>p.name),...all('set').sort(gymOrder).map(s=>s.session).filter(Boolean)])]
 return field('Workout name (optional)','session',value,'text','maxlength=60 list="liftNames" placeholder="Push, Upper A, Evening…"')+'<datalist id="liftNames">'+names.slice(0,60).map(n=>'<option value="'+esc(n)+'"></option>').join('')+'</datalist>'
}
function liftOrganize(id){
 const x=find(id),rows=all('set').filter(s=>liftSessionKey(s)===liftSessionKey(x)).sort(gymOrder)
 const groups=liftByName(rows)
 dialog('Organize · '+liftDate(x.date),liftSessionField(x.session)+blank('Select exercises to move. The same date and name group them together. Leave the name blank for automatic grouping. Edit an individual row to move just those sets.')+
 '<div class="liftChecks">'+groups.map((g,i)=>check('pick'+i,esc(g[0].name)+' · '+liftSets(g)+' sets',true)).join('')+'</div>',v=>{
 const chosen=groups.filter((g,i)=>v['pick'+i]).flat()
 if(!chosen.length){toast('Choose at least one exercise.');return false}
 change(...chosen.map(s=>({...s,session:v.session})))
 },'Save workout')
}
function liftReport(){
 const moves=liftMoves(),days=parseInt(liftPeriod),start=days?shift(day(),1-days):''
 const allRows=all('set').filter(r=>r.date<=day()).sort(gymOrder),rows=allRows.filter(r=>r.date>=start)
 const prev=days?allRows.filter(r=>r.date<start&&r.date>=shift(start,-days)):[]
 const by=(s)=>{
  const m=moves.get(gymName(s.name))?.muscle||'Uncategorized'
  return liftGroup==='Muscle'?m:liftGroup==='Split'?liftSplit(m):s.session||'Unlabeled'
 }
 const groups=liftBuckets(rows,by).sort((a,b)=>liftSets(b)-liftSets(a))
 if(!groups.some(g=>by(g[0])===liftFilter))liftFilter=''
 const filtered=liftFilter?rows.filter(s=>by(s)===liftFilter):rows
 const lifts=liftByName(filtered)
 const selected=lifts.find(g=>gymName(g[0].name)===liftFocus)||lifts[0]
 const metric=(label,fn,unit='')=>{
 const n=rounded(fn(rows)),p=rounded(fn(prev)),d=rounded(n-p)
 return '<div><small>'+label+'</small><strong>'+liftNumber(n)+unit+'</strong><small>'+(days?(d>0?'+':'')+liftNumber(d)+unit+' vs prior '+days+'d':'All time')+'</small></div>'
 }
 const head='<section class="card gap">'+title('Training overview','<select id="liftPeriod" aria-label="Training period">'+['7 days','30 days','90 days','All time'].map(t=>'<option '+(liftPeriod===t?'selected':'')+'>'+t+'</option>').join('')+'</select>')+
 '<div class="liftStats">'+metric('Workouts',x=>liftSessions(x).length)+metric('Sets',liftSets)+metric('Reps',gymReps)+metric('Volume',gymVol,' kg')+'</div></section>'
 if(!selected)return head+'<section class="card gap">'+empty('dumbbell',allRows.length?'No workouts in this period':'Log your first lift',btn(allRows.length?'gymAllTime':'fitness:Workouts',allRows.length?'Show all time':'Choose exercise','soft'))+'</section>'
 const total=liftSets(rows)
 const bars=title('Set distribution','<small>'+total+' sets</small>')+tabs('gymGroup',['Muscle','Split','Workout'],liftGroup)+
 '<p>'+({Muscle:'Each set counts once, under its primary muscle.',Split:'Push, pull, legs and core are estimated from the primary muscle.',Workout:'Based on the workout names you assign in History.'})[liftGroup]+' Select a bar to filter lifts.</p>'+
 groups.map(g=>{
 const label=by(g[0]),n=liftSets(g),pct=100*n/total
 return btn('gymBreakdown:'+g[0].id,'<span>'+esc(label)+'</span><b>'+n+' · '+Math.round(pct)+'%</b><i><em style="width:'+pct+'%"></em></i>','liftBar '+(liftFilter===label?'selected':''))
 }).join('')+(liftFilter?btn('gymBreakdown','Clear filter','link'):'')
 const exercise=selected[0],x=moves.get(gymName(exercise.name)),history=gymHistory(x)
 const unit=gymMetric==='Reps'?'reps':'kg'
 const points=liftSessions(selected).reverse().map(g=>({id:g[0].id,session:g[0].session,d:g[0].date,v:gymMetric==='Reps'?gymReps(g):gymMetric==='Volume'?rounded(gymVol(g)):liftBest(g).kg}))
 const trend=title('Lift progress',btn('gymPast:'+exercise.id,'Exercise details','soft'))+
 '<label>Exercise'+(liftFilter?' · '+esc(liftFilter):'')+'<select id="liftExercise">'+lifts.map(g=>'<option value="'+esc(g[0].id)+'" '+(g===selected?'selected':'')+'>'+esc(g[0].name)+'</option>').join('')+'</select></label>'+
 liftCompare(selected)+tabs('gymMetric',['Weight','Reps','Volume'],gymMetric)+
 '<p>'+({Weight:'Heaviest weight',Volume:'Total recorded weight × reps × sets',Reps:'Total reps'})[gymMetric]+' per workout · '+points.length+' logged</p>'+
 (points.length>1?liftChart(points,unit):blank('Log this exercise in another workout to see a trend.'))+
 listRow('All-time best set',liftDate(liftBest(history).date),'<b>'+liftText(liftBest(history))+'</b>')+
 liftRecords(history)+btn('gymAdd:'+x.id,icon('plus',17)+'Log sets','primary logSets')
 return head+'<div class="liftGrid gap"><section class="card">'+trend+'</section><section class="card">'+bars+'</section></div><p>Best set means highest weight, then most reps. BW means no added weight. Volume includes logged weight only.</p>'
}
function liftAction(a,id){
 if(a==='gymDivide')return liftOrganize(id)
 if(a==='gymOlder')liftHistoryLimit+=12
 if(a==='gymGroup'){liftFilter='';liftGroup=id}
 if(a==='gymAllTime')liftPeriod='All time'
 if(a==='gymBreakdown'){
 const s=id&&find(id),m=s&&liftMoves().get(gymName(s.name))?.muscle
 const label=!s?'':liftGroup==='Muscle'?m:liftGroup==='Split'?liftSplit(m):s.session||'Unlabeled'
 liftFilter=label===liftFilter?'':label
 }
 render()
}
document.addEventListener('change',e=>{
 if(e.target.id==='liftInspect'&&e.target.value){inspectLift(e.target.value);e.target.value=''}
 if(e.target.id==='liftExercise'){liftFocus=gymName(find(e.target.value).name);render()}
 if(e.target.id==='liftPeriod'){liftPeriod=e.target.value;render()}
})
function liftChart(points,unit){
 const values=points.map(p=>p.v),hi=Math.max(...values),lo=Math.min(...values)
 const plot=points.map((p,i)=>({x:points.length===1?250:24+452*i/(points.length-1),y:hi===lo?85:148-126*(p.v-lo)/(hi-lo)}))
 const label=(p)=>liftDate(p.d)+(p.session?' · '+p.session:'')+' · '+liftNumber(p.v)+' '+unit
 return '<div class="liftChart"><div class="row"><small>High · '+liftNumber(hi)+' '+unit+'</small><small>Low · '+liftNumber(lo)+' '+unit+'</small></div><div class="liftScroll"><div style="min-width:'+Math.max(250,points.length*42)+'px">'+
 '<svg viewBox="0 0 500 170" preserveAspectRatio="none" aria-hidden="true"><path d="M0 22H500M0 85H500M0 148H500" stroke="var(--line)"/><polyline fill="none" stroke="var(--purple)" stroke-width="3" vector-effect="non-scaling-stroke" points="'+plot.map(p=>p.x+','+p.y).join(' ')+'"/></svg>'+
 plot.map(({x,y},i)=>'<button type="button" class="liftDot" style="left:'+x/5+'%;top:'+y+'px" data-action="gymInspect:'+esc(points[i].id)+'" aria-label="'+esc(label(points[i]))+'" title="'+esc(label(points[i]))+'"></button>').join('')+
 '</div></div><div class="row"><small>'+fmt(points[0].d)+'</small><small>'+fmt(points.at(-1).d)+'</small></div>'+
 '<label>Workout details<select aria-label="View a workout" id="liftInspect"><option value="">Tap a point or select a date</option>'+[...points].reverse().map(p=>'<option value="'+esc(p.id)+'">'+esc(label(p))+'</option>').join('')+'</select></label></div>'
}
function inspectLift(id){
 const row=find(id)
 if(!row.name)return
 const rows=gymHistory(row).filter(s=>tab==='Progress'?liftSessionKey(s)===liftSessionKey(row):s.date===row.date)
 dialog(liftDate(row.date),'<h2>'+esc(row.name)+'</h2>'+metrics([['Sets',liftSets(rows)],['Reps',gymReps(rows)],['Volume',liftNumber(gymVol(rows))+' kg']])+liftSessions(rows).map(group=>'<h3>'+esc(group[0].session||'Workout')+'</h3>'+[...group].reverse().map(s=>listRow(liftWeight(s)+' · '+s.sets+' × '+s.reps+' reps',s.note||'')).join('')).join(''))
}
