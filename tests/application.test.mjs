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
 const element={dataset:{},querySelectorAll(){return []},contains(){return false},focus(){},showModal(){},close(){},querySelector(){return this},addEventListener(){}}
 const events={},context=vm.createContext({queueMicrotask,URLSearchParams,structuredClone,crypto,atob,btoa,TextEncoder,location:{protocol:'https:',pathname:'/'},console,window:{scrollTo(){},addEventListener(){}},sessionStorage:{getItem(){},setItem(){},removeItem(){}},document:{querySelector(s){return s==='#arPad'?null:element},addEventListener(ev,cb){events[ev]??=cb}},AbortSignal,fetch:(p,init)=>request(user,p,init),setInterval(){},clearTimeout(){},setTimeout(){},localStorage:{},assert})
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
run("assert.equal(tasks(day()).length,5);for(let p in nav)goto(p);goto('My day');plan();draftSubmit({start:'09:00',end:'18:00',energy:'Peak early',gap:'5'});draftSubmit();assert.deepEqual(tasks(day()).map(t=>t.time),['09:00','10:05','11:00','11:50','12:20'])")
await click('done:demo0')
run("assert.equal(score().total,10)")
await click('quiz:german')
run("grade(false);assert.equal(quiz.queue.length,4);grade(true);grade(true);grade(true);grade(true);assert.equal(cards(data.german).filter(c=>c.due>Date.now()).length,4)")
run("fitForm('set');draftSubmit({date:day(),name:'Bench',kg:'70',reps:'10',sets:'3'});fitForm('weight');draftSubmit({date:day(),kg:'80'});fitForm('weight');draftSubmit({date:day(),kg:'81'});assert.equal(all('weight').length,1);assert.equal(all('weight')[0].kg,81);for(let i=0;i<4;i++){change({...timer(),mode:'Focus',end:Date.now()-i*1000-1});tick()};assert.equal(timer().mode,'Long break');assert.equal(all('focus').length,4);goto('Fitness');goto('Progress');assert.equal(studied(day()),100)")
await sleep()
run("goto('Habits');habitForm();draftSubmit({name:'Read'});var h=all('habit')[0];assert(h)")
for(let d of [-4,-2,-1,0])await click(run("'mark:'+h.id+':'+shift(day(),"+d+")"))
run("assert.equal(runs(h.id).best,3);assert.equal(runs(h.id).current,3);reflect();draftSubmit({rating:'4',hrs:'1',mins:'15',note:'Secret'});assert.equal(studied(day()),175);goto('Progress');assert(stats().includes('2.92'));goto('Phone break')")
await click('startBreak')
run("draftSubmit({goal:'Walk',min:'25'});data.unplug.end=Date.now()-20")
await click('finishBreak')
run("assert.equal(phoneMinutes(day()),25)")
await sleep()
const phone=await device('a')
phone.run("assert.equal(tasks(day()).length,5);assert.equal(all('focus').length,4);assert.equal(all('weight')[0].kg,81);assert.equal(all('set')[0].kg,70);assert.equal(phoneMinutes(day()),25);assert.equal(studied(day()),175)")
const B=await device('b')
B.run("assert.equal(all('task').length,0)")
assert.equal((await request('b','/api/data',{headers:{'X-Daybloom':run('account')}})).status,401)
const R=async(w,op,body={},code=roomCode)=>w('requestRoom('+JSON.stringify(op)+','+JSON.stringify(body)+','+JSON.stringify(code)+')')
const roomCode=(await R(run,'create',{alias:'Host',title:'German club'},'')).code
let a=await R(run,'poll')
assert(a.admin)
assert.equal(a.members.length,1)
await assert.rejects(R(B.run,'poll'))
let b=await R(B.run,'join',{alias:'Bob'})
assert(!b.admin)
assert(!JSON.stringify(b).includes(run('account')))
await assert.rejects(R(B.run,'theme',{value:2}))
await assert.rejects(R(B.run,'leaveOther'))
await R(run,'theme',{value:3})
await R(run,'music',{value:2})
await R(run,'start',{value:25})
let latest=await R(B.run,'poll')
assert.equal(latest.theme,3);assert.equal(latest.music,2);assert(latest.end>Date.now())
run("showRoom("+JSON.stringify(latest)+");goto('Study rooms');assert(studio().includes('German club'))")
let share=(await R(run,'share',{value:true})).share
const C=await device('c')
await assert.rejects(R(C.run,'join',{alias:'Chris'}))
let watch=(await R(B.run,'watch',{share})).members.find(m=>m.tag===b.me).watch
await R(run,'offer',{tag:b.me,watch,sdp:'offer'})
assert.equal((await R(B.run,'poll')).members[1].offer,'offer')
await R(B.run,'answer',{watch,sdp:'answer'})
assert.equal((await R(run,'poll')).members[1].answer,'answer')
await R(run,'share',{value:false})
await R(run,'remove',{tag:b.me})
await assert.rejects(R(B.run,'poll'))
await R(run,'leave')
await assert.rejects(R(run,'poll'))
console.log('PASS Auth + profile, isolated clients, planning, quiz, fitness, focus, study logs, habit streaks, phone breaks, room membership/admin, shared timer/music/theme, SDP signaling and room deletion')


