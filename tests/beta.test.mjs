import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'
const db=new DatabaseSync(':memory:')
for(const f of fs.readdirSync('drizzle').sort()){
 if(f.startsWith('0022'))db.prepare("INSERT INTO records VALUES(?,?,?)").run('Alice','legacy',JSON.stringify({id:'legacy',kind:'note',body:'prior'}))
 db.exec(fs.readFileSync('drizzle/'+f,'utf8'))
}
const files=new Map()
const env={DB:{prepare:q=>({bind:(...args)=>({all:()=>({results:db.prepare(q).all(...args)}),run:()=>({meta:db.prepare(q).run(...args)})})}),batch:rows=>rows.forEach(x=>x.run())},BUCKET:{put:(k,v)=>files.set(k,v),get:k=>({body:files.get(k)}),delete:k=>files.delete(k)}}
const hash=user=>createHash('sha256').update(user).digest('hex')
const request=(user,cursor,body,path='data')=>worker.fetch(new Request('https://day.test/api/'+path,{method:body?'POST':'GET',headers:{origin:'https://day.test','oai-authenticated-user-id':user,'X-Daybloom':hash(user),'Content-Type':'application/json',...cursor==null?{}:{'X-Record-Cursor':String(cursor)}},body:body&&JSON.stringify(body)}),env)
let res=await request('Alice')
assert.equal((await res.json())[0].body,'prior')
assert.equal(res.headers.get('X-Record-Cursor'),'0')
const note={kind:'note',id:'one',body:'A'.repeat(20000)}
res=await request('Alice',0,[note])
assert.deepEqual(await res.json(),[note])
let mark=res.headers.get('X-Record-Cursor')
assert.equal(await (await request('Alice',mark)).text(),'[]')
await request('Bob',null,[{...note,body:'private'}])
assert.equal(await (await request('Alice',mark)).text(),'[]')
res=await request('Alice',mark,[{id:'one',del:true}])
assert.deepEqual(await res.json(),[{id:'one',del:true}])
const saved=await (await request('Alice',null,{op:'copy',day:new Date().toISOString().slice(0,10)},'community')).json()
assert.equal(saved.length,2)
await request('Alice',null,saved)
assert.equal((await (await request('Alice')).json()).length,2)
assert.equal((await (await request('Bob')).json())[0].body,'private')
assert.equal((await request('Alice',null,[{id:'__proto__'}])).status,400)
assert.equal((await request('Alice',null,{op:'feedback',category:'Bug',comment:'test'},'dashboard')).status,200)
assert.equal((await request('Bob',null,{op:'stats'},'dashboard')).status,403)
db.prepare('INSERT INTO hub_owner VALUES(1,?)').run(hash('Alice'))
const stats=await (await request('Alice',null,{op:'stats'},'dashboard')).json()
assert.equal(stats.feedback[0].comment,'test')
assert.equal((await request('Bob',null,{op:'resolve',id:stats.feedback[0].id},'dashboard')).status,403)
console.log('PASS migration, changes and deletion sync, account isolation, backup recovery, report permissions')
// A payload regression test with interleaved accounts, not a capacity estimate.
let fullBytes=0,idleBytes=0,editBytes=0
await Promise.all(Array.from({length:50},async(_,i)=>{
 const owner='test'+i
 const deck=Array.from({length:60},(_,n)=>({kind:'note',id:'n'+n,body:owner+' '.repeat(400)}))
 const res=await request(owner,null,deck),cursor=res.headers.get('X-Record-Cursor')
 const full=await res.text()
 assert.deepEqual(JSON.parse(full).map(x=>x.body),deck.map(x=>x.body))
 fullBytes+=Buffer.byteLength(full)
 const none=await (await request(owner,cursor)).text()
 assert.equal(none,'[]')
 idleBytes+=Buffer.byteLength(none)
 const edit=await (await request(owner,cursor,[{id:'n1',kind:'note',body:owner}])).text()
 assert.deepEqual(JSON.parse(edit),[{id:'n1',kind:'note',body:owner}])
 editBytes+=Buffer.byteLength(edit)
}))
console.log('PASS 50 test accounts, 60 notes each, JSON bytes',{fullBytes,idleBytes,editBytes})

