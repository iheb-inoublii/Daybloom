import assert from 'node:assert/strict'
import fs from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'
import worker from '../dist/server/index.js'

const db=new DatabaseSync(':memory:')
for(const file of fs.readdirSync('drizzle').sort()) db.exec(fs.readFileSync('drizzle/'+file,'utf8'))
const env={DB:{prepare:q=>({bind:(...args)=>({
  all:()=>({results:db.prepare(q).all(...args)}),
  run:()=>({meta:db.prepare(q).run(...args)})
})})}}
const request=(path,init)=>worker.fetch(new Request('https://day.test'+path,init),env)
async function manage(op,action){
  const res=await request('/api/community',{
    method:'POST',
    headers:{'oai-authenticated-user-id':'anna','X-Daybloom':createHash('sha256').update('anna').digest('hex'),'Content-Type':'application/json'},
    body:JSON.stringify({op,action})
  })
  assert.equal(res.status,200)
  return res.json()
}
const set=(owner,id,row)=>db.prepare('INSERT OR REPLACE INTO records VALUES (?,?,?)').run(owner,id,JSON.stringify({...row,id}))
const focus=(await manage('focusLink','create')).token
const calendar=(await manage('calendarLink','create')).token
const check=async key=>(await request('/api/focus-check?key='+key)).text()
assert.equal(await check(calendar),'DISCONNECTED')
assert.equal(await check(focus),'FREE')
for(const [mode,offset,expected] of [['Focus',60000,'FOCUS'],['Short break',60000,'FREE'],['Long break',60000,'FREE'],['Focus',-1,'FREE']]){
  set('anna','timer',{kind:'timer',mode,end:Date.now()+offset})
  assert.equal(await check(focus),expected)
}
set('anna','plan',{kind:'task',name:'Review cards',date:'2027-01-03',time:'09:00',min:25})
set('bob','plan',{kind:'task',name:'Unrelated task',date:'2027-01-03'})
const feed=()=>request('/api/calendar.ics?key='+calendar)
const ics=await (await feed()).text()
assert.match(ics,/SUMMARY:Review cards/)
assert.match(ics,/DTSTART:20270103T090000/)
assert.doesNotMatch(ics,/Unrelated task/)
await manage('focusLink','revoke')
assert.equal(await check(focus),'DISCONNECTED')
assert.equal((await feed()).status,200)
await manage('calendarLink','revoke')
assert.equal((await feed()).status,404)
db.close()