const D=await device('')
assert(D.element.innerHTML.includes('Sign up'))
const signup=async(d,user,create=true)=>{await d.run("openKey('"+user+"','sample password test 8274! ', "+create+", {email:'"+user+"@example.org'}).then(beginAccount)");await sleep()}
await signup(D,'check_one')
D.run("assert.equal(data.prefs.name,'check_one');assert.equal(all('task').length,0);change({id:'mine',kind:'note',name:'Study',body:'for me only',cat:'Study'})")
await sleep()
const E=await device('')
await signup(E,'check_two')
E.run("assert.equal(data.prefs.name,'check_two');assert(!data.mine)")
const F=await device('')
await signup(F,'check_one',false)
F.run("assert.equal(data.mine.body,'for me only');assert.equal(data.prefs.name,'check_one')")
await assert.rejects(E.run("openKey('check_one','inaccurate test phrase',false)"))
await assert.rejects(E.run("openKey('check_one','other test phrase',true)"))
const groupCode=(await R(D.run,'create',{alias:'One',title:'Study'},'')).code
assert.equal((await R(E.run,'join',{alias:'Two'},groupCode)).members.length,2)
await R(D.run,'leave',{},groupCode)
await assert.rejects(R(E.run,'poll',{},groupCode))
const G=await device('a')
assert.equal(G.run('data.prefs.name'),'Anna')
console.log('PASS public account creation without ChatGPT, reconnect from another browser, private records, duplicate handle, invalid password, cross-account study rooms, legacy sign-in')
// Check room controls using distinct login identities.
const ra=(await R(D.run,'create',{alias:'One',title:'Testing'},'')).code
const act=(user,op,body)=>R(user.run,op,body,ra)
await act(D,'lock',{value:true})
await assert.rejects(act(E,'join',{alias:'Two'}))
await act(D,'invite',{handle:'check_two'})
assert.equal((await act(E,'inbox')).invites[0].code,ra)
const second=await act(E,'join',{alias:'Two'})
assert.equal((await act(E,'inbox')).invites.length,0)
const first=await act(D,'message',{text:'Hello everyone'})
assert.equal((await act(E,'poll')).chat[0].text,'Hello everyone')
await act(D,'permanent');await assert.rejects(act(E,'permanent'))
await act(E,'board',{ink:'red',points:[10,20,50,100]})
assert((await act(D,'poll')).permanent)
assert.equal((await act(D,'poll')).board.length,1)
await act(D,'board',{clear:true})
assert.equal((await act(E,'poll')).board.length,0)
const seq7=first.chat[0].id
await act(E,'messageAction',{seq:seq7,action:'react'})
await act(D,'messageAction',{seq:seq7,action:'edit',text:'Hi'})
assert.equal((await act(E,'poll')).chat[0].hearts.length,1)
await assert.rejects(act(E,'erase',{tag:first.chat[0].id}))
await act(D,'erase',{tag:first.chat[0].id})
assert.equal((await act(E,'poll')).chat.length,0)
const Dcall=(await act(D,'call',{value:true})).members[0].call,Ecall=(await act(E,'call',{value:true})).members[1].call
assert(Dcall&&Ecall)
await act(E,'signal',{call:Ecall,tag:first.me,dest:Dcall,sdp:'synthetic'})
assert.equal((await act(D,'poll')).signals[0].description,'synthetic')
assert.equal((await act(E,'poll')).signals.length,0)
for(let device of ['cam','mic']){
 await act(E,'media',{call:Ecall,device,value:true})
 await assert.rejects(act(E,'moderate',{device,tag:first.me,value:true}))
 await act(D,'moderate',{device,tag:second.me,value:true})
 assert.equal((await act(E,'poll')).members[1][device],false)
 await assert.rejects(act(E,'media',{call:Ecall,device,value:true}))
 await act(D,'moderate',{device,tag:second.me,value:false})
 assert.equal((await act(E,'poll')).members[1][device],false)
}
await act(D,'remove',{tag:second.me})
await act(D,'lock',{value:false})
await assert.rejects(act(E,'join',{alias:'Two'}))
assert.equal((await act(D,'poll')).signals.length,0)
await act(D,'restore',{tag:second.me})
await act(E,'join',{alias:'Two'})
await act(D,'leave')
assert.equal(db.prepare('select count(*) as n from room_signals').get().n,0)
console.log('PASS messages, admin deletion, invitations through locked rooms, media locks, targeted signaling, removal, blocking and readmission')
const bucket=new Map()
env.BUCKET={put:(p,body)=>bucket.set(p,{body}),get:p=>bucket.get(p),delete:paths=>paths.forEach(p=>bucket.delete(p))}
const social=(u,op='',data={},thread='')=>u.run('contactApi('+JSON.stringify(op)+','+JSON.stringify(data)+','+JSON.stringify(thread)+')')
const them='check_two',me='check_one'
let request1=await social(D,'request',{label:'@'+them})
assert.equal(request1.contacts[0].state,'sent')
assert.equal(request1.contacts[0].online,false)
await assert.rejects(social(D,'accept',{label:them}))
await assert.rejects(social(D,'send',{label:them,text:'test'}))
let friend=await social(E,'accept',{label:me})
assert.equal(friend.contacts[0].online,true)
let thread=friend.contacts[0].thread
await social(D,'send',{label:them,text:'only members'})
assert.equal((await social(E)).contacts[0].unread,1)
assert.equal((await social(C,'',{},thread)).messages.length,0)
assert.equal((await social(E,'',{},thread)).messages[0].message,'only members')
await D.run("communityAPI('card',{name:'Test',minutes:100})")
assert.equal((await E.run("communityAPI('directory')"))[0].minutes,100)
assert.equal((await C.run("communityAPI('directory')")).length,0)
const seq8=(await social(E,'',{},thread)).messages[0].seq
await social(E,'messageAction',{label:me,thread,seq:seq8,action:'react'})
assert((await social(D,'',{},thread)).messages[0].info.recipient)
await social(D,'messageAction',{label:them,thread,seq:seq8,action:'edit',text:'only members'})
assert((await social(E,'',{},thread)).messages[0].info.edited)
let direct=async(u,path,buf,hash)=>{
 let hashString=buf?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),x=>x.toString(16).padStart(2,'0')).join(''):''
 return u.run("personalFetch('"+path+"',{headers:{'X-Daybloom':account"+(buf?",'X-File-Hash':'"+(hash||hashString)+"','content-type':'application/octet-stream','content-length':'"+buf.length+"'},method:'POST',body:new Uint8Array(["+buf+"])":"}")+"})")
}

