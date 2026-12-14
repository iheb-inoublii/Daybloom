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
 return '<div class="row gymCount"><small>'+list.length+' exercises</small>'+btn('gymClear','Clear filters','link')+'</div><div class="exerciseScroll">'+list.slice(0,gymLimit).map(x=>{
  const last=gymHistory(x)[0]
  return btn('gymChoose:'+x.id,gymPhoto(x)+'<span><b>'+esc(x.name)+'</b><small>'+esc(x.muscle)+' · '+esc(x.gear)+'</small>'+(last?'<small class="liftLast">'+last.kg+' kg × '+last.reps+' · '+dateLabel(last.date)+'</small>':'')+'</span>'+(favorite(x)?icon('star',16):''),'exerciseRow '+(x.name===exercise?'chosen':''),x.name)
 }).join('')+(list.length>gymLimit?btn('gymMore','Show more','outline gap'):'')+(!list.length?empty('dumbbell','No exercises match',btn('gymNew','Create your own','soft')):'')+'</div>'
}
function logRows(list,detail=false){
 return list.map(x=>'<div class="liftLine"><div><small>'+dateLabel(x.date)+'</small>'+(detail?'':btn('gymPast:'+x.id,esc(x.name),'link'))+'<b>'+x.kg+' kg · '+x.sets+' × '+x.reps+' reps</b>'+(x.note?'<small>'+esc(x.note)+'</small>':'')+'</div><span>'+rounded(gymVol([x]))+' kg</span>'+ib('gymEdit:'+x.id,'pencil','Edit entry')+'</div>').join('')
}
function gymDetail(x){
 if(!x)return ''
 const list=gymHistory(x),last=list[0],best=Math.max(...list.map(s=>s.kg),0)
 const days=[...new Set(list.map(s=>s.date))],daily=days.map(d=>list.filter(s=>s.date===d))
 const unit=gymMetric==='Reps'?'reps':'kg'
 const points=daily.map((l,i)=>({d:days[i],v:gymMetric==='Reps'?gymReps(l):gymMetric==='Volume'?rounded(gymVol(l)):Math.max(...l.map(x=>x.kg))})).reverse().filter(p=>gymRange==='All time'||p.d>=shift(day(),1-parseInt(gymRange)))
 const delta=points.length>1?rounded(points.at(-1).v-points[0].v):null
 return (last?blank('Next target · '+last.kg+' kg × '+(last.reps+1)+' reps if comfortable. Adjust to your training plan.'):'')+'<div class="row"><small class="gymKicker">'+esc(x.muscle)+' · '+esc(x.gear)+'</small><div class="flex">'+(x.kind||x.legacy?ib('gymNew:'+x.id,'pencil','Edit exercise'): '')+ib('gymStar:'+x.id,'star',favorite(x)?'Remove favorite':'Add favorite',favorite(x)?'starred':'')+'</div></div><h2>'+esc(x.name)+'</h2>'+
 (x.other?.length?'<p>Also works '+esc(x.other.join(', ').toLowerCase())+'</p>':'')+
 (x.folder||x.photo?'<div class="gymDemo">'+gymPhoto(x)+(x.folder?gymPhoto(x,1):'')+'</div>':'')+
 btn('gymAdd:'+x.id,icon('plus',18)+'Log sets','primary logSets')+
 (last?'<div class="gymNumbers"><div><small>Best lift</small><strong>'+best+' kg</strong></div><div><small>Most reps</small><strong>'+Math.max(...list.map(s=>s.reps))+' reps</strong></div><div><small>Days logged</small><strong>'+days.length+'</strong></div></div>'+
 '<div class="row gymTrend"><h2>Progress</h2><select aria-label="Progress period" id="gymRange">'+['30 days','90 days','All time'].map(t=>'<option '+(gymRange===t?'selected':'')+'>'+t+'</option>').join('')+'</select></div>'+tabs('gymMetric',['Weight','Reps','Volume'],gymMetric)+
 '<p>'+({Weight:'Heaviest lift per day',Volume:'Total kg lifted per day · weight × sets × reps',Reps:'Total reps per day'})[gymMetric]+(delta==null?'':'<br><b>'+(delta>0?'+':'')+delta+' '+unit+' since '+fmt(points[0].d)+'</b>')+'</p>'+
 (points.length?graph(points,unit):'<p>No entries in this period.</p>')+
 title('History','<small>Total volume</small>')+logRows(list,true):
 '<div class="firstSet">'+icon('trending-up',24)+'<div><b>Track your first session</b><p>Log a set to see your personal records and progress in weight, reps and volume.</p></div></div>')
}
function gymPage(){
 indexGym()
 const f=gymFilters
 let top=tabs('fitness',['Workouts','History','Body weight'],tab)
 if(tab==='History'){
  let list=all('set').sort(gymOrder),recent=list.filter(x=>x.date>=shift(day(),-6))
  return top+'<section class="card gap">'+title('Last 7 days')+'<div class="gymNumbers"><div><small>Training days</small><strong>'+new Set(recent.map(x=>x.date)).size+'</strong></div><div><small>Sets</small><strong>'+sum(recent,x=>x.sets)+'</strong></div><div><small>Volume</small><strong>'+rounded(gymVol(recent))+' kg</strong></div></div>'+title('All workouts','<small>Total volume</small>')+(logRows(list)||empty('dumbbell','No workouts yet',btn('fitness:Workouts','Browse exercises','soft')))+'</section>'
 }
 return top+'<div class="gymLayout gap"><section class="card gymLibrary" id="gymLibrary">'+title('Exercise library',btn('gymNew',icon('plus',16)+'Custom','soft','Add custom exercise'))+
 '<div class="gymRegions">'+['All',...Object.keys(regions)].map(t=>btn('gymRegion:'+t,t,f.region===t?'selected':'')).join('')+'</div>'+
 '<input id="gymSearch" aria-label="Search exercises" type="search" placeholder="Search exercises or muscles" value="'+esc(f.search)+'">'+
 '<div class="gymSelects">'+select('Muscle','gymMuscle',['All muscles',...(['All','Full body'].includes(f.region)?muscles:regions[f.region])],f.muscle)+select('Equipment','gymGear',['All equipment',...equipment],f.gear)+select('Show','gymView',['All exercises','Favorites','Logged','Custom'],f.view)+'</div><div id="gymResults">'+gymResults()+'</div><small class="sourceLine">Catalog and photos from <a target="_blank" rel="noreferrer" href="https://github.com/yuhonas/free-exercise-db">Free Exercise DB</a></small></section>'+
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
 nextSet=1
 dialog(s?'Edit entry':'Log sets','<h2>'+esc(x.name)+'</h2>'+(last?'<p>Last time · '+last.kg+' kg × '+last.reps+' reps · '+dateLabel(last.date)+'</p>':'')+field('Date','date',s?.date||day(),'date','required max="'+day()+'"')+'<div id="setGroup">'+setFields(0,s||last||{kg:x.gear==='Bodyweight'?0:''})+'</div>'+(s?'':btn('gymRow',icon('plus',16)+'Add another weight or rep count','link'))+'<p>For bodyweight sets, enter 0 kg or just the extra weight.</p>'+field('Notes (optional)','note',s?.note,'text','maxlength=250 placeholder="Grip, technique, effort…"'),v=>{
  const rows=Object.keys(v).filter(k=>/^kg\d+$/.test(k)).map((k,i)=>({kind:'set',id:s?.id||uid(),name:x.name,date:v.date,at:s?.at||Date.now()+i,kg:+v[k],reps:+v['reps'+k.slice(2)],sets:+v['sets'+k.slice(2)],note:v.note}))
  if(!rows.length||v.date>day())return false
  if(!s&&prefs().autoRest)restUntil=Date.now()+1000*(prefs().rest||90)
  exercise=x.name;change(...rows);restClock();toast(!s&&last&&rows.some(r=>r.kg>best)?'New weight record!':'Saved · '+sum(rows,r=>r.sets)+' sets')
 },s?'Update entry':'Save sets',s?.id)
}
function gymReset(){gymFilters={region:'All',muscle:'All muscles',gear:'All equipment',search:'',view:'All exercises'};gymLimit=18}
function gymAction(a,id,b){
 const x=gymIndex.find(x=>x.id===id)
 if(a==='gymNew')customMovement(x)
 if(a==='gymChoose')gymSelect(x)
 if(a==='gymPast'){gymReset();gymSelect(gymIndex.find(x=>gymName(x.name)===gymName(find(id).name)))}
 if(a==='gymAdd')logMovement(x||chosenMotion())
 if(a==='gymEdit')logMovement(gymIndex.find(x=>gymName(x.name)===gymName(find(id).name)),find(id))
 if(a==='gymStar'){let f=favorite(x);change(f?remove(f.id):{id:uid(),kind:'favorite',name:x.name});toast(f?'Removed from favorites':'Saved to favorites')}
 if(a==='gymMetric'){gymMetric=id;$('#gymDetail').innerHTML=gymDetail(chosenMotion())}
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

