// Section labels are independent of stored page and action names.
function sections3(){
 return {Today:['My day',...(hubOwner?['Admin']:[]),'Planner','Life Missions','Reminders','Insights'],News:['News'],Learn:['Study Center','Notes & quiz','Revision notes','Memorization Studio','German','Library'],Focus:['Focus','Phone break','Study rooms'],Career:['Career'],Health:['Fitness','Recipes','Training','Health log','Habits'],Social:['Friends','Games','Study rooms']}
}
const personalPages=['Garden','Progress','Money']
function personalNav(){
 return personalPages.map(p=>btn('go:'+p,icon(nav[p],19)+p,page===p?'active':'')).join('')
}
function navigation3(dock=false){
 const groups=sections3()
 return Object.entries(groups).map(([name,pages])=>{
 const l=pages[0],active=pages.includes(page)&&!(name==='Social'&&page==='Study rooms')
 const badge=!dock?(name==='Social'?'<span id="friendBadge">'+friendBadge()+'</span>':name==='Focus'?'<small class="live"></small>':''):''
 return btn('go:'+l,icon(nav[l],19)+'<span>'+name+'</span>'+badge,active?(dock?'picked':'active'):'')
 }).join('')
}
function sectionTabs(){
 const list=Object.values(sections3()).find(group=>group.includes(page))
 if(!list||list.length<2)return ''
 return '<div class="vTabs">'+list.map(p=>btn('go:'+p,p==='My day'?'Overview':p==='Focus'?'Timer':p,page===p?'soft':'')).join('')+'</div>'
}
function dayIdeas(d){
 const ideas=[]
 function suggest(name,cat,min,key,extra={}){
  const id='idea_'+key+'_'+d
  if(!data[id])ideas.push({kind:'task',date:d,id,name,min,cat,...extra})
 }
 const due=[...all('note').flatMap(cards),...all('chapter').flatMap(studyCards)].filter(x=>x.when<=Date.now())
 if(due.length)suggest('Review '+Math.min(30,due.length)+' due cards','Study',Math.min(25,Math.max(5,due.length)),'cards',{high:due.some(c=>c.miss)})
 const exam=all('subject').filter(s=>s.exam>=d&&s.exam<=shift(d,14)).sort((a,b)=>a.exam.localeCompare(b.exam))[0]
 if(exam)suggest('Prepare for '+exam.name,'Study',25,'exam',{deadline:exam.exam,high:true})
 const job=all('job').filter(j=>!['Accepted','Closed','Offer'].includes(j.stage)).sort((a,b)=>(a.follow||'9999').localeCompare(b.follow||'9999'))[0]
 if(job)suggest((job.stage==='Interview'?'Prepare interview · ':'Review application · ')+job.company,'Career',20,'career',{deadline:job.follow?.slice(0,10)||job.deadline||''})
 else if(data.jobPreferences)suggest('Check new job matches','Career',15,'career')
 if(all('set').length&&!all('set').some(s=>s.date===d))suggest('Review training plan and recovery','Fitness',10,'gym')
 if(all('note').some(n=>n.cat==='German'))suggest('German speaking practice','German',10,'talk')
 return ideas
}
function schedule3(items,start,end,gap,energy,d){
 const fixed=items.filter(t=>t.fixed).sort((a,b)=>a.time.localeCompare(b.time))
 const slots=fixed.map(t=>[minutes(t.time),minutes(t.time)+Number(t.min)])
 if(slots.some(([a,b],i)=>b>1440||i&&a<slots[i-1][1]))throw Error('Fixed activities overlap. Edit their times first.')
 const urgent=t=>t.deadline&&t.deadline<=d?0:t.high?1:t.deadline?2:3
 const flexible=items.filter(t=>!t.fixed).sort((a,b)=>urgent(a)-urgent(b)||(a.deadline||'9999').localeCompare(b.deadline||'9999')||(energy==='Low energy'?a.min-b.min:b.min-a.min))
 const rows=[...fixed],outside=[]
 for(const t of flexible){
  const n=Number(t.min),choices=[]
  let cursor=start
  for(const [a,b] of [...slots,[end+gap,end+gap]]){
   const finish=Math.min(end,a-gap)
   if(cursor+n<=finish)choices.push([cursor,finish-n])
   cursor=Math.max(cursor,b+gap)
  }
  if(!choices.length){outside.push(t);continue}
  const deep=t.high||n>=25||['Study','German'].includes(t.cat)
 const late=energy==='Peak late'&&deep&&urgent(t)!==0
  const at=late?choices.at(-1)[1]:choices[0][0]
  rows.push({...t,date:d,time:clock(at)})
  slots.push([at,at+n]);slots.sort((a,b)=>a[0]-b[0])
 }
 return {rows:rows.sort((a,b)=>a.time.localeCompare(b.time)),outside}
}
function plan3(saved={}){
 const d=page==='Planner'?date:day(),defaults=data.planOptions||{}
 const items=[...tasks(d).filter(t=>!t.done),...routines(d)],ideas=dayIdeas(d)
 const older=all('task').filter(t=>!t.done&&!t.fixed&&t.date<d&&!t.freq)
 const now=d===day()?Math.min(1439,Math.ceil(minutes(new Date().toTimeString())/5)*5):0
 const start=Math.max(now,minutes(defaults.start||'08:00'))
 const finish=Math.min(1439,Math.max(start+60,minutes(defaults.end||'21:00')))
 dialog('Plan my day',blank(dateLabel(d)+' · '+items.length+' open activities. Fixed times stay in place.')+
 group(field('Available from','start',saved.start||clock(start),'time','required'),field('Finish by','end',saved.end||clock(finish),'time','required'))+
 group(select('Energy','energy',['Peak early','Peak late','Low energy'],saved.energy||defaults.energy),field('Break (min)','gap',saved.gap??defaults.gap??5,'number','required min=0 max=180'))+
 blank('Due dates first. Peak late moves demanding work later. Low energy favors shorter tasks within each priority.')+
 check('remember','Remember this time window for future plans',saved.remember)+
 (older.length?check('carry','Include '+older.length+' unfinished tasks from earlier days',saved.carry):'')+
 (ideas.length?'<h3>Suggested for you</h3>'+ideas.map(t=>check(t.id,esc(t.name)+' · '+duration(t.min),saved[t.id])).join(''):'')+
 strip(btn('task','Add task','soft'),tool('Routines','repeat-2','Routines')),v=>{
 try{
 if(minutes(v.start)>=minutes(v.end))throw Error('Choose a finish time after the start.')
 const selected=items.concat(v.carry?older:[],ideas.filter(t=>v[t.id]))
 if(!selected.length)throw Error('Add a task or select a suggestion first.')
 const {rows,outside}=schedule3(selected,minutes(v.start),minutes(v.end),Number(v.gap),v.energy,d)
 const overlaps=outside.filter(t=>t.date===d&&t.time&&data[t.id])
 const changes=rows.filter(t=>!t.fixed||!data[t.id]).concat(overlaps.map(t=>({...t,time:'',notify:false})))
 dialog('Your schedule',blank(dateLabel(d)+' · '+duration(sum(rows,t=>Number(t.min)))+' planned')+
 rows.map(t=>listRow(t.time+' · '+t.name,duration(t.min)+(t.fixed?' · Fixed':t.high?' · Priority':'')+(t.deadline?' · Due '+dateLabel(t.deadline):''))).join('')+
 (outside.length?'<p>Did not fit · '+outside.map(t=>esc(t.name)).join(', ')+'. Unscheduled suggestions will not be added.</p>':'')+
 (overlaps.length?blank('Applying removes start times and linked alerts from the tasks that did not fit.'): '')+
 btn('vAdjust','Adjust plan','soft'),rows.length?()=>{
 change({id:'planOptions',kind:'planOptions',energy:v.energy,gap:v.gap,start:v.remember?v.start:defaults.start,end:v.remember?v.end:defaults.end},...changes,...changes.flatMap(taskAlert))
 toast('Schedule saved')
 }:null,'Apply schedule')
 $('#modal [data-action="vAdjust"]').onclick=e=>{e.stopPropagation();plan3(v)}
 }catch(e){toast(e.message)}
 return false
 },'Preview schedule')
}

