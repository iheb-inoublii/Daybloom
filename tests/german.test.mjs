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

const turn={topic:'IT interview',level:'B1',target:'',turns:['Was machen Sie?','Ich arbeiten.']}
assert.equal((await (await call('Anna','germanTurn',turn)).json()).fallback,'setup')
env.CF_AI_ACCOUNT_ID='a'.repeat(32)
env.CF_AI_TOKEN='test-only'
const now=Date.now();Date.now=()=>now
let n=0
globalThis.fetch=async (url,init)=>{
 n++
 assert.equal(url,'https://api.cloudflare.com/client/v4/accounts/'+env.CF_AI_ACCOUNT_ID+'/ai/v1/chat/completions')
 assert.equal(init.headers.Authorization,'Bearer test-only')
 const b=JSON.parse(init.body)
 assert.equal(b.messages.at(-1).role,'user')
 assert.equal(b.model,'@cf/google/gemma-4-26b-a4b-it')
 if(n===2)return new Response('',{status:429})
 if(n===3)return Response.json({})
 return Response.json({choices:[{message:{content:JSON.stringify({reply:'Wo?',correction:'Ich arbeite.',natural:'Ich bin berufstätig.',grammar:'Use arbeite.',why:'Formal.',pronunciation:'Stress AR.',issue:'verbs',extra:'test-only'})}}]})
}
assert.equal((await call('Anna','germanTurn',{...turn,turns:['invalid']})).status,400)
const r=await (await call('Anna','germanTurn',turn)).json()
assert.equal(r.coach.correction,'Ich arbeite.')
assert.equal(r.coach.extra,undefined)
assert.equal((await (await call('Anna','germanTurn',turn)).json()).fallback,'limit')
assert.equal((await (await call('Anna','germanTurn',turn)).json()).fallback,'busy')
for(let i=0;i<6;i++)await call('Anna','germanTurn',turn)
assert.equal(n,8)
