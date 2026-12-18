let kitchenView='Recipes',kitchenDate='',kitchenFoods
const kitchenSlots=['Breakfast','Lunch','Dinner','Snack']
const kitchenTabs=['Recipes','Week','Shopping','Diary']
const foodDay=()=>kitchenDate||day()
const mealFor=id=>mealList.find(m=>m.id===id)
const mealPlans=d=>all('mealPlan').filter(x=>x.date===d).sort((a,b)=>kitchenSlots.indexOf(a.slot)-kitchenSlots.indexOf(b.slot))
const eaten=d=>all('foodEntry').filter(x=>x.date===d)
const mealRound=n=>Math.round(n*10)/10
function dishPic(m){
 const i=mealList.indexOf(m),x=i%4,y=Math.floor(i/4)%4
 return '<div class="dishPic" aria-hidden="true"><img loading="lazy" alt="" src="/kitchen'+(1+Math.floor(i/16))+'.jpg" style="left:'+(-x*100.8-.4)+'%;top:50%;transform:translateY(-'+(y*25+12.5)+'%)"></div>'
}
function kitchenWeek(){
 const d=foodDay(),mon=shift(d,-((new Date(d+'T12:00').getDay()+6)%7))
 return Array.from({length:7},(_,i)=>shift(mon,i))
}
function kitchenDates(week=false){
 const ds=kitchenWeek()
 return '<div class="knDates">'+btn('mealPrev','‹','outline','Previous '+(week?'week':'day'))+'<div><b>'+esc(week?fmt(ds[0],{month:'short',day:'numeric'})+' – '+fmt(ds[6],{month:'short',day:'numeric',year:'numeric'}):dateLabel(foodDay()))+'</b>'+(foodDay()===day()?'':btn('mealToday','Today','link'))+'</div>'+btn('mealNext','›','outline','Next '+(week?'week':'day'))+'</div>'
}
function kitchenHeader(){
 return '<div class="knTabs">'+kitchenTabs.map(v=>btn('mealView:'+v,v,kitchenView===v?'primary':'soft')).join('')+'</div>'
}
function mealTotals(d){
 const list=eaten(d)
 return [Math.round(sum(list,x=>x.kcal)),mealRound(sum(list,x=>x.protein))]
}
function mealWeight(d){
 return all('weight').filter(x=>x.date<=d&&x.kg>0).sort((a,b)=>b.date.localeCompare(a.date))[0]
}
const goalNames=['Maintain','Build muscle','Lose fat']
const activityNames=['Mostly sitting','Light activity','Moderate activity','Very active']
function goalNumbers(p,d){
 if(!p.goal)return null
 if(p.mode==='Manual')return {kcal:+p.energy,protein:+p.protein}
 const kg=Number((p.sync&&mealWeight(d)?.kg)||p.kg)
 if(!kg)return null
 const rest=10*kg+6.25*p.cm-5*p.age+(p.sex==='Male'?5:-161)
 const maintenance=rest*[1.2,1.375,1.55,1.725][activityNames.indexOf(p.activity)]
 const goal=goalNames.indexOf(p.goal)
 if(kg/(p.cm/100)**2<18.5||maintenance<1350||p.age<18||!Number.isFinite(maintenance))return null
 return {kg,kcal:Math.round(maintenance*[1,1.05,.95][goal]),protein:Math.round(kg*[1.4,1.6,1.6][goal]),maintenance:Math.round(maintenance)}
}
function mealGoals(manual){
 const p=find('nutritionPrefs'),w=mealWeight(day())
 manual=manual??(p.mode==='Manual')
 const foot='<small>Adult estimates only. <a target="_blank" rel="noreferrer" href="https://pubmed.ncbi.nlm.nih.gov/2305711/">Energy formula</a> · <a target="_blank" rel="noreferrer" href="https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-HealthProfessional/">Protein guidance</a>. For pregnancy, breastfeeding, an eating disorder or a medical diet, use personal guidance from your clinician.</small>'
 dialog('Nutrition goals',select('Gym goal','goal',goalNames,p.goal||goalNames[0])+(manual?
 group(field('Daily kcal','energy',p.energy||'','number','required min="1" max="20000"'),field('Protein in grams','protein',p.protein||'','number','required min="1" max="1000" step="0.1"'))+btn('mealEstimate','Estimate from weight','soft'):
 '<p>Adult estimates use the Mifflin–St Jeor formula and an activity multiplier.</p>'+
 group(field('Age','age',p.age||'','number','required min="18" max="100"'),select('Formula sex','sex',['Choose','Female','Male'],p.sex||'Choose'))+
 group(field('Height (cm)','cm',p.cm||'','number','required min="120" max="240" step="0.1"'),field('Weight (kg)','kg',p.sync&&w?w.kg:p.kg||w?.kg||'','number','required min="30" max="350" step="0.1"'))+
 check('sync',w?'Use Fitness weight · '+w.kg+' kg on '+w.date:'Use Fitness weight when available',p.sync??true)+
 select('Usual activity, including workouts','activity',activityNames,p.activity||activityNames[0])+
 '<div id="knEstimate" class="mealStore" role="status"></div><small>Activity factors 1.2 / 1.375 / 1.55 / 1.725. Maintenance uses 1.4 g protein per kg. Building uses +5% calories and fat loss −5%, both with 1.6 g/kg. These are adjustable starting assumptions.</small>'+btn('mealManual','Set my own targets','soft'))+foot,v=>{
  const record={...v,id:'nutritionPrefs',kind:'nutritionPrefs',mode:manual?'Manual':'Estimate',sync:!!v.sync}
  if(!manual&&(v.sex==='Choose'||!goalNumbers(record,day()))){toast('Use manual targets or check your details.');return false}
  change(record);toast('Targets saved')
 },'Save goals')
 if(!manual){
  const form=modal.querySelector('form')
  const refresh=()=>{
   const v=Object.fromEntries(new FormData(form)),n=goalNumbers(v,day())
   form.elements.kg.readOnly=!!(w&&v.sync)
   if(w&&v.sync)form.elements.kg.value=w.kg
   $('#knEstimate').textContent=!v.age||!v.cm||!v.kg||v.sex==='Choose'?'Enter your details to preview the daily target.':n?'About '+n.kcal+' kcal · '+n.protein+' g protein per day. Estimated maintenance '+n.maintenance+' kcal.':'Estimate unavailable. Check your details or set personal targets.'
  }
  form.oninput=refresh;refresh()
 }
}
function mealDashboard(d){
 const p=find('nutritionPrefs'),target=goalNumbers(p,d),nums=mealTotals(d)
 return '<section class="card knSummary">'+title('Daily intake',btn('mealGoals',target?'Edit goals':'Set goals','soft'))+
 '<small>'+esc(dateLabel(d))+(p.goal?' · '+esc(p.goal):'')+(target?.kg?' · '+target.kg+' kg':'')+' · Logged food only</small><div class="knStats">'+['Calories','Protein'].map((l,i)=>{
  const unit=i?' g':' kcal',limit=i?target?.protein:target?.kcal
  return '<div><small>'+l+'</small><div><strong>'+nums[i]+'</strong>'+(limit?' / '+limit:'')+unit+'</div>'+(limit?'<progress max="'+limit+'" value="'+Math.min(nums[i],limit)+'"></progress><small>'+mealRound(Math.abs(limit-nums[i]))+unit+(nums[i]>limit?' above target':' remaining')+'</small>':'')+'</div>'
 }).join('')+'</div>'+strip(btn('mealFood','+ Food search','primary'),btn('mealQuick','Quick entry','soft'),btn('mealPickLog:'+d,'Log recipe','outline'))+'</section>'
}
function kitchenPlanner(){
 return kitchenDates(true)+mpSummary()+'<small>Plan portions for the whole table. Use Log eaten to record your own share.</small><div class="knWeek">'+kitchenWeek().map(d=>{
  const plans=mealPlans(d),kcal=sum(plans,x=>mealFor(x.recipe).nutrients[0]*x.servings),protein=sum(plans,x=>mealFor(x.recipe).nutrients[1]*x.servings)
  return '<section class="card knDay">'+title(fmt(d,{weekday:'short',month:'short',day:'numeric'}),btn('mealPick:'+d,'+ Meal','soft'))+
  '<small>'+Math.round(kcal)+' kcal · '+mealRound(protein)+' g protein · '+mpMoney(mpCost(plans,mpPref()),mpPref())+'</small>'+plans.map(x=>plannedRow(x)).join('')+(!plans.length?'<p>Nothing planned yet</p>':'')+'</section>'
 }).join('')+'</div>'
}
function plannedRow(x){
 const m=mealFor(x.recipe),logged=find('ate_'+x.id)
 return '<div class="knRow"><small>'+esc(x.slot)+' · '+x.servings+' serving'+(x.servings===1?'':'s')+'</small>'+btn('mealOpen:'+m.id,m.name,'link')+
 '<div>'+btn('mealEditPlan:'+x.id,'Edit','outline')+(!logged.id?btn('mealSwap:'+x.id,'Swap','outline'):'')+(logged.id?'<small>Logged ✓</small>':x.date<=day()?btn('mealAte:'+x.id,'Log eaten','soft'):'')+'</div></div>'
}
function kitchenShop(){
 const ds=kitchenWeek(),totals=new Map(),extras=new Set()
 for(const d of ds)for(const p of mealPlans(d)){
  const m=mealFor(p.recipe)
  for(const [k,g] of m.amounts)totals.set(k,mealRound((totals.get(k)||0)+g*p.servings))
  m.season.toLowerCase().split(/, | and /).forEach(s=>extras.add(s))
 }
 const groups={'Fruit & vegetables':'banana apple berry orange avo tomato onion pepper carrot spinach cucumber potato sweet broccoli zucchini mushroom lemon garlic','Dairy, eggs & protein':'milk yogurt egg feta cheddar tofu chicken salmon tuna beef','Grains & bread':'oats bread pasta tortilla quinoa couscous'}
 const list=[...totals].map(([k,g])=>[k,mealIngredients[k],k==='egg'?Math.ceil(g/50)+' large':g+' g',Object.keys(groups).find(name=>groups[name].split(' ').includes(k))||'Pantry'])
 for(const s of extras)list.push(['s'+s.replace(/[^a-z]/g,''),s,'To taste','Seasonings'])
 const mark=k=>'shop_'+ds[0]+'_'+k
 const checked=([k,,amount])=>find(mark(k)).amount===amount
 return kitchenDates(true)+mpSummary(true)+'<section class="card">'+title('Shopping list',btn('mealView:Week','Plan meals','soft'))+
 '<p>'+list.filter(checked).length+' of '+list.length+' checked · Quantities include every planned serving. Cooked and drained weights are labeled.</p>'+
 (!list.length?blank('Add a recipe to this week to build your shopping list.'):'')+
 '<div class="knWeek">'+[...new Set(list.map(x=>x[3]))].map(group=>'<section><h3>'+group+'</h3>'+list.filter(x=>x[3]===group).sort((a,b)=>a[1].localeCompare(b[1])).map(row=>'<label class="knBuy"><input type="checkbox" data-grocery="'+mark(row[0])+'" value="'+row[2]+'" '+(checked(row)?'checked':'')+'><span>'+esc(row[1])+'</span><b>'+row[2]+(totals.has(row[0])?'<small>'+mpMoney(totals.get(row[0])*mpRate(row[0],mpPref())/10,mpPref())+'</small>':'')+'</b></label>').join('')+'</section>').join('')+'</div></section>'
}
document.addEventListener('change',e=>{
 const id=e.target.dataset?.grocery
 if(id)change(e.target.checked?{id,kind:'grocery',amount:e.target.value}:remove(id))
})
function kitchenDiary(){
 const d=foodDay(),items=eaten(d)
 return kitchenDates()+mealDashboard(d)+'<section class="card knLog">'+title('Food log')+(items.map(x=>'<div class="knRow"><b>'+esc(x.name)+'</b><small>'+esc(x.slot)+' · '+esc(x.amount)+' · '+Math.round(x.kcal)+' kcal · '+mealRound(x.protein)+' g protein</small>'+btn('mealEditFood:'+x.id,'Edit','link')+'</div>').join('')||blank('Log what you ate to start today’s total.'))+
 (mealPlans(d).length?'<h3>Planned meals</h3>'+mealPlans(d).map(plannedRow).join(''):'')+'</section>'+
 '<section class="card knLog">'+title('Week at a glance')+kitchenWeek().map(date=>{
 const [k,p]=mealTotals(date)
 return '<div class="knBuy">'+btn('mealDate:'+date,fmt(date,{weekday:'short',day:'numeric'}),'link')+'<span>'+k+' kcal</span><b>'+p+' g protein</b></div>'
 }).join('')+'</section>'
}
function mealPick(d,logging=false){
 dialog(logging?'Log recipe':'Plan a meal','<input id="knSearch" placeholder="Search recipes" type="search" aria-label="Search recipes">'+select('Meal','knSlot',kitchenSlots,'Dinner')+'<div id="knOptions"></div>')
 const input=$('#knSearch'),slot=$('[name=knSlot]'),box=$('#knOptions')
 const paint=()=>{
 const items=mealList.filter(m=>m.name.toLowerCase().includes(input.value.toLowerCase().trim())).sort((a,b)=>Number(b.type===slot.value)-Number(a.type===slot.value))
 box.innerHTML=items.map(m=>btn('knChoose:'+m.id,m.name+' · '+m.nutrients[0]+' kcal','link')).join('')||blank('No matching recipes.')
 }
 input.oninput=slot.onchange=paint;paint()
 box.onclick=e=>{const b=e.target.closest('button');if(b)mealPortion(mealFor(b.dataset.action.split(':')[1]),logging,{date:d,slot:slot.value})}
}
function mealPortion(m,log,x={},qty=1){
 const fromPlan=x.kind==='mealPlan'&&log
 const d=x.date||foodDay()
 const fallback=log&&d>day()?day():d
 dialog(log?'Log eaten':'Plan a meal','<h3>'+m.name+'</h3>'+field('Date','date',fallback,'date',log?'required max="'+day()+'"':'required')+select('Meal','slot',kitchenSlots,x.slot||m.type)+field(log?'Servings you ate':'Servings to prepare','servings',fromPlan?Math.min(x.servings,1):x.servings||qty,'number','required min="0.1" max="100" step="0.1"')+'<p id="knTotal"></p>'+
 (x.id&&!fromPlan?btn('mealDrop:'+x.id,'Remove entry','outline danger'):''),v=>{
 const servings=Number(v.servings)
 if(log&&v.date>day())return false
 const id=fromPlan?'ate_'+x.id:x.id||uid()
 if(fromPlan&&find(id).id){toast('Already logged');return}
 change({id,kind:log?'foodEntry':'mealPlan',recipe:m.id,date:v.date,slot:v.slot,servings,...log?{name:m.name,amount:servings+' servings',kcal:servings*m.nutrients[0],protein:servings*m.nutrients[1]}:{}})
 toast(log?'Diary updated':'Weekly plan saved')
 kitchenDate=v.date;if(kitchenView!=='Recipes')render()
 },log?'Log food':'Save plan')
 const el=$('[name=servings]'),show=()=>$('#knTotal').textContent=Math.round(+el.value*m.nutrients[0])+' kcal · '+mealRound(+el.value*m.nutrients[1])+' g protein'
 el.oninput=show;show()
}
function quickFood(x={},item){
 const source=item||x.source
 const d=foodDay()>day()?day():foodDay()
 dialog('Log food',field('Date','date',x.date||d,'date','required max="'+day()+'"')+select('Meal','slot',kitchenSlots,x.slot||'Snack')+
 (source?'<b>'+esc(source[0])+'</b>'+field('Edible portion (grams)','grams',x.grams||100,'number','required step="0.1" min="0.1" max="10000"')+'<p id="knTotal"></p>':field('Food','name',x.name||'','text','required maxlength="120"')+group(field('Calories (kcal)','kcal',x.kcal??'','number','required step="0.1" min="0" max="30000"'),field('Protein (g)','protein',x.protein??'','number','required step="0.1" min="0" max="1000"')))+
 (x.id?btn('mealDrop:'+x.id,'Remove entry','outline danger'):''),v=>{
 const g=+v.grams
 if(v.date>day())return false
 kitchenDate=v.date
 change({id:x.id||uid(),kind:'foodEntry',slot:v.slot,date:v.date,...source?{source,grams:g,name:source[0],amount:g+' g',kcal:g*source[1]/100,protein:g*source[2]/100}:{name:v.name,amount:'1 portion',kcal:+v.kcal,protein:+v.protein}})
 },'Save entry')
 if(source){
 const el=$('[name=grams]'),show=()=>$('#knTotal').textContent=Math.round(el.value*source[1]/100)+' kcal · '+mealRound(el.value*source[2]/100)+' g protein'
 el.oninput=show;show()
 }
}
async function kitchenSearch(){
 dialog('Find food','<p>USDA FoodData Central · SR Legacy. Choose the correct raw or cooked entry. Values shown per 100 g.</p><input type="search" id="knSearch" aria-label="Find food" placeholder="Try rice brown cooked"><div id="knOptions">Loading foods…</div>')
 const input=$('#knSearch'),box=$('#knOptions')
 try{
 if(!kitchenFoods)kitchenFoods=await (await fetch('/foods.json')).json()
 const paint=()=>{
  const parts=input.value.trim().toLowerCase().split(/\s+/)
  let choices=[]
  for(let i=0;i<kitchenFoods.length&&choices.length<50;i++){
   const [name,k,p]=kitchenFoods[i]
   if(parts.every(w=>name.toLowerCase().includes(w)))choices.push(btn('mealUSDA:'+i,esc(name)+' · '+k+' kcal · '+p+' g protein','link'))
  }
  box.innerHTML=choices.join('')||blank('No match. Use Quick entry with the package label.')
 }
 input.oninput=paint;paint()
 }catch{box.textContent='Food search unavailable. Use Quick entry.'}
}
function kitchenAction(a,id){
 if(a==='mealAuto')return mpSetup()
 if(a==='mealSwap')return mpSwap(find(id))
 const x=find(id),m=mealFor(id)
 if(a==='mealView'){kitchenView=id;render();window.scrollTo(0,0);return}
 if(a==='mealDate'||a==='mealToday'||a==='mealPrev'||a==='mealNext'){
  kitchenDate=a==='mealDate'?id:a==='mealToday'?'':shift(foodDay(),(a==='mealPrev'?-1:1)*(kitchenView==='Diary'?1:7))
  render();return
 }
 if(a==='mealGoals'||a==='mealEstimate'||a==='mealManual')return mealGoals(a==='mealGoals'?undefined:a==='mealManual')
 if(a==='mealPick'||a==='mealPickLog')return mealPick(id,a==='mealPickLog')
 if(a==='mealPlan'||a==='mealLog')return mealPortion(m,a==='mealLog',{},a==='mealLog'?1:Number($('[name=mealPortions]')?.value||1))
 if(a==='mealEditPlan'||a==='mealAte')return mealPortion(mealFor(x.recipe),a==='mealAte',x)
 if(a==='mealDrop'){change(remove(id));modal.close();return}
 if(a==='mealFood')return kitchenSearch()
 if(a==='mealUSDA')return quickFood({},kitchenFoods[+id])
 if(a==='mealQuick')return quickFood()
 if(a==='mealEditFood')return x.recipe?mealPortion(mealFor(x.recipe),true,x):quickFood(x)
}
