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
for(let game=0;game<8;game++){
 await action(0,'reset');await action(0,'select',game);await action(0,'start','ar')
 let k=0
 while(current.phase!=='end'&&k++<250){
 const g=raw(),ps=g.players,spy=ps.findIndex(p=>['Mr White','Wolf'].includes(p.role))
 assert(!current.players.some(x=>x.key||x.hand||x.role))
 if(g.phase==='reveal'){await action(0,'next');continue}
 switch(g.phase){
 case 'night':
 await action(ps.findIndex(p=>p.role==='Seer'),'vote',spy)
 await action(spy,'vote',ps.findIndex(p=>p.role==='Villager'));break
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
 for(let i=0;i<4;i++)await action(i,i===3?'stop':'fill',Array.from({length:6},(_,j)=>g.letter+'اب'+(j?i:'')))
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
await action(0,'leave')
assert.equal((await action(1,'poll')).me,0)
console.log('PASS host transfer')



await action(1,'remove',1)
await action(2,'join',null,{},403)
console.log('PASS lobby removal')
db.close()