assert.equal((await social(E)).contacts[0].unread,1)
const inbox=await social(E,'',{},thread)
assert.equal(inbox.messages[0].unread,1)
await assert.rejects(social(C,'seen',{label:me,thread,seq:inbox.messages[0].seq}))
await social(E,'seen',{label:me,thread,seq:inbox.messages[0].seq})
assert.equal((await social(E)).contacts[0].unread,0)
assert.equal((await social(D,'',{},thread)).messages[0].unread,0)
const pathToFile=scope=>'/api/files/'+scope+'/message/'+crypto.randomUUID()
const privatePath=pathToFile(thread),fileBytes='Meine Prüfung 📝'
const packet=(name='study.txt')=>new TextEncoder().encode(JSON.stringify({name,text:'Good luck! 💪'})+'\n'+fileBytes)
assert.equal((await direct(C,privatePath,packet())).status,403)
assert.equal((await direct(D,privatePath,packet('bad.exe'))).status,400)
assert.equal((await direct(D,privatePath,packet(),'invalid')).status,400)
assert.equal((await direct(D,privatePath,packet())).status,200)
assert.equal((await direct(C,privatePath)).status,403)
assert.equal(await (await direct(E,privatePath)).text(),fileBytes)
const unreadFile=(await social(E,'',{},thread)).messages.at(-1)
assert.equal(unreadFile.message,'Good luck! 💪')
assert.equal(unreadFile.attachment.name,'study.txt')
assert.equal(unreadFile.unread,1)
await social(E,'seen',{label:me,thread,seq:unreadFile.seq})
assert.equal((await social(D,'',{},thread)).messages.at(-1).unread,0)

