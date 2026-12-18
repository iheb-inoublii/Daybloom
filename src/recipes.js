icons.utensils='<path d="M3 3v6a4 4 0 0 0 8 0V3M7 3v18M20 21V3c-4 2-5 6-5 11h5"/>'
// USDA FoodData Central SR Legacy per 100 g: kcal, protein, carbohydrate, fat, fiber, FDC ID.
const mealValues=/*FOOD*/
const mealIngredients={oats:'Rolled oats',milk:'2% milk',yogurt:'Plain nonfat Greek yogurt',banana:'Banana',apple:'Apple',berry:'Blueberries',date:'Pitted dates',almond:'Almonds',pb:'Peanut butter',chia:'Chia seeds',honey:'Honey',cocoa:'Unsweetened cocoa',egg:'Eggs',bread:'Whole wheat bread',feta:'Feta',cheddar:'Cheddar',avo:'Avocado',oil:'Olive oil',tomato:'Tomatoes',onion:'Onion',pepper:'Red bell pepper',carrot:'Carrots',spinach:'Spinach',cucumber:'Cucumber',potato:'Potatoes',sweet:'Sweet potato',broccoli:'Broccoli',zucchini:'Zucchini',mushroom:'Mushrooms',lemon:'Lemon juice',garlic:'Garlic',chickpea:'Cooked chickpeas',lentil:'Cooked lentils',beans:'Cooked black beans',tofu:'Firm tofu',quinoa:'Cooked quinoa',couscous:'Instant couscous, dry',pasta:'Dry spaghetti',chicken:'Raw skinless chicken breast',salmon:'Raw Atlantic salmon',tuna:'Canned light tuna, drained',beef:'Raw lean ground beef (90%)',tahini:'Tahini',corn:'Cooked sweet corn',walnut:'Walnuts',orange:'Orange'}
const mealList=mealText.split('\n').map(line=>{
 const [id,type,symbol,name,prep,cook,days,items,season,...steps]=line.split('|')
 const amounts=items.split(' ').map(row=>{const [,key,grams]=row.match(/^([a-z]+)(\d+)$/);return [key,+grams]})
 const nutrients=[0,1,2,3,4].map(i=>Math.round(amounts.reduce((n,[k,g])=>n+mealValues[k][i]*g/100,0)))
 const has=list=>amounts.some(([k])=>list.includes(k))
 const diet=has(['beef','chicken','salmon','tuna'])?'':has(['egg','milk','yogurt','feta','cheddar','honey'])?'Vegetarian':'Vegan'
 return {id,type,symbol,name,prep:+prep,cook:+cook,total:+prep+ +cook,days:+days,amounts,season,steps,nutrients,diet}
})
const mealPrefs=m=>find('recipe_'+m.id)
const mealFilters={mealWhen:'All meals',mealDiet:'Any preference',mealTime:'Any time',mealSearch:''}
const mealDuration=t=>t>=60?Math.floor(t/60)+' h '+(t%60?t%60+' min':''):t+' min'
const mealKeep=m=>m.days?'Refrigerate up to '+m.days+(m.days===1?' day':' days'):'Serve immediately'
function recipePage(){
 return '<section class="card kitchen">'+title('Recipe kitchen',btn('mealReset','Clear filters','soft'))+
 '<p>Choose a dish, adjust portions and check off each step as you cook.</p><div class="mealFilters"><label>Search<input id="mealSearch" type="search" value="'+esc(mealFilters.mealSearch)+'" placeholder="Find recipes"></label>'+
 select('Meal','mealWhen',['All meals','Breakfast','Lunch','Dinner','Snack'],mealFilters.mealWhen)+select('Preference','mealDiet',['Any preference','Favorites','Vegetarian','Vegan','25 g+ protein','8 g+ fiber'],mealFilters.mealDiet)+select('Total time','mealTime',['Any time','15 min','30 min','45 min'],mealFilters.mealTime)+'</div>'+
 '<small>Estimates per serving · Storage assumes prompt refrigeration at 4°C or colder. Check product labels for allergens and dietary needs.</small></section><div id="mealResults">'+mealCards()+'</div>'
}
function mealCards(){
 const {mealWhen:w,mealDiet:d,mealTime:t,mealSearch:q}=mealFilters
 const list=mealList.filter(m=>(w==='All meals'||m.type===w)&&(t==='Any time'||m.total<=parseInt(t))&&
 (d==='Any preference'||d==='Favorites'&&mealPrefs(m).saved||d==='Vegetarian'&&m.diet||d==='Vegan'&&m.diet===d||d==='25 g+ protein'&&m.nutrients[1]>=25||d==='8 g+ fiber'&&m.nutrients[4]>=8)&&
 [m.name,m.season,...m.amounts.map(([k])=>mealIngredients[k])].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
 return '<p>'+list.length+(list.length===1?' recipe':' recipes')+'</p><div class="mealGrid">'+list.map(m=>'<article class="card mealCard"><div class="row heading"><span class="mealIcon" aria-hidden="true">'+m.symbol+'</span><small>'+m.type+(m.diet?' · '+m.diet:'')+'</small>'+btn('mealFav:'+m.id,mealPrefs(m).saved?'★':'☆','soft',mealPrefs(m).saved?'Remove from favorites':'Add to favorites')+'</div><h2>'+m.name+'</h2><div class="mealNumbers"><b>'+mealDuration(m.total)+'</b><span>'+m.nutrients[0]+' kcal</span><span>'+m.nutrients[1]+' g protein</span></div><small>'+mealKeep(m)+'</small>'+btn('mealOpen:'+m.id,'View recipe','outline')+'</article>').join('')+'</div>'+(list.length?'':blank('No matches. Try another meal or clear the filters.'))
}
document.addEventListener('input',e=>{
 const k=e.target.id==='mealSearch'?'mealSearch':e.target.name
 if($('#mealResults')&&Object.hasOwn(mealFilters,k)){mealFilters[k]=e.target.value;$('#mealResults').innerHTML=mealCards()}
})
function mealAction(a,id){
 if(a==='mealReset'){for(const k in mealFilters)mealFilters[k]=k==='mealSearch'?'':$('[name='+k+']').options[0].value;render();return}
 const m=mealList.find(x=>x.id===id)
 if(!m)return
 const prev=()=>mealPrefs(m)
 const update=values=>change({...prev(),id:'recipe_'+id,kind:'recipe',...values})
 if(a==='mealFav')return update({saved:!prev().saved})
 if(a==='mealNote'){update({note:$('#mealNote').value.trim()});$('#mealSaved').textContent='Saved';return}
 dialog(m.symbol+' '+m.name,'<div id="recipeView"><div class="mealNumbers"><b>'+mealDuration(m.total)+' total</b><span>'+m.prep+' min prep</span><span>'+mealDuration(m.cook)+' cooking / rest</span></div>'+
 '<h3>Nutrition per serving</h3><div class="mealMacros">'+m.nutrients.map((v,i)=>'<div><b>'+v+(i?' g':'')+'</b><small>'+['kcal','Protein','Carbs','Fat','Fiber'][i]+'</small></div>').join('')+'</div>'+
 '<div class="row heading"><h3>Ingredients</h3>'+select('Servings','mealPortions',['1','2','3','4','5','6','7','8'],'1')+'</div><ul id="mealAmounts"></ul><p>Season to taste · '+m.season+'. Water and optional seasonings are excluded from estimates. Multiply water quantities by your serving count.</p>'+
 '<h3>Cook along</h3><small id="mealCount">0 of '+m.steps.length+' steps done</small><div class="mealSteps">'+m.steps.map((s,i)=>'<label><input type="checkbox"><span><b>'+(i+1)+'. </b>'+s+'</span></label>').join('')+'</div>'+
 '<section class="mealStore"><b>'+mealKeep(m)+'</b><p>'+(m.days?'Cool promptly in shallow containers. Refrigerate at 4°C or below within 2 hours, or 1 hour above 32°C. Discard if left out longer. If reheating, reach 74°C throughout. Use the earliest limit for previously cooked ingredients.':'Prepare only what you will eat now. Discard perishables left out over 2 hours, or over 1 hour above 32°C.')+'</p></section>'+
 '<label>My cooking notes<textarea id="mealNote" rows="3" maxlength="1600" placeholder="What would you change next time?">'+esc(prev().note)+'</textarea></label><div>'+btn('mealNote:'+id,'Save notes','soft')+' <small id="mealSaved" role="status"></small></div>'+
 '<details><summary>Nutrition & food safety</summary><p>Values are estimates using edible weights from <a target="_blank" rel="noreferrer" href="https://fdc.nal.usda.gov/">USDA FoodData Central</a> SR Legacy. Brands, draining and cooking affect results. Times are approximate and larger batches may need longer. Wash produce and keep raw meat separate. Use a thermometer.</p><a target="_blank" rel="noreferrer" href="https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures">Cooking temperatures</a> · <a target="_blank" rel="noreferrer" href="https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts">Storage chart</a></details></div>')
 const scale=()=>{
  const n=Number($('[name=mealPortions]').value)
  $('#mealAmounts').innerHTML=m.amounts.map(([k,g])=>'<li><span>'+mealIngredients[k]+'</span><b>'+(k==='egg'?g*n/50+' large':g*n+' g')+'</b></li>').join('')
 }
 $('[name=mealPortions]').onchange=scale;scale()
 $('.mealSteps').onchange=()=>$('#mealCount').textContent=$$('.mealSteps input:checked').length+' of '+m.steps.length+' steps done'
 $('#mealNote').oninput=()=>$('#mealSaved').textContent='Unsaved changes'
}
