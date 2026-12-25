import fs from 'node:fs'

import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import worker from '../dist/server/index.js'
const db=new DatabaseSync(':memory:')
for(const f of fs.readdirSync('drizzle'))db.exec(fs.readFileSync('drizzle/'+f,'utf8'))
const env={DB:{prepare:q=>({bind:(...args)=>({all:()=>({results:db.prepare(q).all(...args)}),run:()=>({meta:db.prepare(q).run(...args)})})}),batch:rows=>rows.forEach(x=>x.run())}}
const request=(user,path,init)=>worker.fetch(new Request('https://day.test'+path,{...init,headers:{'origin':'https://day.test',...init?.headers,...user?{'oai-authenticated-user-id':user}:{}}}),env)
assert.equal((await request('','/api/data')).status,401)
assert.equal((await request('','/api/room')).status,401)

import {createHash} from 'node:crypto'
let current
async function action(i,move,value,other={},status=200){
 const user='Player'+i
 const r=await request(user,'/api/community',{method:'POST',headers:{'Content-Type':'application/json','X-Daybloom':createHash('sha256').update(user).digest('hex')},body:JSON.stringify({op:'party',move,value,code:current?.code,step:current?.step,name:user,...other})})
 const v=await r.json()
 assert.equal(r.status,status,move+': '+v.error)
 if(v.code)current=v
 return v
}
const raw=()=>JSON.parse(db.prepare('select body from game_rooms where code=?').get(current.code).body)
await action(0,'create',null,{game:0})
await action(1,'poll',null,{},403)
for(let i=1;i<4;i++)await action(i,'join')
const clients=Array.from({length:5},()=>crypto.randomUUID())
async function media(i,op,options={},status=200){
 const user='Player'+i
 const res=await request(user,'/api/room',{method:'POST',
  headers:{'Content-Type':'application/json','X-Daybloom':createHash('sha256').update(user).digest('hex')},
  body:JSON.stringify({code:'GC'+current.code,client:clients[i],op,...options})})
 const out=await res.json()
 assert.equal(res.status,status,op+': '+out.error)
 return out
}
await media(4,'gameCall',{},403)
const guest=await media(1,'gameCall')
assert.equal(guest.members[0].mic,false)
assert.equal(guest.members[0].cam,false)
await media(4,'join',{alias:'Outsider'},403)
await media(1,'poll',{client:clients[4]},403)
const host=await media(0,'gameCall')
assert.equal(host.members.filter(m=>m.call).length,2)
const lock={tag:guest.me,device:'mic',value:true}
await media(1,'moderate',{...lock,tag:host.me},403)
await media(0,'moderate',lock)
await media(1,'media',{device:'mic',value:true,call:guest.members[0].call},403)
await media(0,'moderate',{...lock,value:false})
assert.equal((await media(1,'poll')).members.find(m=>m.tag===guest.me).mic,false)
assert.equal((await action(3,'poll')).callers.length,2)
console.log('PASS game membership, device ownership and host moderation')
const guestMic={device:'mic',value:true,call:guest.members[0].call}
const hostCam={device:'cam',value:true,call:host.members.find(m=>m.tag===host.me).call}
await media(1,'media',guestMic)
await media(0,'media',hostCam)
for(let game=0;game<8;game++){
 await action(0,'reset');await action(0,'select',game);await action(0,'start','ar')
 let k=0
 while(current.phase!=='end'&&k++<250){
 const g=raw(),ps=g.players,spy=ps.findIndex(p=>['Mr White','Wolf'].includes(p.role))
 assert(!current.players.some(x=>x.key||x.hand||x.role))
 if(g.phase==='reveal'){await action(0,'next');continue}
 switch(g.phase){
 case 'night':
 assert((await media(0,'poll')).members.every(m=>m.silenced==='Night'&&!m.mic&&!m.cam))
 await media(1,'media',guestMic,409)
 await media(0,'media',hostCam,409)
 await action(ps.findIndex(p=>p.role==='Seer'),'vote',spy)
 await action(spy,'vote',spy===1?0:1)
 for(const m of (await media(0,'poll')).members){
  const survived=m.tag===(spy===1?guest.me:host.me)
  assert.equal(m.silenced,survived?'':'Spectating')
  assert.equal(m.mic||m.cam,survived)
 }
 if(spy===1)await media(0,'media',hostCam,409)
 else await media(1,'media',guestMic,409)
 console.log('PASS night pause, sunrise and spectator restrictions')
 break
 case 'vote':
 for(let i=0;i<ps.length;i++)if(!ps[i].out)await action(i,'vote',i===spy?ps.findIndex((p,j)=>j!==i&&!p.out):spy)
 break
 case 'clue':
 assert(!(await action(spy,'poll')).word)
 await action(g.turn,'answer','a clue');break
 case 'last':await action(spy,'answer',g.word);break
 case 'cards':{
 const hand=ps[g.turn].hand,idx=hand.findIndex(c=>c.split(' ').some((part,i)=>part===g.top.split(' ')[i]))
 await action(g.turn,idx<0?'pass':'play',idx);break
 }
 case 'draw':assert(!(await action((g.turn+1)%4,'poll')).word);await action((g.turn+1)%4,'answer',g.word);break
 case 'table':
 for(let i=0;i<4;i++)await action(i,i===3?'stop':'fill',Array.from({length:7},(_,j)=>g.letter+'اب'+(j?i:'')))
 assert.equal(current.players[0].points[0],5);assert.equal(current.players[0].points[1],10);break
 case 'review':await action(1,'next',null,{},400);await action(0,'reject',1);await action(0,'next');break
 case 'race':assert(!current.word);await action(1,'answer',g.word);break
 case 'choice':for(let i=0;i<4;i++)await action(i,'choose',i?0:1);break
 default:throw Error(g.phase)
 }
 }
 assert.equal(current.phase,'end')
 console.log('PASS',game,current.summary)
}
await action(0,'reset')
await action(0,'select',1)
await action(0,'start',null,{cycles:11},400)
for(const talks of [0,6,1.5])await action(0,'start',null,{talks},400)
await action(0,'start',null,{cycles:2,talks:5})
const original=raw()
let lastClueTurn
function checkHandoff(){
 assert.notEqual(current.turn,lastClueTurn,'consecutive clue turns')
 assert(!('whiteLastTurn' in current))
 lastClueTurn=current.turn
}
for(const count of [4,3]){
 for(let talk=1;talk<=5;talk++){
  const turns=new Set()
  for(let i=0;i<count;i++){
   assert.equal(current.phase,'clue')
   assert.equal(current.talk,talk)
   checkHandoff()
   assert.equal(raw().word,original.word)
   assert.deepEqual(raw().players.map(p=>p.role),original.players.map(p=>p.role))
   assert(!current.players[current.turn].out)
   turns.add(current.turn)
   await action(current.turn,i?'answer':'spoken','123')
   assert.equal(current.clues.at(-1).talk,talk)
  }
  assert.equal(turns.size,count)
 }
 assert.equal(current.phase,'vote')
 const active=raw().players.flatMap((p,i)=>p.out?[]:[i])
 const target=active.find(i=>original.players[i].role===(count===4?'Insider':'Mr White'))
 for(const i of active)await action(i,'vote',i===target?active.find(j=>j!==i):target)
}
assert.equal(current.phase,'last')
await action(current.turn,'answer',original.word)
await action(0,'next')
assert.equal(current.talk,1)
assert.equal(current.round,2)
checkHandoff()
await action(0,'reset')
const whiteSeen=new Set(),roles=[]
let previousStarter
for(let replay=0;replay<2;replay++){
 await action(0,'start',null,{cycles:10})
 for(let r=1;r<=10;r++){
  const {word,players}=raw(),spy=players.findIndex(p=>p.role==='Mr White')
  assert.equal(current.round,r)
  assert(!whiteSeen.has(word))
  whiteSeen.add(word)
  assert.equal(players.filter(p=>p.role==='Mr White').length,1)
  assert(!players.some(p=>p.out))
  roles.push(spy)
  if(roles.length>=3)assert(new Set(roles.slice(-3)).size>1)
  assert.equal(current.clues.length,0)
  for(let pass=0;pass<2;pass++){
   const state=raw(),alive=state.players.flatMap((p,i)=>p.out?[]:[i])
   const privateView=await action(spy,'poll')
   assert(!privateView.word&&!privateView.whiteWords&&!privateView.whiteRoles&&!privateView.whiteOrder)
   assert.notEqual(current.turn,previousStarter)
   previousStarter=current.turn
   const turns=new Set()
   while(current.phase==='clue'){
    checkHandoff()
    assert(!turns.has(current.turn))
    turns.add(current.turn)
    await action(current.turn,'answer','123')
   }
   assert.deepEqual(turns,new Set(alive))
   assert.equal(current.clues.length,pass?7:4)
   const target=pass?spy:alive.find(i=>i!==spy)
   for(const i of alive)await action(i,'vote',i===target?alive.find(j=>j!==i):target)
   assert.equal(current.round,r)
  }
  assert.equal(current.phase,'last')
  await action(spy,'answer',r%2?word:'incorrect guess')
  assert.equal(current.phase,r===10?'end':'reveal')
  assert.equal(current.players.reduce((sum,p)=>sum+p.score,0),Math.ceil(r/2)+3*Math.floor(r/2))
  if(r<10)await action(0,'next')
 }
 await action(0,'reset')
}
console.log('PASS Mr White rounds, turn order, roles, private words, scoring and replays')
await action(0,'select',3)
await action(0,'start',null,{cycles:11},400)
await action(1,'start',null,{cycles:2},400)
const prompts=new Set()
for(const cycles of [10,2]){
 await action(0,'start',null,{cycles})
 for(let turn=0;turn<cycles*4;turn++){
  assert.equal(current.phase,'draw')
  assert.equal(current.cycles,cycles)
  assert.equal(current.turn,turn%4)
  const artist=await action(current.turn,'poll')
  assert(artist.word&&!prompts.has(artist.word))
  prompts.add(artist.word)
  const guesser=(turn+1)%4
  const view=await action(guesser,'poll')
  assert(!view.word&&!view.sketchHistory)
  await action(guesser,'answer',artist.word)
  if(turn+1<cycles*4)await action(0,'next')
 }
 assert.equal(current.phase,'end')
 await action(0,'reset')
}
console.log('PASS 48 unique draws across two games in one room')
await action(0,'select',4)
await action(0,'start','ar')
const cells=['7ana','7amza','7out','7aba9','7jar','7abacha','7addad']
await action(1,'stop',[...cells.slice(0,6),'   '],{},400)
await action(2,'fill',['7ana','حسن','','','','',''])
await action(1,'stop',cells)
assert.equal(current.phase,'review')
assert.deepEqual(current.players[1].points,[5,10,10,10,10,10,10])
assert.deepEqual(current.players[2].points,[5,10,0,0,0,0,0])
await action(0,'reject',8)
assert.equal(current.players[1].points[1],-10)
await action(0,'reset')
await action(0,'start','latin')
await action(1,'stop',cells,{},400)
await action(1,'stop',Array(7).fill(current.letter),{},400)
await action(1,'stop',Array(7).fill(current.letter+'ab'))
assert.equal(current.phase,'review')
console.log('PASS Arabic completion, scoring, moderation and strict Latin rules')
await action(0,'leave')
await media(0,'poll',{},403)
assert.equal((await media(1,'poll')).admin,true)
assert.equal((await action(1,'poll')).me,0)
console.log('PASS host transfer')



await action(1,'remove',1)
await action(2,'join',null,{},403)
console.log('PASS lobby removal')
db.close()