await social(E,'block',{label:me})
assert.equal((await direct(D,privatePath)).status,403)
assert(!bucket.has(privatePath))
console.log('PASS captioned DM file, emoji, unread until explicit receipt, file authorization, cleanup on block')
await assert.rejects(social(D,'request',{label:them}))
await assert.rejects(social(D,'send',{label:them,text:'again'}))
assert.equal((await social(D,'',{},thread)).contacts.length,0)
await social(E,'remove',{label:me})
let code=(await social(C)).label
assert(code.startsWith('#'))
assert.equal((await social(D,'request',{label:code})).contacts[0].state,'sent')
console.log('PASS requests, ChatGPT codes, pending contact privacy, read state, messaging isolation and blocking')
const room5=(await R(D.run,'create',{alias:'One',title:'Private room'},'')).code
await R(E.run,'join',{alias:'Two'},room5)
for(let [type,buf] of [['cover',new Uint8Array([255,216,255,1])],['track',new Uint8Array([73,68,51,2])]]){
 let path='/api/files/'+room5+'/'+type+'/'+crypto.randomUUID()
 assert.equal((await direct(E,path,buf)).status,403)
 assert.equal((await direct(D,path,buf,'invalid')).status,400)
 assert.equal((await direct(D,path,buf)).status,200)
 assert.equal((await direct(C,path)).status,403)
 let got=await direct(E,path)
 assert.equal(got.status,200)
 assert.deepEqual(new Uint8Array(await got.arrayBuffer()),buf)
 let members=await R(E.run,'poll',{},room5)
 assert.equal(members[type].id,path.split('/').pop())
 await R(D.run,type==='track'?'music':'theme',{value:1},room5)
 assert.equal((await direct(E,path)).status,404)
}
const sharedPath=pathToFile(room5)
assert.equal((await direct(E,sharedPath,packet())).status,200)
assert.equal((await direct(C,sharedPath)).status,403)
assert.equal(await (await direct(D,sharedPath)).text(),fileBytes)
const msg=(await R(D.run,'poll',{},room5)).chat.at(-1)
assert.equal(msg.text,'Good luck! 💪')
assert(!msg.readers)
assert.equal((await R(D.run,'poll',{seen:msg.id},room5)).chat.at(-1).readers.length,1)
assert.equal((await R(D.run,'poll',{seen:msg.id},room5)).chat.at(-1).readers.length,1)
await R(D.run,'erase',{tag:msg.id},room5)
assert.equal((await direct(E,sharedPath)).status,404)
const hostShare=pathToFile(room5)
assert.equal((await direct(D,hostShare,packet())).status,200)
let presence=await R(E.run,'call',{value:true},room5)
E.run("room="+JSON.stringify(presence)+";activeCall=selfMember().call;var originalCall=activeCall;window.RTCPeerConnection=true;goto('Study rooms');var stopped=0;localDevices.mic={stop(){stopped++}};goto('Notes & quiz');assert.equal(stopped,0);assert(onCall());assert(!roomRead().seen);goto('Friends');assert(onCall())")
await E.run('pollRoom()')
E.run("assert.equal(activeCall,originalCall);assert(onCall());assert.equal(stopped,0);goto('Study rooms');assert(onCall());goto('Planner')")
await R(D.run,'moderate',{device:'mic',value:true,tag:presence.me},room5)
await E.run('pollRoom()')
E.run("assert.equal(stopped,1);assert.equal(localDevices.mic,null);assert(onCall())")
await R(D.run,'remove',{tag:presence.me},room5)
await E.run('pollRoom()')
E.run("assert(!activeCall);assert.equal(room,null)")
assert.equal((await direct(E,hostShare)).status,403)
console.log('PASS group uploads, read receipts, erase, kick, room navigation with live media, off-page moderation')
await R(D.run,'leave',{},room5)
assert.equal(bucket.size,0)
console.log('PASS signed binary upload, member-only reads, presets, closed-room storage cleanup')
run("goto('Fitness'); indexGym();assert(gymIndex.length>=888);gymFilters.region='Core';gymFilters.muscle='Abdominals';assert(gymList().some(x=>x.name==='Plank'));gymReset();gymFilters.region='Full body';assert(gymList().some(x=>x.name==='Burpees'));gymReset();logMovement(motions[0]);draftSubmit({kg0:'70',reps0:'6',sets0:'2',kg1:'80',reps1:'4',sets1:'1',date:day(),note:'test'});indexGym();assert.equal(gymVol(gymHistory(motions[0])),1160);assert.equal(gymReps(gymHistory(motions[0])),16);assert(gymDetail(motions[0]).includes('80 kg'));assert(gymIndex.some(x=>x.name==='Bench'))")
console.log('PASS filters, old workouts, varied sets, reps, PR and volume')


