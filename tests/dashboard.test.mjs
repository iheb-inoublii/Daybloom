import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import worker from '../dist/server/index.js'
const db=new DatabaseSync(':memory:')
for(const f of fs.readdirSync('drizzle').sort())db.exec(fs.readFileSync('drizzle/'+f,'utf8'))
const env={DB:{prepare:q=>({bind:(...args)=>({all:()=>({results:db.prepare(q).all(...args)}),run:()=>({meta:db.prepare(q).run(...args)})})}),batch:rows=>rows.forEach(x=>x.run())}}
const request=(user,path,init)=>worker.fetch(new Request('https://day.test'+path,{...init,headers:{'origin':'https://day.test',...init?.headers,...user?{'oai-authenticated-user-id':user}:{}}}),env)
assert.equal((await request('','/api/data')).status,401)
assert.equal((await request('','/api/room')).status,401)
const sleep=()=>new Promise(r=>setTimeout(r,45))
async function device(user){
 const element={contains(){return false},focus(){},showModal(){},close(){},querySelector(){return this},addEventListener(){}}
 const events={},context=vm.createContext({queueMicrotask,URLSearchParams,structuredClone,crypto,atob,btoa,TextEncoder,location:{protocol:'https:',pathname:'/'},console,window:{scrollTo(){},addEventListener(){}},sessionStorage:{getItem(){},setItem(){},removeItem(){}},document:{querySelector(){return element},addEventListener(ev,cb){events[ev]??=cb}},AbortSignal,fetch:(p,init)=>request(user,p,init),setInterval(){},clearTimeout(){},setTimeout(){},localStorage:{},assert})
 let html=await(await request(user,'/')).text()
 let script=html.split(/<script [^>]+>/)[1].split('</script>')[0]
 vm.runInContext(script,context)
 await sleep()
 return {run:s=>vm.runInContext(s,context),click:action=>events.click({target:{closest(){return {dataset:{action}}}}}),element}
}
const {run,click,element}=await device('a')
assert(element.innerHTML.includes('Create my profile'))
await click('setup')
run("draftSubmit({name:'Anna',examples:'on'})")
await sleep()
run("assert.equal(miniApps.length,8);assert.ok(today3().includes('Daily quests'));assert.ok(dashboard().includes('miniPins'));assert.ok(!dashboard().includes('dbTiles'));assert.ok(bloomHome().includes('dbTiles'));assert.equal(new Set([...miniApps,miniPersonal].flatMap(x=>x.pages)).size,25);for(const name in nav)assert.ok(name==='My day'||miniFor(name),name);assert.equal((miniNav(true).match(/<button/g)||[]).length,5);assert.equal(dbGerman.length,6);assert.ok(dbSummary('hello world. Hello again.').includes('world'))")
for(const [action,word] of Object.entries({dbRecap:'weekly recap',dbTools:'My day',dbTarget:'Daily study goal',dbCalendar:'Google Calendar',dbLevels:'starter decks',dbHeat:'Mastery map',dbTalk:'conversation',dbStudy:'Study assistant',dbPrivacy:'Sharing',dbClub:'This week together',dbLeague:'Global study league',dbRead:'Key sentences',dbWelcome:'Getting started'})){
 await click(action==='dbRead'?'dbRead:german':action)
 assert(element.innerHTML.includes(word),action+' '+element.innerHTML.slice(0,120))
}
run("assert.ok(garden().includes('dbWear'));assert.ok(dbPetStyle(0,12,2).includes('path'));assert.ok(dbShare({}).garden===null);assert.ok(dbShare({}).activity===null)")
await click('dbDeck:4')
run("assert.equal(cards(data.starterDE4).length,6)")
console.log('PASS 4.0 mini apps, dashboard, weekly review, planner, goals, garden, study, German, social and visibility controls')
