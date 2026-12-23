icons.utensils='<path d="M3 3v6a4 4 0 0 0 8 0V3M7 3v18M20 21V3c-4 2-5 6-5 11h5"/>'
// USDA FoodData Central SR Legacy per 100 g: kcal, protein, carbohydrate, fat, fiber, FDC ID.
const mealValues=/*FOOD*/
const mealIngredients={tortilla:'Whole wheat tortilla',raisin:'Raisins',whitebean:'Cooked white beans',oats:'Rolled oats',milk:'2% milk',yogurt:'Plain nonfat Greek yogurt',banana:'Banana',apple:'Apple',berry:'Blueberries',date:'Pitted dates',almond:'Almonds',pb:'Peanut butter',chia:'Chia seeds',honey:'Honey',cocoa:'Unsweetened cocoa',egg:'Eggs',bread:'Whole wheat bread',feta:'Feta',cheddar:'Cheddar',avo:'Avocado',oil:'Olive oil',tomato:'Tomatoes',onion:'Onion',pepper:'Red bell pepper',carrot:'Carrots',spinach:'Spinach',cucumber:'Cucumber',potato:'Potatoes',sweet:'Sweet potato',broccoli:'Broccoli',zucchini:'Zucchini',mushroom:'Mushrooms',lemon:'Lemon juice',garlic:'Garlic',chickpea:'Cooked chickpeas',lentil:'Cooked lentils',beans:'Cooked black beans',tofu:'Firm tofu',quinoa:'Cooked quinoa',couscous:'Instant couscous, dry',pasta:'Dry spaghetti',chicken:'Raw skinless chicken breast',salmon:'Raw Atlantic salmon',tuna:'Canned light tuna, drained',beef:'Raw lean ground beef (90%)',tahini:'Tahini',corn:'Cooked sweet corn',walnut:'Walnuts',orange:'Orange'}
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
const mealSources={quesadilla:'veggie-quesadillas-cilantro-yogurt-dip',greenjuice:'popeye-power-smoothie',tofudill:'tofu-egg-salad',minestra:'minestrone-soup',raisinbowl:'carrot-raisin-salad',sauce:'microwave-applesauce'}
const cookingNotes=[
 'Keep the milk at a gentle simmer. Drag a spoon across the bottom so the oats do not stick.|Take the pan off the heat while the oats are slightly loose. They thicken as they stand.',
 'Use a jar with a tight lid and leave a few centimeters of space. Stir down to the corners to moisten every flake.|After chilling, loosen thick oats with a splash of cold water. Reserve a few blueberries for the top.',
 'Cut the apple into 1 cm cubes so the pieces soften evenly. Use a wide skillet for the oats.|The fruit is ready when a fork slides in but the pieces still hold their shape. Let it cool briefly before adding yogurt.',
 'Use a wide skillet with a lid. Cut the pepper and onion into 1 cm pieces and crush the garlic. Allow room for two eggs per serving.|Before adding eggs, drag a spoon through the sauce. If liquid floods the channel, simmer uncovered a few minutes longer.',
 'Rinse spinach and pat dry. Beat the eggs until no streaks of white remain. Use a small nonstick pan for one portion.|Before folding, lift the edges with a spatula and tilt the pan so liquid egg runs underneath.',
 'Choose a ripe avocado that yields slightly when gently pressed. Wash it before cutting and keep the flesh covered until needed.|Spread avocado right to the edges of the toast. Pat wet tomato slices dry to keep the toast crisp.',
 'Wrap tofu in a clean towel and press gently. Crumble into roughly 2 cm pieces rather than a fine paste.|Let the liquid from the mushrooms evaporate before adding the tofu so the edges can brown.',
 'Use a ripe banana with a few brown spots. Grind the oats until fine to avoid a grainy batter.|Use about two tablespoons of batter per pancake. Flip once the edges look dry and bubbles on top stay open.',
 'Check even pitted dates for hard pieces. If the dates feel dry, soften them briefly in warm water and drain well.|Keep some orange juice from cutting the fruit and stir it through the yogurt for a thinner texture.',
 'Use cooked chickpeas, drained and rinsed. Stale bread works well here. Tear it into bite-sized pieces and divide between bowls.|Taste the broth before pouring. For a thicker soup, mash a few more chickpeas and stir until the broth coats the spoon.',
 'Scrub the potatoes and cut into even 2 cm cubes. Start them in cold water so the centers cook evenly.|Let excess steam escape from the drained potatoes for a minute. Fold gently to avoid crushing the cubes.',
 'Use quick-cooking couscous. Put it in a heatproof bowl with space to double in size. Check the packet water ratio first.|Separate clumps with the tines of a fork before adding vegetables. Stir the dressing in while the grains are warm.',
 'Use freshly cooked quinoa or safely chilled leftovers. Drain beans and corn well. Keep the avocado whole until serving.|If using leftovers, stir the mixture from the bottom and check it reaches 74°C throughout.',
 'For a less sharp onion flavor, soak thin slices in cold water for five minutes and drain.|If the cucumber is very watery, scoop out the soft center. Fold in feta last so it stays in chunks.',
 'Cut carrots into small, even slices so they soften at the same rate. Rinse the cooked lentils.|Check that a carrot crushes easily against the side of the pot before mashing. Add lemon off the heat.',
 'Press the drained tuna gently with a fork to remove excess liquid. Grate the cheddar for even melting.|Keep the pan at medium-low heat. If the bread browns too quickly, reduce heat and cover briefly to melt the cheese.',
 'Prepare the sauce first and refrigerate it. Use a separate cutting board for raw chicken. Cut strips to a consistent thickness.|Check the thickest strip with a thermometer. Transfer cooked pieces with clean utensils to a clean plate.',
 'Cut zucchini into thin half-moons. Use a pan wide enough to fit the slices without piling them up.|Add reserved pasta water one spoonful at a time, tossing until the feta lightly coats the strands.',
 'Drain and rinse the cooked chickpeas. Stir the tahini well in its jar before measuring.|Stop the processor to scrape down the sides. Add water by the spoonful until the hummus spreads without tearing the toast.',
 'Cut potato into 1 cm cubes. Cut broccoli into small florets and finely dice the peeled stem to use with the potato.|Once the milk is hot, avoid boiling. Add finely grated cheddar a handful at a time off the heat.',
 'Preheat fully. Dry the potato cubes and leave space between them. Cut broccoli florets to similar sizes.|Set salmon skin-side down. Test the center of the thickest part. If the vegetables need longer, remove the cooked fish first.',
 'Slice carrots thinner than zucchini so they cook together. Prepare couscous in a separate heatproof bowl.|If the pan starts to dry out, add a spoonful of hot water and scrape up the browned bits. Check the thickest piece of chicken.',
 'Dice onion and tomatoes separately. Set a large pot of water on the stove for the pasta.|Let the sauce bubble gently with the lid slightly ajar. Crush soft tomatoes with the back of a wooden spoon.',
 'Choose peppers that sit flat when halved. Remove seeds and pale ribs. Set them in a shallow baking dish.|Fill each cavity loosely without compressing the grains. Check the center of the filling with a thermometer.',
 'Press tofu dry, then cut into 2 cm cubes. Cut broccoli into small florets and carrot into thin strips.|Let the tofu sit undisturbed for two minutes at a time before turning. Thin the sauce if it catches on the pan.',
 'Cut sweet potato into 2 cm cubes. Drain and rinse cooked chickpeas before adding.|Check a cube with a fork. If still firm, continue simmering with a splash of water before adding the chickpeas.',
 'Slice mushrooms evenly and pat dry. Whisk yogurt in a separate bowl until smooth.|Let the pasta water cool slightly before whisking it gradually into the yogurt to reduce curdling.',
 'Drain beans and corn. Cut tomatoes into small pieces. Use a heavy pot with room to stir.|If the chili looks thin, mash a spoonful of beans against the side and simmer uncovered for another few minutes.',
 'Prepare cucumber before handling raw fish. Keep the dressed vegetables chilled until serving.|Use clean utensils to remove the fish from the pan. Check for bones as you flake it.',
 'Use separate boards for vegetables and chicken. Preheat the oven and use a large rimmed tray.|Keep the chicken in a single layer. Check the thickest strips and any vegetables exposed to chicken juices reach 74°C.',
 'Choose similar-sized sweet potatoes and prick them several times with a fork. Place on a lined tray to catch juices.|The potato is ready when a knife slides easily to the center. Open carefully to let steam escape before filling.',
 'Slice potato about 3 mm thick. Use a lidded nonstick skillet so the potato steams evenly.|Before pouring in the eggs, check that the potato is tender and let excess water evaporate.',
 'Grate the carrot finely so it blends into the sauce. Rinse and drain cooked lentils.|Crush a spoonful of lentils to bind the sauce. Use a little pasta water if it is too thick to toss.',
 'Drain tuna and separate it into large flakes. Slice garlic thinly and rinse the spinach.|Keep garlic pale to avoid bitterness. Fold in tuna gently and remove from the heat before adding lemon.',
 'Check dates for pits. Soften very dry dates in warm water for five minutes and drain them thoroughly.|Press a small amount between two fingers. If it crumbles, pulse again with a teaspoon of water.',
 'Peel and slice banana. Wash and drain fresh berries. Start with the liquid ingredients closest to the blades.|Pause the blender before scraping down any yogurt. Add a little cold water if the blades stop circulating the fruit.',
 'Trim carrot ends and cut the carrots into sticks of similar length. Stir separated tahini before measuring.|The tahini may thicken at first. Continue whisking in cold water one teaspoon at a time until smooth.',
 'Choose a crisp apple and cut the rounds about 5 mm thick. Remove any remaining seeds.|Pair slices of a similar size and press the walnuts gently into the peanut butter so they stay in place.',
 'Choose a covered container with room to stir. Break up lumps in the cocoa with a dry spoon.|After chilling, stir from the bottom. If it is very firm, loosen with a teaspoon of water before adding banana.',
 'Pat the cooked chickpeas thoroughly dry. Remove loose skins and use a rimmed baking tray.|Start checking a few minutes early. Pull out a chickpea and let it cool to test the crunch before removing the tray.',
 'Cut the ends from the orange and stand it upright on a clean board. Slice away the peel and white pith.|Collect the juice in a clean bowl, remove seeds and stir the juice into the yogurt for extra flavor.',
 'Use a ripe banana. Stir peanut butter until smooth before measuring so the shake blends evenly.|Blend in short pulses at first. Stop and scrape down the sides before the final blend.'
]
function kitchenSteps(m){
 const extra=cookingNotes[mealList.indexOf(m)]
 if(!extra)return m.steps
 const [prep,tip]=extra.split('|')
 return [prep,...m.steps.slice(0,-1),tip,m.steps.at(-1)]
}
function recipePage(){
 return kitchenHeader()+(kitchenView==='Week'?kitchenPlanner():kitchenView==='Shopping'?kitchenShop():kitchenView==='Diary'?kitchenDiary():recipeLibrary())
}
function recipeLibrary(){
 return '<section class="card kitchen">'+title('Find recipes',btn('mealAuto','Generate week','soft'))+
 '<small>AI illustrations · Nutrition per serving</small><div class="mealFilters"><label>Search<input id="mealSearch" type="search" value="'+esc(mealFilters.mealSearch)+'" placeholder="Dish or ingredient"></label>'+
 select('Meal','mealWhen',['All meals','Breakfast','Lunch','Dinner','Snack'],mealFilters.mealWhen)+select('Preference','mealDiet',['Any preference','Favorites','Vegetarian','Vegan','25 g+ protein','8 g+ fiber'],mealFilters.mealDiet)+select('Total time','mealTime',['Any time','15 min','30 min','45 min'],mealFilters.mealTime)+'</div>'+
 btn('mealReset','Clear filters','link')+'<details><summary>Storage & dietary notes</summary><small>Refrigerate promptly at 4°C or colder. Check ingredients and product labels for allergens and dietary needs.</small></details></section><div id="mealResults">'+mealCards()+'</div>'
}
function mealCards(){
 const {mealWhen:w,mealDiet:d,mealTime:t,mealSearch:q}=mealFilters
 const list=mealList.filter(m=>(w==='All meals'||m.type===w)&&(t==='Any time'||m.total<=parseInt(t))&&
 (d==='Any preference'||d==='Favorites'&&mealPrefs(m).saved||d==='Vegetarian'&&m.diet||d==='Vegan'&&m.diet===d||d==='25 g+ protein'&&m.nutrients[1]>=25||d==='8 g+ fiber'&&m.nutrients[4]>=8)&&
 [m.name,m.season,...m.amounts.map(([k])=>mealIngredients[k])].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
 return '<p>'+list.length+(list.length===1?' recipe':' recipes')+'</p><div class="mealGrid">'+list.map(m=>'<article class="card mealCard">'+dishPic(m)+'<div class="row heading"><small>'+m.type+(m.diet?' · '+m.diet:'')+'</small>'+btn('mealFav:'+m.id,mealPrefs(m).saved?'★':'☆','soft',mealPrefs(m).saved?'Remove from favorites':'Add to favorites')+'</div><h2>'+m.name+'</h2><div class="mealNumbers"><b>'+mealDuration(m.total)+'</b><span>'+m.nutrients[0]+' kcal</span><span>'+m.nutrients[1]+' g protein</span></div><small>'+mealKeep(m)+'</small>'+btn('mealOpen:'+m.id,'View recipe','outline')+'</article>').join('')+'</div>'+(list.length?'':blank('No matches. Try another meal or clear the filters.'))
}
document.addEventListener('input',e=>{
 const k=e.target.id==='mealSearch'?'mealSearch':e.target.name
 if($('#mealResults')&&Object.hasOwn(mealFilters,k)){mealFilters[k]=e.target.value;$('#mealResults').innerHTML=mealCards()}
})
function mealAction(a,id){
 if(!['mealReset','mealFav','mealNote','mealOpen'].includes(a))return kitchenAction(a,id)
 if(a==='mealReset'){for(const k in mealFilters)mealFilters[k]=k==='mealSearch'?'':$('[name='+k+']').options[0].value;render();return}
 const m=mealList.find(x=>x.id===id)
 if(!m)return
 const prev=()=>mealPrefs(m)
 const update=values=>change({...prev(),id:'recipe_'+id,kind:'recipe',...values})
 if(a==='mealFav')return update({saved:!prev().saved})
 if(a==='mealNote'){update({note:$('#mealNote').value.trim()});$('#mealSaved').textContent='Saved';return}
 dialog(m.symbol+' '+m.name,'<div id="recipeView">'+dishPic(m)+strip(btn('mealPlan:'+id,'+ Plan meal','primary'),btn('mealLog:'+id,'Log eaten','soft'))+(mealSources[id]?'<small>Adapted from <a target="_blank" rel="noreferrer" href="https://foodhero.org/recipes/'+mealSources[id]+'">OSU Food Hero</a> · Daybloom portions and ingredients</small>':'')+'<div class="mealNumbers"><b>'+mealDuration(m.total)+' total</b><span>'+m.prep+' min prep</span><span>'+mealDuration(m.cook)+' cooking / rest</span></div>'+
 '<h3>Nutrition per serving</h3><div class="mealMacros">'+m.nutrients.map((v,i)=>'<div><b>'+v+(i?' g':'')+'</b><small>'+['kcal','Protein','Carbs','Fat','Fiber'][i]+'</small></div>').join('')+'</div>'+
 '<div class="row heading"><h3>Ingredients</h3>'+select('Servings','mealPortions',['1','2','3','4','5','6','7','8'],'1')+'</div><ul id="mealAmounts"></ul><p>Season to taste · '+m.season+'. Water and optional seasonings are excluded from estimates. Multiply water quantities by your serving count.</p>'+
 '<h3>Cook along</h3><small id="mealCount">0 of '+kitchenSteps(m).length+' steps done</small><div class="mealSteps">'+kitchenSteps(m).map((s,i)=>'<label><input type="checkbox"><span><b>'+(i+1)+'. </b>'+s+'</span></label>').join('')+'</div>'+
 '<section class="mealStore"><b>'+mealKeep(m)+'</b><p>'+(m.days?'Cool promptly in shallow containers. Refrigerate at 4°C or below within 2 hours, or 1 hour above 32°C. Discard if left out longer. If reheating, reach 74°C throughout. Use the earliest limit for previously cooked ingredients.':'Prepare only what you will eat now. Discard perishables left out over 2 hours, or over 1 hour above 32°C.')+'</p></section>'+
 '<label>My cooking notes<textarea id="mealNote" rows="3" maxlength="1600" placeholder="What would you change next time?">'+esc(prev().note)+'</textarea></label><div>'+btn('mealNote:'+id,'Save notes','soft')+' <small id="mealSaved" role="status"></small></div>'+
 '<details><summary>Nutrition & food safety</summary><p>Values are estimates using edible weights from <a target="_blank" rel="noreferrer" href="https://fdc.nal.usda.gov/">USDA FoodData Central</a> SR Legacy. Brands, draining and cooking affect results. Times are approximate and larger batches may need longer. Wash produce and keep raw meat separate. Use a thermometer.</p><a target="_blank" rel="noreferrer" href="https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures">Cooking temperatures</a> · <a target="_blank" rel="noreferrer" href="https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts">Storage chart</a></details></div>')
 const scale=()=>{
  const n=Number($('[name=mealPortions]').value)
  $('#mealAmounts').innerHTML=m.amounts.map(([k,g])=>'<li><span>'+mealIngredients[k]+'</span><b>'+(k==='egg'?g*n/50+' large':g*n+' g')+'</b></li>').join('')
 }
 $('[name=mealPortions]').onchange=scale;scale()
 $('.mealSteps').onchange=()=>$('#mealCount').textContent=$$('.mealSteps input:checked').length+' of '+kitchenSteps(m).length+' steps done'
 $('#mealNote').oninput=()=>$('#mealSaved').textContent='Unsaved changes'
}