// Test Resend contract against a local test double, no mail sent.
let sent=[]
env.BREVO_API_KEY='local-only'
env.DAYBLOOM_FROM='hello@example.org'
globalThis.fetch=async (url,opts)=>{
 assert.equal(url,'https://api.brevo.com/v3/smtp/email')
 let m=JSON.parse(opts.body);sent.push({...m,text:m.textContent,to:[m.to[0].email]});return Response.json({id:'stub'})
}
const latestCode=()=>sent.at(-1).text.match(/[0-9]{8}/)[0]
const H=await device('')
assert(H.run('mailEnabled'))
await assert.rejects(signup(H,'verifyme'))
const api=(action,payload)=>H.run('accountCall('+JSON.stringify(action)+','+JSON.stringify(payload)+')')
const mail={purpose:'signup',email:'hello@example.org',handle:'verifyme'}
const challenge=await api('send',mail)
const check1={id:challenge.id,code:latestCode()}
await H.run("openKey('verifyme','private test phrase',true,"+JSON.stringify(check1)+").then(beginAccount)")
await sleep()
H.run("change({id:'g1',kind:'habit',name:'test record'})")
await sleep()
const ownerId=H.run('profile.id')
const reset=await api('send',{purpose:'reset',email:mail.email})
let check2={id:reset.id,code:latestCode()}
await assert.rejects(api('confirm',{...check2,code:'bad'}))
const confirmed=await api('confirm',check2)
assert.equal(confirmed.handle,mail.handle)
await assert.rejects(api('confirm',check2))
const I=await device('')
const resetCmd="openKey('verifyme','new private test phrase',true,"+JSON.stringify(confirmed)+")"
await I.run(resetCmd)
await assert.rejects(I.run(resetCmd))
await assert.rejects(I.run("openKey('verifyme','private test phrase',false)"))
assert.equal(await H.run("personalFetch('/api/data',{headers:{'X-Daybloom':account}}).then(r=>r.status)"),401)
await I.run("openKey('verifyme','new private test phrase',false).then(beginAccount)")
await sleep()
assert.equal(I.run('profile.id'),ownerId)
assert.equal(I.run('data.g1.name'),'test record')
let legacy=await D.run("recoveryCall('send',{purpose:'attach',email:'old@example.org'})")
await D.run("recoveryCall('confirm',"+JSON.stringify({...legacy,code:latestCode()})+")")
assert.equal((await D.run("recoveryCall('status')")).email,'old@example.org')
assert.equal(sent.length,3)
console.log('PASS verified registration, password reset with key rotation, single-use grant, preservation of records, invalidating old login, verified legacy email linking')



const sessionDevice=await device('')
await sessionDevice.run(`(async()=>{
 let stored
 deviceKey=async(action,v)=>{if(action==='delete')stored=null;else if(action==='save')stored=structuredClone(v);return stored}
 const login={id:'local-user',expires:Date.now()+86400000}
 await saveSession(login,false)
 assert((await restoredSession()).id===login.id)
 const otherCookie=document.cookie
 document.cookie=''
 assert.equal(await restoredSession(),null)
 document.cookie=otherCookie
 await saveSession(login,true)
 document.cookie=''
 assert((await restoredSession()).id===login.id)
 await deviceKey('delete')
 assert.equal(await restoredSession(),null)
 assert(receipt(true).includes('Seen'));assert(receipt(false).includes('Sent'))
 assert(receipt(2,true).includes('Seen by 2'))
 document.hidden=true; assert.equal(visibleMessage({getBoundingClientRect(){throw Error()}}),undefined)
})()`)
console.log('PASS session marker sharing and expiry, remembered login, logout, hidden receipt guard')



