// Sample prices per kg of edible ingredients, in the user's selected currency.
// Cooked weights use cooked prices. Seasonings, packaging and utilities are outside the estimate.
const mpRates={tortilla:6,raisin:6,whitebean:3,oats:1.6,milk:1.2,yogurt:3.5,banana:1.8,apple:2.5,berry:10,date:8,almond:14,pb:7,chia:10,honey:9,cocoa:18,egg:6,bread:3.5,feta:10,cheddar:10,avo:7,oil:10,tomato:3,onion:1.6,pepper:4,carrot:1.5,spinach:7,cucumber:2.4,potato:1.6,sweet:3,broccoli:4,zucchini:3,mushroom:6,lemon:5,garlic:9,chickpea:3,lentil:2,beans:3,tofu:6,quinoa:3,couscous:3,pasta:2,chicken:10,salmon:25,tuna:15,beef:13,tahini:9,corn:3,walnut:13,orange:2.5}
const mpDiet=['All foods','Vegetarian','Vegan','Fish but no meat']
const mpTimes=['Any time','15 min','30 min','45 min','60 min']
const mpPref=()=>({currency:'EUR',budget:55,diet:mpDiet[0],time:mpTimes[0],exclude:[],avoid:[],favorites:true,prices:{},...find('kitchenPrefs')})
const mpRate=(key,p)=>p.prices[key]??mpRates[key]
const mpMoney=(n,p)=>new Intl.NumberFormat('en',{style:'currency',currency:p.currency}).format(n/100)
const mpPrice=(m,p)=>sum(m.amounts,([k,g])=>mpRate(k,p)*g/10)
const mpWeek=()=>kitchenWeek().flatMap(mealPlans)
const mpCost=(rows,p)=>Math.round(sum(rows,x=>mpPrice(mealFor(x.recipe),p)*x.servings))
const mpWeekLabel=days=>fmt(days[0],{month:'short',day:'numeric'})+' – '+fmt(days[6],{month:'short',day:'numeric'})
const mpTargets=d=>goalNumbers(find('nutritionPrefs'),d)
function mpSummary(shop=false){
 const p=mpPref(),list=mpWeek(),cost=mpCost(list,p),t=mpTargets(foodDay()),left=Math.round(p.budget*100)-cost
 return '<section class="mpSummary"><div><small>Estimated ingredients · '+mpWeekLabel(kitchenWeek())+'</small><h2>'+mpMoney(cost,p)+' <small>/ '+mpMoney(p.budget*100,p)+'</small></h2><progress max="'+p.budget+'" value="'+Math.min(p.budget,cost/100)+'"></progress><small>'+mpMoney(Math.abs(left),p)+(left<0?' over budget':' remaining')+' · '+esc(p.diet)+'</small></div><div>'+
 (shop?'':(t?'<small>'+esc(find('nutritionPrefs').goal)+' · '+t.kcal+' kcal · '+t.protein+' g protein / day</small>':''))+
 strip(btn('mealAuto',shop?'Budget & preferences':'Generate week','primary'),shop?'':btn('mealGoals',t?'Edit goals':'Set goals','outline'))+'</div></section><small class="mpFine">Sample prices per kg, editable in preferences. Estimates exclude seasonings, package sizes and waste.</small>'
}
function mpAllow(m,p){
 if(p.avoid.includes(m.id)||m.amounts.some(([k])=>p.exclude.includes(k)))return false
 if(p.diet==='Vegetarian'&&!m.diet||p.diet==='Vegan'&&m.diet!=='Vegan'||p.diet==='Fish but no meat'&&m.amounts.some(([k])=>['beef','chicken'].includes(k)))return false
 return p.time==='Any time'||m.total<=parseInt(p.time)
}
function mpSetup(p=mpPref(),replace=false){
 const ds=kitchenWeek(),target=mpTargets(foodDay()),keys=Object.keys(mealIngredients).sort((a,b)=>mealIngredients[a].localeCompare(mealIngredients[b]))
 const body='<div id="mpSettings"><p>'+mpWeekLabel(ds)+' · One person · Four meals a day</p>'+
 (target?'<div class="mealStore">'+esc(find('nutritionPrefs').goal)+' · '+target.kcal+' kcal and '+target.protein+' g protein per day</div>':'<p>Set your calorie and protein goals to generate meals. You can save preferences first.</p>'+btn('mealGoals','Set goals','soft'))+
 group(field('Weekly budget','budget',p.budget,'number','required min="0.01" max="1000000" step="0.01"'),select('Currency','currency',['EUR','USD','GBP','TND','CAD','MAD','CHF'],p.currency))+
 group(select('Food preference','diet',mpDiet,p.diet),select('Max time per dish','time',mpTimes,p.time))+
 '<details><summary>Exclude ingredients</summary><p>Recipes with any checked ingredient are skipped. Check labels and seasonings separately for allergies.</p><div class="mpChecks">'+keys.map(k=>check('skip_'+k,esc(mealIngredients[k]),p.exclude.includes(k))).join('')+'</div></details>'+
 '<details><summary>Skip specific recipes</summary><div class="mpChecks">'+mealList.map(m=>check('avoid_'+m.id,esc(m.name),p.avoid.includes(m.id))).join('')+'</div></details>'+
 '<details><summary>Adjust grocery prices · per kg</summary><p>Sample prices per kilogram, using the listed cooked or raw weight. Eggs assume 20 large eggs per kg. Enter 0 for pantry supplies. Currency changes the label only. Enter local prices if you switch currency.</p><div class="mpChecks">'+keys.map(k=>field(esc(mealIngredients[k]),'price_'+k,mpRate(k,p),'number','required min="0" max="100000" step="0.01"')).join('')+'</div></details>'+
 check('favor','Prefer my favorite recipes',p.favorites)+check('replace','Replace existing unlogged meals',replace)+
 '<small>Estimates use editable sample prices, excluding packaging, waste and seasonings. By default only empty slots are filled. Logged meals stay in place. The budget includes meals already planned for this week.</small><div class="mpHint" role="status" id="mpHint"></div>'+
 btn('mealSavePrefs','Save preferences only','link')+'</div>'
 const read=()=>{
  const f=new FormData(modal.querySelector('form'))
  return {id:'kitchenPrefs',kind:'kitchenPrefs',budget:Number(f.get('budget')),currency:f.get('currency'),diet:f.get('diet'),time:f.get('time'),exclude:keys.filter(k=>f.has('skip_'+k)),avoid:mealList.filter(m=>f.has('avoid_'+m.id)).map(m=>m.id),prices:Object.fromEntries(keys.map(k=>[k,Number(f.get('price_'+k))])),favorites:f.has('favor')}
 }
 dialog('Plan my week',body,v=>{
  if(!target){change(read());mealGoals();return false}
  mpPreview(read(),!!v.replace,ds);return false
 },target?'Preview week':'Save & set goals')
 const form=modal.querySelector('form')
 form.querySelector('[data-action=mealSavePrefs]').onclick=e=>{
  e.stopPropagation()
  if(form.reportValidity()){change(read());modal.close();toast('Meal preferences saved')}
 }
 form.addEventListener('invalid',e=>{const el=e.target.closest('details');if(el)el.open=true},true)
 form.oninput=()=>{
  const rules=read(),ok=mealList.filter(m=>mpAllow(m,rules))
  $('#mpHint').textContent=kitchenSlots.map(slot=>slot+' · '+ok.filter(m=>m.type===slot).length).join('   ')
 }
 form.oninput()
}
function mpRows(rows,p){
 return rows.reduce((r,x)=>{
  const m=mealFor(x.recipe)
  r.energy+=m.nutrients[0]*x.servings;r.protein+=m.nutrients[1]*x.servings;r.cost+=mpPrice(m,p)*x.servings
  return r
 },{energy:0,protein:0,cost:0})
}
function mpOptions(m,p){
 const fav=p.favorites&&mealPrefs(m).saved,price=mpPrice(m,p)
 return [.5,1,1.5,2,2.5,3].filter(n=>!m.amounts.some(([k,g])=>k==='egg'&&!Number.isInteger(n*g/50))).map(n=>({
  recipe:m.id,servings:n,slot:m.type,energy:n*m.nutrients[0],protein:n*m.nutrients[1],cost:price*n,penalty:Math.abs(1-n)*.45-(fav?1.6:0)
 }))
}
function mpError(energy,protein,t){
 const a=Math.abs(energy-t.kcal)/t.kcal,b=(protein-t.protein)/t.protein
 return 100*a+Math.max(0,a-.05)*300+Math.abs(b)*(b<0?90:22)+Math.max(0,-b-.05)*180
}
// Keep fixed meals intact. Sample complete days, then compare price and variety
// only among options close to the best nutrition match for that day.
function mpBuild(ds,p,replace,original){
 const pool=mealList.filter(m=>mpAllow(m,p)),fixed=original.filter(x=>!replace||find('ate_'+x.id).id)
 const days=[],uses={},limit=p.budget*100
 for(const d of ds){
  const keep=fixed.filter(x=>x.date===d),base=mpRows(keep,p),t=mpTargets(d)||mpTargets(foodDay())
  const slots=kitchenSlots.filter(slot=>!keep.some(x=>x.slot===slot))
  const groups=slots.map(slot=>pool.filter(m=>m.type===slot).flatMap(m=>mpOptions(m,p)))
  if(groups.some(g=>!g.length))return {error:'No eligible '+slots[groups.findIndex(g=>!g.length)].toLowerCase()+' recipes. Increase the time limit or adjust your exclusions.'}
  const picks=[],tries=groups.length?Math.min(32000,groups.reduce((n,g)=>n*g.length,1)):1
  let best=Infinity
  for(let i=0;i<tries;i++){
   let energy=base.energy,protein=base.protein,cost=base.cost,penalty=0,ix=i
   const opts=[]
   for(const g of groups){
    const v=g[tries===32000?Math.floor(Math.random()*g.length):ix%g.length]
    ix=Math.floor(ix/g.length)
    opts.push(v);energy+=v.energy;protein+=v.protein;cost+=v.cost;penalty+=v.penalty
   }
   const error=mpError(energy,protein,t)
   best=Math.min(best,error)
   if(error<=best+12)picks.push({opts,cost,energy,protein,error,penalty})
  }
  const choices=picks.filter(x=>x.error<=best+9)
  days.push({d,t,keep,choices,min:Math.min(...choices.map(x=>x.cost))})
 }
 let spent=0,reserve=sum(days,x=>x.min)
 const rows=[],added=[]
 for(const [idx,d] of days.entries()){
  reserve-=d.min
  const room=Math.max(d.min,limit-spent-reserve)
  const share=(limit-spent)/(days.length-idx)
  let score=Infinity,winner
  for(const x of d.choices){
   if(x.cost>room+.001)continue
   const repeat=sum(x.opts,v=>(uses[v.recipe]||0)*2.8)
   const value=x.error+x.penalty+repeat+Math.max(0,x.cost-share)/50+Math.random()*1.5
   if(value<score){score=value;winner=x}
  }
  spent+=winner.cost
  rows.push(...d.keep)
  for(const v of winner.opts){
   uses[v.recipe]=(uses[v.recipe]||0)+1
   const x={kind:'mealPlan',id:uid(),date:d.d,slot:v.slot,recipe:v.recipe,servings:v.servings}
   added.push(x);rows.push(x)
  }
 }
 return {rows,added,deleted:original.filter(x=>!fixed.includes(x)),fixed}
}
function mpPreview(p,replace,ds){
 const original=mpWeek(),fingerprint=JSON.stringify(original)
 const plan=mpBuild(ds,p,replace,original)
 if(plan.error){$('#mpHint').textContent=plan.error;return}
 if(!plan.added.length){$('#mpHint').textContent='No empty slots. Choose replacement above or swap an individual meal.';return}
 const total=mpCost(plan.rows,p),over=total>Math.round(p.budget*100),target=mpTargets(foodDay())
 const conflicts=plan.fixed.filter(x=>!mpAllow(mealFor(x.recipe),p))
 const review=ds.map(d=>{
  const meals=plan.rows.filter(x=>x.date===d).sort((a,b)=>kitchenSlots.indexOf(a.slot)-kitchenSlots.indexOf(b.slot))
  const n=mpRows(meals,p),t=mpTargets(d)||mpTargets(foodDay())
  const off=Math.abs(n.energy-t.kcal)>t.kcal*.05||n.protein<t.protein*.95
  return {off,html:'<details><summary>'+fmt(d,{weekday:'short'})+' · '+Math.round(n.energy)+' kcal · '+mealRound(n.protein)+' g · '+mpMoney(n.cost,p)+(off?' ⚠':'')+'</summary>'+meals.map(x=>'<p>'+esc(x.slot)+' · '+mealFor(x.recipe).name+' × '+x.servings+(plan.fixed.includes(x)?' (kept)':'')+'</p>').join('')+'</details>'}
 })
 dialog('Review your week','<div id="mpSettings"><div class="mealStore"><b>'+mpWeekLabel(ds)+' · '+mpMoney(total,p)+' / '+mpMoney(p.budget*100,p)+'</b><p>Daily goal · '+target.kcal+' kcal · '+target.protein+' g protein</p><p>'+plan.added.length+' new · '+plan.fixed.length+' kept · '+plan.deleted.length+' replaced</p></div>'+
 (over?'<p role="alert">This estimate exceeds your budget by '+mpMoney(total-p.budget*100,p)+'. Try another mix, adjust prices or change your filters.</p>':'')+
 (conflicts.length?'<p>Kept meals outside your preferences · '+conflicts.map(x=>mealFor(x.recipe).name).join(', ')+'</p>':'')+
 (review.some(x=>x.off)?'<small>⚠ Calories differ by over 5% or protein falls below 95% of the target. Check those days before saving.</small>':'')+
 strip(btn('mpBack','Preferences','link'),btn('mpShuffle','Try another mix','soft'))+review.map(x=>x.html).join('')+'</div>',()=>{
  if(fingerprint!==JSON.stringify(mpWeek())||plan.deleted.some(x=>find('ate_'+x.id).id)){toast('The week changed. Preview again.');return false}
  change(p,...plan.deleted.map(x=>remove(x.id)),...plan.added)
  kitchenView='Week';render();toast('Plan saved · Shopping list updated')
 },over?'Accept over-budget plan':'Use this plan')
 $('[data-action=mpBack]').onclick=()=>mpSetup(p,replace)
 $('[data-action=mpShuffle]').onclick=()=>mpPreview(p,replace,ds)
}
function mpSwap(x){
 if(!x.id||find('ate_'+x.id).id)return
 const p=mpPref(),allRows=mpWeek().filter(y=>y.id!==x.id),base=mpRows(allRows.filter(y=>y.date===x.date),p),t=mpTargets(x.date)||mpRows([x,...allRows.filter(y=>y.date===x.date)],p)
 const target=t.kcal?t:{kcal:t.energy,protein:Math.max(t.protein,1)}
 const cost=mpCost(allRows,p)
 const rank=v=>mpError(base.energy+v.energy,base.protein+v.protein,target)+v.penalty+Math.max(0,cost+v.cost-p.budget*100)/20
 const choices=mealList.filter(m=>m.type===x.slot&&m.id!==x.recipe&&mpAllow(m,p)).map(m=>mpOptions(m,p).sort((a,b)=>rank(a)-rank(b))[0]).sort((a,b)=>rank(a)-rank(b))
 dialog('Swap '+x.slot.toLowerCase(),'<div id="mpSettings"><small>'+esc(dateLabel(x.date))+' · Replace '+mealFor(x.recipe).name+'</small><p>Ranked by daily goals and weekly budget. Select a replacement to update the shopping list.</p>'+
 (choices.map((v,i)=>'<div class="mpChoice">'+dishPic(mealFor(v.recipe))+'<div><b>'+mealFor(v.recipe).name+' × '+v.servings+'</b><small>Day · '+Math.round(base.energy+v.energy)+' kcal · '+mealRound(base.protein+v.protein)+' g protein</small><small>Week · '+mpMoney(cost+v.cost,p)+(cost+v.cost>p.budget*100?' · Over budget':'')+'</small>'+btn('mpUse:'+i,'Choose','soft')+'</div></div>').join('')||blank('No other matching dishes. Adjust preferences or choose a different meal manually.'))+'</div>')
 $('#mpSettings').onclick=e=>{
  const action=e.target.closest('button')?.dataset.action
  if(!action?.startsWith('mpUse:'))return
  const v=choices[Number(action.split(':')[1])]
  if(find('ate_'+x.id).id||JSON.stringify(find(x.id))!==JSON.stringify(x)){modal.close();toast('That meal changed. Please reopen.');return}
  change({...x,recipe:v.recipe,servings:v.servings});modal.close();toast('Swapped · Shopping list updated')
 }
}