function quests3(){
 const d=day(),w=bloomStats([d]),goal=Math.max(1,Math.min(3,tasks(d).length)),need=all('note').length||all('chapter').length
 const tasks3=[['Finish tasks',w.tasks,goal,'go:Planner'],['Focus',all('focus').filter(x=>x.date===d).length,Math.max(1,Math.ceil((prefs().focusTarget||25)/25)),'go:Focus'],need?['Review cards',w.cards,5,all('note').length?'go:Notes & quiz':'go:Study Center']:['Log a habit',w.habits,1,'go:Habits']]
 return {tasks3,done:tasks3.filter(([,a,b])=>a>=b).length}
}
function today3(){
 const open=tasks(day()).filter(t=>!t.done),q=quests3(),next=open.filter(t=>t.time).slice(0,3)
 return '<section class="card vAgenda">'+title('Today’s plan',btn('plan',icon('wand-sparkles',16)+'Plan my day','primary'))+
 '<small>'+duration(sum(open,t=>+t.min))+' remaining · '+open.filter(t=>!t.time).length+' unscheduled</small>'+
 (next.length?'<div class="vBlocks">'+next.map(t=>btn('task:'+t.id,'<small>'+esc(t.time)+' · '+duration(+t.min)+'</small><b>'+esc(t.name)+'</b>','vBlock')).join('')+'</div>':'<p>Set your available time and energy to build a schedule.</p>')+
 '<div class="vQuests">'+btn('vQuests',icon('trophy',17)+'Daily quests · '+q.done+'/3','link')+btn('go:Garden','Visit garden '+icon('chevron-right',15),'link')+'</div></section>'
}
function dailyQuests3(){
 const q=quests3(),earned=data['quest_'+day()]
 dialog('Daily quests',q.tasks3.map(([l,n,g,a])=>listRow(l,n+' / '+g,n>=g?icon('circle-check'):btn(a,'Open','soft'))+progress(Math.min(100,n*100/g))).join('')+
 (earned?blank('Daily bonus collected · 15 XP'):q.done===3?btn('vClaim','Collect 15 XP','primary'):blank('Complete all three to unlock 15 XP and 3 coins.'))+btn('dbClub','Friend challenges','link'))
}
function review3(days){
 const sessions=all('focus').filter(x=>days.includes(x.date)),lost=all('distraction').filter(x=>days.includes(x.date))
 const buckets=Array.from({length:6},(_,i)=>sessions.filter(x=>Math.floor(new Date(x.at-1500000).getHours()/4)===i).length)
 const peak=Math.max(...buckets),i=buckets.indexOf(peak)
 const reviews=all('review').filter(x=>days.includes(x.date)&&!x.correct)
 const weak=new Map()
 for(const r of reviews){const s=find(r.note||r.chapter),name=s.title||s.name;if(name)weak.set(name,(weak.get(name)||0)+1)}
 const first=[...weak].sort((a,b)=>b[1]-a[1])[0]
 const backlog=all('task').filter(t=>!t.done&&t.date<day()).length
 return '<h3>Focus by start time</h3>'+metrics([['Focus time',duration(sessions.length*25)],['Interruptions',lost.length],['Missed cards',reviews.length]])+
 (peak?'<div class="vBars">'+buckets.map((n,k)=>'<div><small>'+n+'</small><i style="height:'+Math.max(3,60*n/peak)+'px"></i><small>'+pad(k*4)+'h</small></div>').join('')+'</div>'+blank('Most sessions started between '+pad(i*4)+':00 and '+pad(i*4+4)+':00. Try this window for demanding tasks.'):blank('Complete a focus session to reveal your strongest time window.'))+
 (first?listRow('Practice next · '+first[0],first[1]+' missed answers',btn('vReview','Review','soft')):'')+
 (backlog?listRow('Reschedule unfinished tasks',backlog+' from earlier days',btn('go:Planner','Plan','soft')):'')+btn('lifeAway','Interruption tracking','link')
}
function training3(){
 const trained=gymIndex.filter(x=>gymHistory(x).length).sort((a,b)=>gymOrder(gymHistory(a)[0],gymHistory(b)[0]))
 if(!trained.length)return ''
 const recent=new Map()
 for(const x of trained)if(!recent.has(x.muscle))recent.set(x.muscle,gymHistory(x)[0].date)
 return '<details class="vCoach"><summary>Training suggestions · '+recent.size+' muscle groups</summary>'+blank('Based on your last logged sets. Adjust to your plan and comfort. This is a training log, not a recovery measurement.')+
 trained.slice(0,8).map(x=>{
 const latest=gymHistory(x)[0],d=daySpan(recent.get(x.muscle),day())
 return listRow(x.name,x.muscle+' · '+(d<=1?'Recently trained · Consider a rest day':'Next target · '+latest.kg+' kg × '+(latest.reps+1)+' reps if comfortable'),btn('gymChoose:'+x.id,'View','soft'))
 }).join('')+'</details>'
}
const skillBank3=['JavaScript','TypeScript','React','Angular','Vue','Node.js','Python','Java','Kotlin','C++','C#','SQL','PostgreSQL','Docker','Kubernetes','Linux','Azure','AWS','GCP','DevOps','Salesforce','SAP','Tableau','Power BI','Excel','Rust','Golang','PHP','Swift','Figma','Marketing','Sales','Accounting','Design','Data','Analytics','Backend','Frontend','Security','Support','German','English','Machine Learning','Product','Engineering','Cloud','Management','Finance']
function skills3(text){
 const hay=' '+jobNorm(text).replace(/[^a-z0-9+#.]+/g,' ')+' '
 return skillBank3.filter(k=>hay.includes(' '+jobNorm(k)+' '))
}
function cv3(){
 dialog('Match my CV',blank('Paste skills or résumé text. Daybloom scans it locally and saves only recognized keywords to your account. Leave it empty to turn matching off.')+
 '<label>Skills or CV text<textarea name="cv" maxlength="40000" rows="6">'+esc((data.cvKeywords?.skills||[]).join(', '))+'</textarea></label><p id="skillPreview"></p>'+
 blank('Jobs are ranked by overlapping words in titles and tags. These are clues, not verified qualification requirements.'),v=>{
 const skills=skills3(v.cv)
 if(v.cv&&!skills.length){toast('No supported keywords found. Try a role or skill such as Python or Sales.');return false}
 jobPage=0;change({kind:'cvKeywords',id:'cvKeywords',skills})
 },'Save matching preferences')
 const input=$('#modal textarea')
 input.oninput=()=>$('#skillPreview').textContent='Detected · '+(skills3(input.value).join(', ')||'None')
 input.oninput()
}
function rank3(list){
 const skills=data.cvKeywords?.skills
 if(!skills?.length)return
 for(const row of list){
 if(row.x.matchProfile===skills)continue
 const tags=skills3(row.x.name+' '+row.x.types)
 Object.defineProperties(row.x,{
  matchProfile:{value:skills,configurable:true},
  fit:{value:tags.filter(t=>skills.includes(t)),configurable:true},
  gaps:{value:tags.filter(t=>!skills.includes(t)),configurable:true}
 })
 }
 list.sort((a,b)=>b.x.fit.length-a.x.fit.length)
}
function badges3(x){
 return data.cvKeywords?.skills?.length&&x.fit?'<small>'+esc(x.fit.length?'Matches · '+x.fit.join(', '):'No keyword overlap')+(x.gaps.length?'<br>Explore · '+esc(x.gaps.slice(0,3).join(', ')):'')+'</small>':''
}
function season3(){
 const m=new Date().getMonth(),season=['Winter','Spring','Summer','Autumn'][Math.floor(((m+1)%12)/3)]
 const symbol={Winter:'❄️',Spring:'🌸',Summer:'🌞',Autumn:'🍁'}[season]
 const bond=groveFriend(groveCurrent()).bond
 const n=all('focus').filter(t=>t.date.startsWith(day().slice(0,7))).length
 const yesterday=shift(day(),-1)
 const canFreeze=!Object.values(data).some(t=>(t.kind==='freeze'||t.kind==='restDay'||xp(t))&&(t.finished||t.date)===yesterday)&&!all('freeze').some(t=>t.date>=shift(day(),-7))
 return pane('Companion · '+(bond>=20?'Guardian':bond>=10?'Explorer':bond>=3?'Companion':'Little one'),blank('Bond '+bond+' · '+season+' collection '+symbol)+
 (n>=3?btn('vSeason',prefs().seasonBadge===symbol?'Remove seasonal badge':'Wear '+symbol,'soft'):blank(n+' / 3 focus sessions this month to unlock your seasonal badge.'))+
 (canFreeze?btn('vFreeze','Protect yesterday’s streak','outline'):blank('One missed day can be protected every seven days.'))+btn('vQuests','Daily quests','link'))
}
function vAction(a){
 if(a==='vQuests')return dailyQuests3()
 if(a==='vClaim'&&quests3().done===3&&!data['quest_'+day()]){modal.close();change({id:'quest_'+day(),kind:'questBonus',date:day()});toast('Daily quests complete · +15 XP · +3 coins')}
 if(a==='vReview'){modal.close();return recallStart([...all('note').flatMap(cards),...all('chapter').flatMap(studyCards)],'miss')}
 if(a==='vCV')return cv3()
 if(a==='vFreeze'){const d=shift(day(),-1);change({id:'freeze_'+d,date:d,kind:'freeze'});toast('Streak protected')}
 if(a==='vSeason'){const symbol=['❄️','🌸','🌞','🍁'][Math.floor(((new Date().getMonth()+1)%12)/3)];change({...prefs(),seasonBadge:prefs().seasonBadge===symbol?'':symbol})}
}

async function calendar3(action='status'){
 dialog('Calendar subscription','<p id="syncCalendar3">Checking your link…</p>')
 const box=$('#syncCalendar3'),result=await communityAPI('calendarLink',{action})
 if(!modal.open||box!==$('#syncCalendar3'))return
 dialog('Calendar subscription',blank('One-way updates for open tasks, planned workouts, deadlines, exams, application follow-ups and reminders. Times use the calendar’s local time zone. Your calendar app decides when to refresh.')+
 blank('Keep the link private. Anyone with it can read these event titles and dates. Disconnect to stop future downloads. Previously saved events may remain.')+
 (result.token?'<label>Copy this link now<input id="privateCal" readonly value="'+esc(location.origin+'/api/calendar.ics?key='+result.token)+'"></label>'+btn('vCopyCalendar','Copy link','primary'):
 result.linked?blank('Subscription link active. To replace a lost link, disconnect it first.'):btn('vCreateCalendar','Create private link','primary'))+
 (result.token||result.linked?btn('vRevokeCalendar','Disconnect','outline'):'')+
 '<h3>Subscribe by URL</h3>'+blank('Paste the link into the calendar’s subscription field. Use the same calendar on your phone and laptop. Edits in your calendar do not change Daybloom.')+btn('lifeCalendar','Download tasks instead','link'))
}
function removeProfile3(){
 if(!profile)return
 dialog('Delete Daybloom account',blank('Permanently remove @'+profile.handle+', personal records, login, backups and private links. This cannot be undone. Messages and files already shared, reports, active room history and copies on other devices may remain.')+
 btn('export','Export your data first','soft')+field('Current password','pass','','password','required autocomplete="current-password"')+field('Type DELETE to confirm','confirm','','text','required autocomplete="off"'),v=>{
 if(v.confirm!=='DELETE'||Object.keys(pending).length||room){toast('Type DELETE, leave any study room and wait for sync.');return false}
 const button=$('#modal button[type=submit]')
 button.disabled=true
 ;(async()=>{
 const proof=await openKey(profile.handle,v.pass,false,null,true)
 const result=await communityAPI('deleteAccount',{proof,confirm:v.confirm})
 if(!result.deleted)throw Error('Deletion unavailable')
 tutorAuth=null;signedOut=true;quietRoom();spLogout()
 localStorage.removeItem(queueKey);sessionStorage.removeItem(roomKey)
 await deviceKey('delete').catch(()=>{})
 clearMarker();logouts?.postMessage(account);location.replace('/welcome')
 })().catch(e=>{button.disabled=false;toast(e.message)})
 return false
 },'Permanently delete account')
}
async function reconnect3(){
 if(file||signedOut||!account)return
 if(!online||Object.keys(pending).length)sync()
 if(offlineDevice&&window.caches){
  try{
   const response=await fetch('/offline-shell',{cache:'no-store'})
   if(response.ok&&response.headers.get('X-Daybloom-Shell')==='1'&&offlineDevice&&!signedOut)await (await caches.open('bloom-shell-v1')).put('/offline-shell',response)
  }catch{}
 }
}
window.addEventListener('online',reconnect3)
async function refreshPush3(){
 try{
  if(file||signedOut||!account||window.Notification?.permission!=='granted')return
  const reg=await navigator.serviceWorker?.getRegistration()
  const sub=await reg?.pushManager?.getSubscription()
  if(!sub)return
  const status=await communityAPI('pushInfo',{endpoint:sub.endpoint,renew:true})
  if(!status.linked&&(localStorage.getItem('messageEnabled'+account)||localStorage.getItem('voiceEnabled'+account)))toast('Reconnect browser alerts in Settings.')
 }catch{}
}
window.addEventListener('online',async()=>{
 if(!room||!onCall())return
 const code=room.code
 await loadRelay(code)
 if(room?.code!==code||!onCall())return
 for(const m of room.members){
  const state=connections.get(m.call)
  if(state?.failed)repairPeer(m,state)
 }
})
