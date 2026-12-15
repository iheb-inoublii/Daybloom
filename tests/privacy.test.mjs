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
import {createECDH,hkdfSync,createDecipheriv,randomBytes,createHash} from 'node:crypto'
env.VAPID_JWK=JSON.stringify(await crypto.subtle.exportKey('jwk',(await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify'])).privateKey))
let packet
globalThis.fetch=async (url,o)=>{packet=o;return new Response('',{status:201})}
const key=u=>createHash('sha256').update(u).digest('hex')
const post=async(u,path,b)=>{let r=await request(u,'/api/'+path,{method:'POST',headers:{'X-Daybloom':key(u),'Content-Type':'application/json'},body:JSON.stringify(b)});if(!r.ok)throw Error(await r.text());return r.json()}
for(const u of ['a','b'])db.prepare('INSERT INTO circle_people VALUES(?,?,?)').run(key(u),'user'+u,Date.now())
db.prepare('INSERT INTO circle_edges VALUES(?,?,?,?,?)').run(...[key('a'),key('b')].sort(),key('a'),'active','chat')
for(const u of ['c','d'])db.prepare('INSERT INTO circle_people VALUES(?,?,?)').run(key(u),'user'+u,Date.now())
db.prepare('INSERT INTO circle_edges VALUES(?,?,?,?,?)').run(...[key('a'),key('c')].sort(),key('a'),'active','other')
const week='2026-12-14'
await post('a','community',{op:'card',league:true,publicWeek:week,publicMinutes:123,presence:'Invisible',garden:{i:2,total:100},activity:{week,tasks:7}})
const directory=async u=>post(u,'community',{op:'directory'}),league=async()=>post('c','community',{op:'league',week})
assert.equal((await directory('b'))[0].activity.tasks,7)
assert.equal((await directory('d')).length,0)
assert.deepEqual(await league(),[{label:'usera',minutes:123}])
const get=async u=>(await request(u,'/api/friends/chat',{headers:{'X-Daybloom':key(u)}})).json()
assert.equal((await get('b')).contacts[0].online,false)
await post('a','community',{op:'card'})
assert.equal((await directory('b'))[0].garden,undefined)
assert.equal((await league()).length,0)
await post('a','friends/chat',{op:'send',thread:'chat',label:'userb',text:'hello',clientId:crypto.randomUUID()})
const seq=(await get('b')).messages[0].seq
for(let i=0;i<12;i++)await post('a','friends/chat',{op:'messageAction',action:'edit',thread:'chat',label:'userb',seq,text:'text '+i})
const history=(await get('b')).messages[0].info.history
assert.equal(history.length,10)
assert.equal(history.at(-1),'text 10')
console.log('PASS garden and league privacy, opt-out, invisible status, 10-version edit history')
