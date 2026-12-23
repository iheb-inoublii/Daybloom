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

const call=(user,op,body={})=>request(user,null,{op,...body},'community')
const list=async user=>(await call(user,'gardens')).json()
for(const user of ['Anna','Bob','Cat']){
 db.prepare('INSERT INTO circle_people VALUES(?,?,?)').run(hash(user),user,Date.now())
 assert.equal((await call(user,'card',{garden:{i:0}})).status,200)
}
const play=()=>call('Anna','playdate',{game:2,visitor:0,host:0,label:'Bob'})
assert.deepEqual(await list('Anna'),[])
assert.equal((await play()).status,403)
db.prepare("INSERT INTO circle_edges VALUES(?,?,?,'active','duo')").run(...['Anna','Bob'].map(hash).sort(),hash('Anna'))
assert.equal((await play()).status,200)
assert.equal((await list('Bob'))[0].replay,2)
assert.deepEqual(await list('Cat'),[])
db.prepare("UPDATE garden_playdates SET sent=0").run()
assert.equal((await list('Bob'))[0].replay,null)
await call('Bob','card',{garden:null})
assert.deepEqual(await list('Anna'),[])
assert.equal((await play()).status,403)
await call('Bob','card',{garden:{i:0}})
db.prepare("UPDATE circle_edges SET state='blocked'").run()
assert.deepEqual(await list('Anna'),[])
assert.equal((await play()).status,403)
