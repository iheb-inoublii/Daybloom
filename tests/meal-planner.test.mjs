import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const read=n=>fs.readFileSync('src/'+n,'utf8')
let seed=92
const math=Object.create(Math)
math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const records={nutritionPrefs:{goal:'Maintain',mode:'Manual',energy:2300,protein:130}}
const context={icons:{},Math:math,document:{addEventListener(){}},find:k=>records[k]||{},uid:randomUUID,sum:(xs,f)=>xs.reduce((n,x)=>n+f(x),0)}
const api=vm.runInNewContext([read('meals.js'),read('meal-planner.js'),read('nutrition.js'),read('recipes.js').replace('/*FOOD*/',()=>read('food-values.json')),';({mpPref,mpBuild,mpRows,mpAllow,mealFor,mpCost,mealIngredients,mpRates,mealList})'].join('\n'),context)
const ds=Array.from({length:7},(_,i)=>'2026-12-'+(14+i))
const p={...api.mpPref(),diet:'Vegetarian',exclude:['pb'],budget:60}
for(const k of Object.keys(api.mealIngredients))assert(Number.isFinite(api.mpRates[k]),k)
const first=api.mpBuild(ds,p,false,[])
assert.equal(first.added.length,28)
assert(first.rows.every(x=>api.mpAllow(api.mealFor(x.recipe),p)))
assert(api.mpCost(first.rows,p)<=6000)
for(const d of ds){
 const meals=first.rows.filter(x=>x.date===d)
 assert.equal(new Set(meals.map(x=>x.slot)).size,4)
 const n=api.mpRows(meals,p)
 assert(Math.abs(n.energy-2300)<115)
 assert(n.protein>=123.5)
}
const kept=first.rows[0]
records['ate_'+kept.id]={id:'ate_'+kept.id}
const replacement=api.mpBuild(ds,{...p,budget:1},true,first.rows)
assert.equal(replacement.deleted.length,27)
assert(replacement.rows.includes(kept))
assert(api.mpCost(replacement.rows,p)>100)
assert.equal(api.mpBuild(ds,p,false,first.rows).added.length,0)
const vegan=api.mpBuild(ds,{...p,diet:'Vegan'},false,[])
assert(vegan.rows.every(x=>api.mealFor(x.recipe).diet==='Vegan'))
assert(api.mpBuild(ds,{...p,exclude:Object.keys(api.mealIngredients)},false,[]).error)
console.log('PASS weekly targets, prices, exclusions, logged meals and infeasible settings')