await run("goto('Training');moreAction('moreSplit')")
run("assert.equal(all('program').length,3);for(let p of all('program'))for(let name of p.moves)assert(gymIndex.some(x=>x.name===name),name)")
await run("goto('German');moreAction('moreWord')")
run("draftSubmit({word:'das Haus',meaning:'house'});assert(germanWords().some(w=>w.q==='das Haus'));goto('Career');jobForm();draftSubmit({name:'Tester',company:'Test',stage:'Applied',follow:'2026-12-29T10:00'});assert(all('job').length);goto('Insights');assert(!analysisPage().includes('NaN'));goto('Garden');assert(!garden().includes('NaN'))")
await sleep()
const result7=await run("communityAPI('settings')")
assert(result7.copies.length)
assert((await run("communityAPI('copy',{day:'"+result7.copies[0].day+"'})")).length)
console.log('PASS backups, weekly sharing, board, persistent groups, message edits, reactions, career, German and workouts')

run(`let played;window.speechSynthesis={cancel(){},getVoices(){return [{lang:'en-US',name:'English'},{lang:'de-AT',name:'Austria'},{lang:'de-DE',name:'Germany',localService:true}]},speak(u){played=u}}
class SpeechSynthesisUtterance {constructor(t){this.text=t}}
const savedSpeak=naturalSpeak;let heard='';naturalSpeak=w=>{heard=w}
speakWord('die Straße');assert.equal(heard,'die Straße');assert.equal(played,undefined)
localStorage.germanVoice='daybloom:de';speakWord('Morgen');assert.equal(heard,'Morgen')
localStorage[voicePreference()]='Germany de-DE'
speakWord('die Straße');assert.equal(played.voice.name,'Germany');assert.equal(played.lang,'de-DE');localStorage[voicePreference()]='Austria de-AT';speakWord('Haus');assert.equal(played.voice.lang,'de-AT')
window.speechSynthesis.getVoices=()=>[{lang:'en-GB'}];assert.equal(germanVoices().length,0);speakWord('Buch');assert.equal(heard,'Buch');localStorage[voicePreference()]=builtinGerman.voiceURI;assert.equal(preferredGerman([]),builtinGerman);delete localStorage[voicePreference()];assert.equal(preferredGerman([]),thorsten);naturalSpeak=savedSpeak`)
env.CRON_SECRET='test'
env.VAPID_JWK=JSON.stringify(await crypto.subtle.exportKey('jwk',(await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify'])).privateKey))
let countPush=0
globalThis.fetch=async (url,o)=>{
 if(url.startsWith('https://rtc.live.cloudflare.com/'))return Response.json({iceServers:[{urls:['turn:turn.cloudflare.com:3478','turn:turn.cloudflare.com:53'],username:'a',credential:'b'}]})
 assert(url.startsWith('https://fcm.googleapis.com/'))
 assert(o.headers.Authorization.startsWith('vapid t='))
 countPush++;return new Response('',{status:201})
}
const pushCall=op=>run("communityAPI('"+op+"',{endpoint:'https://fcm.googleapis.com/fcm/send/testing'})")
assert.equal((await pushCall('pushInfo')).publicKey.length,87)
await pushCall('pushOn');await pushCall('pushTest')
assert.equal(countPush,1)
db.prepare('INSERT OR REPLACE INTO web_alerts VALUES(?,?,?)').run(run("account"),'test',Date.now()-1)
assert.equal((await request('','/api/wake')).status,403)
assert.equal((await request('','/api/wake',{headers:{Authorization:'Bearer test'}})).status,200)
assert.equal(countPush,2)
await pushCall('pushOff')
env.TURN_KEY_ID='test';env.TURN_KEY_API_TOKEN='test'
const code8=(await R(run,'create',{alias:'Relay',title:'Relay'},'')).code
assert.equal((await run("communityAPI('relay',{code:'"+code8+"'})"))[0].urls.length,1)
await assert.rejects(C.run("communityAPI('relay',{code:'"+code8+"'})"))
console.log('PASS Brevo, German speech selection, signed push, cron and TURN permissions')
