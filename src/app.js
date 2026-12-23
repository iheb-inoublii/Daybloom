const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=(name,size=20)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+(icons[name]||'')+'</svg>'
const logo='<svg viewBox="0 0 40 40" width="36" height="36">'+Array.from({length:8},(_,i)=>'<ellipse rx="5.6" ry="10" cx="20" cy="10" transform="rotate('+45*i+' 20 20)" fill="#7355ed"/>').join('')+'<circle cx="20" cy="20" r="6" fill="#ffcf60"/></svg>'
const btn=(a,t,c='',tip='')=>`<button type="button" class="${c}" data-action="${esc(a)}" ${tip?'aria-label="'+esc(tip)+'" title="'+esc(tip)+'"':''}>${t}</button>`
const ib=(a,i,t,c='',s=19)=>btn(a,icon(i,s),'ib '+c,t)
const pad=n=>String(n).padStart(2,'0'), day=(d=new Date())=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
const shift=(date,n)=>{let d=new Date(date+'T12:00');d.setDate(d.getDate()+n);return day(d)}
const fmt=(date,opts={month:'short',day:'numeric'})=>new Date(date+'T12:00').toLocaleDateString('en-US',opts)
const clock=n=>pad(Math.floor(n/60))+':'+pad(n%60),minutes=s=>+s.slice(0,2)*60 + +s.slice(3,5)
const duration=m=>m>=60?Math.floor(m/60)+'h'+(m%60?' '+m%60+'m':''):m+' min'
const dateLabel=d=>d===day()?'Today':d===shift(day(),1)?'Tomorrow':fmt(d,{month:'short',day:'numeric',year:'numeric'})
const cats={German:['languages','purple'],Career:['briefcase-business','blue'],Study:['graduation-cap','gold'],Health:['heart-pulse','mint'],Fitness:['dumbbell','pink'],Personal:['leaf','teal'],Work:['laptop','blue']}
const nav={'Revision notes':'notebook-pen','Memorization Studio':'brain',Money:'chart-column',News:'book-open',Recipes:'utensils',Library:'book-open',Games:'trophy','Study Center':'graduation-cap','Life Missions':'target','Health log':'heart-pulse','My day':'sun','Planner':'calendar-days','Focus':'timer','Notes & quiz':'notebook-pen',Habits:'sprout','Phone break':'smartphone-off','Study rooms':'users',Friends:'messages-square',Fitness:'dumbbell',German:'languages',Training:'activity',Career:'briefcase-business',Garden:'sprout',Insights:'chart-column',Progress:'chart-no-axes-column',Reminders:'bell'}
const uid=()=>crypto.randomUUID(), file=location.protocol==='file:',modal=$('#modal')
let data={},pending={},page='My day',date=day(),today=date,filter='All',tab='Workouts',range=7,busy=false,ready=false,online=true,quiz,exercise='',localTimer,toastId,draftSubmit,alerted=new Set(),alerts=[],menu=false
const find=id=>data[id]||{}, all=k=>Object.values(data).filter(x=>x.kind===k),tasks=d=>all('task').filter(t=>t.date===d).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99')||Number(b.high)-Number(a.high))
const remove=id=>({id,del:true}),sum=(a,map)=>a.reduce((s,x)=>s+map(x),0)
const reminders=()=>all('reminder').filter(r=>!r.done).sort((a,b)=>a.when.localeCompare(b.when))
const chip=c=>`<span class="chip ${cats[c][1]}">${icon(cats[c][0],14)}${c}</span>`
const progress=n=>`<div class="track"><div style="width:${n}%"></div></div>`
const empty=(i,t,sub='')=>`<div class="empty">${icon(i,30)}<strong>${t}</strong>${sub}</div>`
const title=(t,right='')=>`<div class="row heading"><h2>${t}</h2>${right}</div>`
const tabs=(action,options,chosen)=>`<div class="tabs">${options.map(t=>btn(action+':'+t,t,chosen==t?'on':'')).join('')}</div>`
function toast(t){clearTimeout(toastId);let el=$('#toast');if(modal.open)modal.appendChild(el);el.setAttribute?.('role','status');el.textContent=t;el.className='show';toastId=setTimeout(()=>el.className='',3500)}
modal.addEventListener('close',()=>{if(!modal.open&&modal.querySelector?.('#phoneRing')?.id==='phoneRing')document.body.appendChild($('#phoneRing'));if(!modal.open&&interviewSession)endInterview();if(modal.contains($('#toast')))document.body.appendChild($('#toast'))})
function samples(){
 const a=[['Review German vocabulary','German',25,'09:00'],['Update my CV','Career',45,'10:00'],['Complete a coding lesson','Study',50,'11:00'],['Go to the gym','Fitness',60,'16:00'],['Evening walk','Health',20,'18:00']]
 return [{id:'prefs',kind:'prefs'},...a.map(([name,cat,min,time],i)=>({id:'demo'+i,kind:'task',date:day(),name,cat,min,time,example:true,high:false})),
 {kind:'note',id:'german',name:'German essentials',cat:'German',body:'die Bewerbung = job application\ndas Vorstellungsgespräch = job interview\ndie Erfahrung = experience\ndie Fähigkeit = skill',example:true},
 {kind:'reminder',id:'example',name:'Review German flashcards',when:day()+'T19:00',example:true}]
}
function change(...items){
 cardCache=null
 for(let x of items){if(x.id==='timer')x.focusRevision=Date.now();if(x.kind==='reminder'&&!x.del)x.alertAt=Date.parse(x.when);if(x.del)delete data[x.id];else data[x.id]=x;pending[x.id]=x}
 try{if(file)localStorage.daybloom=JSON.stringify(data);else localStorage[queueKey]=JSON.stringify(pending)}catch{toast('Storage unavailable. Keep this tab open.')}
 if(file)pending={}
 render();sync()
}
let syncWatermark=null,syncAccount='',syncDelay=15000,syncNext=0,syncSnapshotAt=0,backupWarned=false
async function sync(){
 if(file||busy||!account||signedOut)return
 busy=true
 let sent=Object.values(pending).slice(0,100)
 while(sent.length>1&&JSON.stringify(sent).length>600000)sent=sent.slice(0,Math.ceil(sent.length/2))
 try{
 const current=account
 const headers={'X-Daybloom':current}
 if(ready&&current===syncAccount&&syncWatermark!==null&&Date.now()-syncSnapshotAt<1800000)headers['X-Record-Cursor']=syncWatermark
 const res=await personalFetch('/api/data',sent.length?{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(sent),signal:AbortSignal.timeout(12000)}:{headers:{...headers,'X-Active':document.hidden?'0':'1'},cache:'no-store',signal:AbortSignal.timeout(12000)})
 if(current!==account||signedOut)return
 if(res.status===401||res.status===403){lockAccount();return}
 if(!res.ok)throw Error()
 const wasOwner=hubOwner
 hubOwner=res.headers.get('X-Dashboard')==='1';if(hubOwner)nav.Admin='users';else delete nav.Admin;const rows=await res.json(),delta=res.headers.get('X-Records')==='changes'
 if(current!==account||signedOut||!Array.isArray(rows))return
 if(res.headers.get('X-Backup')==='failed'&&!backupWarned){backupWarned=true;toast('Changes synced. Daily backup failed and will retry on the next edit.')}
 const watermark=res.headers.get('X-Record-Cursor')
 syncDelay=delta&&!rows.length&&!sent.length?Math.min(syncDelay*2,60000):15000
 syncNext=Date.now()+syncDelay
 if(delta&&!rows.length&&!sent.length&&online&&wasOwner===hubOwner)return
 const prev=delta?null:JSON.stringify(data)
 const changed=delta&&rows.some(x=>x.del?!!data[x.id]:JSON.stringify(data[x.id])!==JSON.stringify(x))
 sent.forEach(x=>{if(pending[x.id]===x)delete pending[x.id]})
 if(delta){
  data={...data}
  for(const row of rows){if(row.del)delete data[row.id];else data[row.id]=row}
 }else{
  data=Object.fromEntries(rows.map(x=>[x.id,x]))
  syncSnapshotAt=Date.now()
 }
 syncWatermark=watermark;syncAccount=current
 for(let x of Object.values(pending)){if(x.del)delete data[x.id];else data[x.id]=x}
 localStorage[queueKey]=JSON.stringify(pending)
 let refresh=!ready||!online||wasOwner!==hubOwner||(delta?changed:prev!==JSON.stringify(data))
 if(!refresh&&cardCache)cardCache=data
 online=ready=true
 if(offlineDevice&&(refresh||sent.length))deviceKey("snapshot",data).catch(()=>{offlineDevice=false;toast("Offline copy could not update.")})
 if(!data.prefs){if(!modal.open)signup()}else if(refresh){render();if(!firstLoad){firstLoad=true;miniRoute();resumeRoom();refreshPush3();if(offlineDevice)reconnect3()}}
 }catch{
 online=false
 if(!ready&&await resumeOffline())return
 if(!ready)$('#app').innerHTML=empty('cloud-off','Could not load Daybloom. Check your connection or sign in again.',btn('retry','Retry','primary'))
 else render()
 }finally{busy=false;if(online&&!signedOut&&Object.keys(pending).length)sync()}
}
const xp=x=>x.kind==='memoReward'?5:x.kind==='questBonus'?15:['habitDay','detox'].includes(x.kind)?5:x.kind==='task'&&x.done?10:x.kind==='focus'?20:x.kind==='set'||x.kind==='review'&&x.correct?5:x.kind==='weight'?5:0
function score(){
 const total=sum(Object.values(data),xp),active=new Set(Object.values(data).filter(x=>xp(x)||x.kind==='restDay'||x.kind==='freeze').map(x=>x.finished||x.date))
 let streak=0,d=active.has(day())?day():shift(day(),-1)
 while(active.has(d)){streak++;d=shift(d,-1)}
 return {total,level:Math.floor(total/100)+1,streak}
}
function goto(p,library=false){if(!library&&p==='Fitness'&&page!==p&&all('set').length){tab='My lifts';myLiftQuery='';myLiftGroup='All muscles'}if(p!==page){if(p==='Revision notes'){revDone=false;revQuery=''}if(p==='Admin')hubStats=null;if(p==='News'&&Date.now()-(hubNewsData?.time||0)>900000)hubNewsData=null;readThread='';if(page==='Friends')stopTyping()}if(p!=='Focus')document.body?.classList?.remove('immerse');if(modal.open)modal.close();if(p==='Friends')socialAt=0;if(p==='Library'&&bookOwner===account&&!bookBusy)bookRefresh();if(p==='Reminders'||p==='Study rooms'&&!room)loadInvites().catch(()=>{});page=p;if(room)lastSync=Math.min(lastSync,Date.now()-21000);date=day();filter='All';menu=false;window.scrollTo(0,0);render()}
function render(){
 if(!ready||!data.prefs)return
 let openStages=page==='Life Missions'&&document.querySelectorAll?$$('.lifeCard details[open]').map(d=>d.id):[]
 let chatActive=page==='Study rooms'&&room&&document.activeElement?.closest?.('#chatForm')
 let {total,level,streak}=score(),home=page==='My day'
 let action=({Habits:['habit','Add habit'],Progress:['reflect','Check in'],'My day':['task','Add task'],Planner:['task','Add task'],Fitness:tab==='Body weight'?['weight','Log weight']:tab==='Workouts'?['gymAdd','Log sets']:null,Reminders:['reminder','Add reminder'],'Notes & quiz':['note','New note']})[page]
 customize()
 let pages={'My apps':miniLauncher,'Revision notes':revisionHome,'Memorization Studio':memoHome,Admin:hubAdmin,News:hubNews,Money:hubMoney,Recipes:recipePage,Library:bookLibrary,Games:arcadeHome,'Study Center':studyCenter,'Life Missions':lifePage,'Health log':healthLog,German:german,Training:trainingHub,Career:career,Garden:garden,Insights:analysisPage,Habits:habits,'Phone break':phonePage,'Study rooms':studio,Friends:friendsPage,'My day':dashboard,Planner:planner,Focus:focusPage,'Notes & quiz':notes,Fitness:fitness,Progress:stats,Reminders:reminderPage}
 $('#app').innerHTML=`
 ${menu?'<div class="shade" data-action="menu"></div>':''}
 <aside class="frame${prefs().frame||0} ${menu?'visible':''}"><div class="brand">${logo}Daybloom<small class="versionTag">4.1</small></div>
 <nav aria-label="Daybloom">${miniNav()}</nav>
 <div class="bottom">
 ${btn('rewards',`<div class="row"><i class="medal">${icon('trophy',22)}</i><div><b>Level ${level}</b><small>${total%100} / 100 XP</small></div>${icon('chevron-right',17)}</div>${progress(total%100)}`,'reward')}
 ${btn('settings',(prefs().photo?'<img class="miniPhoto" src="'+esc(prefs().photo)+'">':icon('circle-user-round'))+esc(data.prefs.name||'Account'),'settings')}</div></aside>
 <main><div class="wrap">${shareNotice()}<header class="row"><div class="flex">${ib('menu','menu','Menu','mobile')}<h1>${home?'Home':esc(page)}</h1></div>
 <div class="flex controls">${btn('lifeSearch','<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>','ib notification','Search Daybloom')}${btn('rewards',`<span class="fire">${icon('flame',21)}</span>${streak} <span class="wide">day${streak===1?'':'s'}</span>`,'streak','Daily streak')}${inviteBell()}${action?btn(action[0],icon('plus',19)+'<span>'+action[1]+'</span>','primary',action[1]):''}</div></header>
 ${!online?'<div class="banner">Offline · Changes queued on this device. '+btn('retry','Retry')+'</div>':''}
 ${alerts.length?'<div class="banner">'+icon('bell')+esc(alerts[0]) +ib('dismiss','x','Dismiss')+'</div>':''}
 <div id="musicBar"></div>${miniHeader()}${additions()}${pages[page]()}${page==='Phone break'?phoneExtra():''}${mobileDock()}${guideButton()}
 </div></main>`
 for(const key of openStages){const el=document.getElementById(key);if(el)el.open=true}
 if(room){syncSound();paintMusicStrip()}
 if(page==='Games')arcadeBind()
 paintTimer();paintExtras();paintDock();restClock();afterPlus();refreshJobs();loadFriendPhotos();moveScene()
 if(page==='Study rooms'&&room){bindChat();drawTiles();if(chatActive)$('#chatForm input')?.focus?.({preventScroll:true})}
}
function dashboard(){
 let list=tasks(day()),done=list.filter(t=>t.done).length,pct=list.length?Math.round(done/list.length*100):0
 let h=new Date().getHours(),g=h<12?'morning':h<18?'afternoon':'evening'
 return `<section class="hero dbHero">${groveArt(h<6||h>=20?3:h>=17?2:h<10?10:0,score().total)}<i class="dbMist"></i>${dbWeather()}<div class="hello">
 <div class="date">${esc(prefs().seasonBadge||"")}${icon('calendar-days',17)}${fmt(day(),{weekday:'long',month:'long',day:'numeric',year:'numeric'})}</div>
 <h2>Good ${g}${data.prefs.name?', '+esc(data.prefs.name):''}!</h2>
 <div class="goal"><div class="row"><span>${done} of ${list.length} tasks completed</span><strong>${pct}%</strong></div>${progress(pct)}</div></div>${myDayFriend()}</section>
 ${prefs().showStart&&!data.workspace4?'<div class="banner">'+btn('miniStart','Choose your favorite apps','link')+ib('dbDismiss','x','Dismiss welcome')+'</div>':''}${miniHomeTop()}<div class="grid miniToday"><div class="stack"><section class="card taskcard">${title("Today’s tasks",miniShown('Daily plan')?btn('go:Planner','Planner','link'):btn('plan','Plan my day','soft'))}
 <div class="filters">${['All','To do','Done'].map((f,i)=>btn('filter:'+f,f+' <small>'+[list.length,list.length-done,done][i]+'</small>',filter===f?'chosen':'')).join('')}</div>
 ${taskRows(list.filter(t=>filter==='All'||Boolean(t.done)===(filter==='Done')))}
 ${btn('task',icon('plus',18)+'Add task','link add')}</section>
 ${prefs().hideHabits||!miniShown('Habits')?'':habitPreview()}</div>
 <div class="stack">${sideWidgets()}</div></div>`
}
function taskRows(list){
 return list.map(t=>`<div class="task ${t.done?'done':''}">
 ${btn('done:'+t.id,t.done?icon('check',15):'','check',t.done?'Mark incomplete':'Complete '+t.name)}
 ${btn('task:'+t.id,`<b>${esc(t.name)}${t.high?' <span class="important">★</span>':''}</b><div class="meta">${chip(t.cat)}${data[t.mission]?'<span>'+icon('target',14)+esc(data[t.mission].name)+'</span>':''}<span>${icon('clock',14)}${page==='Planner'&&t.date!==date?fmt(t.date)+' · ':''}${t.time?t.time+' · ':''}${duration(t.min)}</span></div>`,'taskname')}
 ${data[t.chapter]?btn('studyOpen:'+t.chapter,'Review','link'):''}${t.done?'':ib('focus:'+t.id,'play','Focus on '+t.name,'round',15)}${ib('task:'+t.id,'ellipsis','Task options','muted',20)}</div>`).join('')||empty('list-checks',filter==='Done'?'No completed tasks yet':filter==='To do'?'All caught up!':'A clear schedule','')
}
function planner(){
 const start=shift(date,-((new Date(date+'T12:00').getDay()+6)%7))
 return `<section class="card">${title(fmt(date,{month:'long',year:'numeric'}),'<div class="flex">'+ib('week:-7','chevron-left','Previous week')+btn('today','Today','soft')+ib('week:7','chevron-right','Next week')+'</div>')}
 <div class="week">${Array.from({length:7},(_,i)=>{let d=shift(start,i);return btn('date:'+d,fmt(d,{weekday:'short'})+'<b>'+Number(d.slice(8))+'</b><i class="'+(tasks(d).length?'dot':'')+'"></i>',date===d?'selected':'')}).join('')}</div>
 <div class="row heading"><input aria-label="Choose date" type="date" id="daypick" value="${date}">${btn('plan',icon('wand-sparkles',17)+'Plan my day','soft')}</div>
 ${taskRows(tasks(date))}${btn('task',icon('plus')+'Add task','link add')}</section>
 <section class="card gap">${title('Unfinished from earlier days')}${taskRows(all('task').filter(t=>!t.done&&t.date<date).sort((a,b)=>b.date.localeCompare(a.date)))}</section>`
}
function dialog(t,content,submit,save='Save',id=''){
 const fromSettings=modal.open&&modal.querySelector('.prefHub')&&t!=='Settings'
 if(typeof memoExit==='function')memoExit()
 if(interviewSession)endInterview()
 if(modal.contains($('#toast')))document.body.appendChild($('#toast'))
 if(modal.querySelector?.('#phoneRing')?.id==='phoneRing')document.body.appendChild($('#phoneRing'))
 modal.innerHTML=`<form><div class="row heading">${fromSettings?ib('settings','chevron-left','Back to settings'):''}<h2>${t}</h2>${ib('close','x','Close')}</div>${content}
 ${submit?`<footer>${id?ib('delete:'+id,'trash-2','Delete','danger'):''}<button class="primary" type="submit">${save}</button></footer>`:''}</form>`
 draftSubmit=submit
 if(!modal.open)modal.showModal()
 if(phoneRing)phonePanel()
 modal.scrollTop=0
}
modal.onsubmit=e=>{e.preventDefault();if(!draftSubmit)return;let v=Object.fromEntries(new FormData(e.target));for(let k in v)if(k!=='pass')v[k]=v[k].trim()
 for(let el of e.target.querySelectorAll('[required]'))if(!v[el.name]){el.focus();toast('Fill out '+el.name);return}
 if(draftSubmit(v)!==false)modal.close()}
const field=(label,name,val='',type='text',extra='required')=>`<label>${label}<input type="${type}" name="${name}" value="${esc(val)}" ${extra}></label>`
const select=(label,name,list,val)=>`<label>${label}<select name="${name}">${list.map(k=>'<option '+(k===val?'selected':'')+'>'+esc(k)+'</option>').join('')}</select></label>`
const group=(...a)=>'<div class="group">'+a.join('')+'</div>'
const category=c=>select('Category','cat',Object.keys(cats),c||'Personal')
const check=(n,l,val)=>`<label class="inline"><input name="${n}" type="checkbox" ${val?'checked':''}>${l}</label>`
function taskForm(id,initial){
 let t=initial||find(id)
 dialog(id?'Edit task':'Add task',field('Task','name',t.name,'text','required autofocus maxlength="110" placeholder="What do you want to do?"')+group(category(t.cat),field('Minutes','min',t.min||25,'number','required min=1 max=1440'))+group(field('Date','date',t.date||date,'date'),field('Start time','time',t.time,'time',''))+field('Deadline (optional)','deadline',t.deadline,'date','')+missionChoice(t)+check('high','High priority',t.high)+check('fixed','Keep this start time when planning',t.fixed)+check('notify','Remind me at the start',t.notify),v=>{
 if(v.time&&minutes(v.time)+Number(v.min)>1440){toast('Choose a time that finishes before midnight');return false}
 if((v.fixed||v.notify)&&!v.time){toast('Choose a start time');return false}
 let row={...t,...v,id:id||uid(),kind:'task',min:+v.min,high:!!v.high,fixed:!!v.fixed,notify:!!v.notify,example:false}
 applyMission(row)
 if(page==='Planner')date=row.date
 filter='All';change(row,...taskAlert(row));toast('Task saved for '+dateLabel(row.date))
 },id?'Save changes':'Add task',id)
}
function taskAlert(t){let id='alert_'+t.id;return t.notify&&t.time&&!t.done?[{id,kind:'reminder',task:t.id,name:t.name,when:t.date+'T'+t.time}]:data[id]?[remove(id)]:[]}
function plan(){return plan3()}
function oldPlan(){
 let list=tasks(date).filter(t=>!t.done)
 if(!list.length){taskForm();return}
 let start=date===day()?Math.max(480,Math.ceil(minutes(new Date().toTimeString())/5)*5):540
 dialog('Plan my day','<p>Schedule open tasks by priority, keeping fixed appointments in place. Review your timeline before saving.</p>'+group(field('Start at','start',clock(Math.min(1439,start)),'time'),field('Break (minutes)','gap',5,'number','required min=0 max=180')),({start,gap})=>{
 let fixed=list.filter(t=>t.fixed),cursor=minutes(start),rows=[]
 if(fixed.some((f,i)=>i>0&&minutes(f.time)<minutes(fixed[i-1].time)+fixed[i-1].min)){toast('Fixed tasks overlap. Adjust their times first.');return false}
 for(let t of list.filter(t=>!t.fixed).sort((a,b)=>+b.high-+a.high)){
 for(let f of fixed){let x=minutes(f.time);if(cursor+t.min+(+gap)>x&&cursor<x+f.min+(+gap))cursor=x+f.min+(+gap)}
 if(cursor+t.min>1440){toast('Tasks run past midnight. Choose an earlier start or move a task.');return false}
 rows.push({...t,time:clock(cursor)});cursor+=t.min+(+gap)
 }
 dialog('Your schedule',[...fixed,...rows].sort((a,b)=>a.time.localeCompare(b.time)).map(t=>'<div class="line"><strong>'+t.time+'</strong> '+esc(t.name)+' · '+duration(t.min)+(t.fixed?' (fixed)':'')+'</div>').join('')+btn('plan','Adjust times','link'),()=>{change(...rows,...rows.flatMap(taskAlert));toast('Schedule saved')},'Apply schedule')
 return false
 },'Preview schedule')
}
const modes={'Focus':25,'Short break':5,'Long break':15}
const timer=()=>data.timer||{kind:'timer',id:'timer',mode:'Focus',left:1500,round:0}
const remaining=t=>t.end?Math.max(0,Math.ceil((t.end-Date.now())/1000)):t.left
function focusCard(){
 let t=timer(),going=t.end||t.left<modes[t.mode]*60
 return `<section class="card focuscard">${title(icon('timer',22)+'Focus timer',page==='Focus'?btn('go:My day','My day','link'):ib('go:Focus','expand','Open focus mode','muted',17))}
 ${tabs('mode',Object.keys(modes),t.mode)}
 <div class="digits"></div>
 <div class="rounds">${[0,1,2,3].map(i=>'<i class="'+(i<t.round?'filled':'')+'"></i>').join('')}</div>
 ${page==='Focus'||t.task?btn('pick',icon('list-checks',17)+esc(find(t.task).name||'Choose a task')+icon('chevron-down',15),'pick'):''}
 ${page==="Focus"?check("studyFocus","Count as study time",t.study??(!t.task||["German","Study"].includes(find(t.task).cat))):""}<div class="timerbuttons">${btn('toggle',icon(t.end?'pause':'play',17)+(t.end?'Pause':going?'Resume':t.mode==='Focus'?'Start focus':'Start break'),'primary')}${ib('reset','rotate-ccw','Reset timer','outline')}${t.mode==='Focus'?'':ib('mode:Focus','skip-forward','Skip break','outline')}</div></section>`
}
function focusPage(){
 let list=all('focus').filter(x=>x.date===day()).sort((a,b)=>b.at-a.at)
 return `<div class="zen"><div class="tools" style="justify-content:flex-end;margin-bottom:12px">${btn('moreBlocker',icon('shield-check',16)+'<span id="blockerState">Set up website blocker</span>','soft')}${alertLabel()}</div>${focusCard()}<section class="card gap">${title("Today's sessions",'<b>'+duration(list.length*25)+'</b>')}
 ${list.map(x=>'<div class="line">'+icon('circle-check')+esc(x.name)+'<small>'+new Date(x.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+'</small></div>').join('')||empty('headphones','Ready when you are','Take a 5-minute break after each focus session and 15 minutes after four.')}</section></div>`
}
// The v2 extension accepts one deadline and rejects older revisions. Share
// the merged clock across tabs without turning a group round into a personal timer.
let lastBlockClock={}
function blockerClock(t,round,previous){
 const now=Date.now(),key='daybloom.blockClock.'+account
 let state=lastBlockClock.key===key?lastBlockClock:{}
 try{state=JSON.parse(localStorage.getItem(key))||state}catch{}
 const next={...state,key}
 if((t.focusRevision||0)>=(state.personalRev||0)){
  next.personalRev=t.focusRevision||0
  next.personal=t.mode==='Focus'?t.end||0:0
 }
 // Keep the first local deadline stable through polling jitter and End early.
 if(round&&!round.direct&&!round.game&&round.mins===25&&round.end>round.now){
  if(state.remote!==round.end){
   next.remote=round.end
   next.group=now+Math.min(1500000,round.end-round.now)
  }
 }else if(previous?.end&&previous.end===state.remote){
  next.remote=next.group=0
 }
 if(next.group<=now)next.remote=next.group=0
 const end=Math.max(next.personal||0,next.group||0)
 next.until=end>now?end:0
 if(next.until!==state.until)next.revision=Math.max(now,(state.revision||0)+1)
 if(JSON.stringify(next)!==JSON.stringify(state)){
  lastBlockClock=next
  try{localStorage.setItem(key,JSON.stringify(next))}catch{}
 }
 return [next.until,next.revision||0].join(',')
}
function paintTimer(round,previous){
 let t=timer(),left=remaining(t),time=clock(left)
 const root=document.documentElement
 if(root&&ready&&data.prefs&&!signedOut){
  const clockValue=blockerClock(t,round,previous)
  if(root.dataset.focusClock!==clockValue)root.dataset.focusClock=clockValue
  const label=$('#blockerState')
  if(label)label.textContent=root.dataset.blockerStatus||(/iPhone|iPad|iPod/.test(navigator.userAgent)?'iPhone app blocker':'Set up website blocker')
 }
 if($('.digits'))$('.digits').textContent=time
 if($('.live'))$('.live').textContent=t.end?time:''
 document.title=(t.end?time+' · ':'')+'Daybloom · '+page
}
function switchTimer(mode,task,start=false){
 let t=timer()
 function apply(){
 change({...t,mode,study:task===t.task?t.study:undefined,round:t.round===4&&mode==='Focus'?0:t.round,left:modes[mode]*60,task,end:start?Date.now()+modes[mode]*60000:0})
 if(start){goto('Focus');toast('Focus session started')}
 }
 if((t.end||t.left<modes[t.mode]*60)&&remaining(t)>0)dialog('Reset current timer?','<p>This ends the current session without logging it.</p>',apply,'Continue')
 else apply()
}
function sound(){
 try{
 if(!localTimer||localTimer.state==='closed')localTimer=new (window.AudioContext||window.webkitAudioContext)()
 localTimer.resume().catch(()=>{})
 }catch{}
}
const alertDefaults={timers:true,messages:true,reminders:true,other:true,volume:70,tone:'Chimes',repeat:true}
let alertPrefs={...alertDefaults},alertBus=null,lastRoomAlarm=0,lastPhoneAlarm=0
try{Object.assign(alertPrefs,JSON.parse(localStorage.daybloomSound||'{}'))}catch{}
const alertLabel=()=>btn('alarmSettings',icon(alertPrefs.volume&&[alertPrefs.timers,alertPrefs.reminders,alertPrefs.messages,alertPrefs.other].some(Boolean)?'volume-2':'volume-x',17)+'Sounds','soft')
function armAudio(){
 if(alertPrefs.volume&&localTimer?.state!=='running')sound()
}
window.addEventListener('click',armAudio,true)
window.addEventListener('keydown',armAudio,true)
function chime(kind,p=alertPrefs,preview=false){
 const key=kind==='focus'||kind==='break'?'timers':kind
 if(!p.volume||(!preview&&!p[key]))return false
 try{
 const ctx=localTimer
 if(!ctx||ctx.state==='closed'||(!preview&&ctx.state!=='running'))return false
 const melody={focus:[523,659,784,1047],break:[880,659,523],reminders:[659,988,659],messages:[740,1109],other:[784,988]}[kind]
 const soft=p.tone==='Gentle',bell=p.tone==='Bell',step=soft ? .29 : .2
 const bus=ctx.createGain()
 bus.gain.value=(p.volume/100)*.36
 bus.connect(ctx.destination)
 if(kind!=='messages'){alertBus?.disconnect();alertBus=bus}
 const start=ctx.currentTime+.03,rounds=p.repeat&&key!=='messages'&&key!=='other'?2:1
 for(let r=0;r<rounds;r++)melody.forEach((hz,i)=>{
 const time=start+r*(melody.length*step+.8)+i*step
 const o=ctx.createOscillator(),gain=ctx.createGain()
 o.type=bell?'triangle':'sine'
 o.frequency.value=hz*(soft ? .75 : bell ? 1.25 : 1)
 o.connect(gain);gain.connect(bus)
 gain.gain.setValueAtTime(0,time)
 gain.gain.linearRampToValueAtTime(.8,time+(soft ? .065 : .012))
 gain.gain.exponentialRampToValueAtTime(.0001,time+.9)
 o.start(time);o.stop(time+.92)
 if(r===rounds-1&&i===melody.length-1)o.onended=()=>{bus.disconnect();if(alertBus===bus)alertBus=null}
 })
 return true
 }catch{return false}
}
function alarmSettings(){
 const p=alertPrefs
 dialog('Alert sounds',select('Sound','tone',['Chimes','Gentle','Bell'],p.tone)+
 '<label><span>Volume · <output id="alarmLevel">'+p.volume+'%</output></span><input name="volume" type="range" min="0" max="100" step="5" value="'+Number(p.volume)+'" style="padding:0;accent-color:var(--purple)"></label>'+
 strip(...['focus','break','reminders','messages'].map((k,i)=>btn('alarmPreview:'+k,icon('play',14)+['Focus','Break','Reminder','Message'][i],'soft')))+
 check('timers','Focus and break timers, including study rooms',p.timers)+check('reminders','Reminders and scheduled tasks',p.reminders)+check('other','Rest timers, phone breaks and call notifications',p.other)+check('messages','Friend and study room messages',p.messages)+check('calls','Ringing and connected sounds',p.calls!==false)+strip(btn('phonePreview:calling','Ringing','soft'),btn('phonePreview:connected','Connected','soft'))+check('repeat','Play timers and reminders twice',p.repeat)+
 '<small>These sounds play in this browser while Daybloom is open. Interact with the page once after opening it. When the app is closed or asleep, background alerts use your device notification settings.</small>',v=>{
 alertPrefs={tone:v.tone,volume:+v.volume,timers:!!v.timers,reminders:!!v.reminders,other:!!v.other,messages:!!v.messages,calls:!!v.calls,repeat:!!v.repeat}
 alertBus?.disconnect();silencePhone()
 try{localStorage.daybloomSound=JSON.stringify(alertPrefs);toast('Sound settings saved')}catch{toast('Saved for this tab only')}
 render()
 },'Save sounds')
 const slider=modal.querySelector('[name=volume]')
 slider.oninput=()=>{$('#alarmLevel').textContent=slider.value+'%'}
}
async function previewChime(kind){
 const form=modal.querySelector('form'),v=new FormData(form)
 if(!+v.get('volume')){alertBus?.disconnect();return toast('Raise the volume to hear a preview.')}
 sound()
 try{await localTimer.resume()}catch{}
 if(!modal.open||form!==modal.querySelector('form'))return
 if(localTimer?.state!=='running'||!chime(kind,{tone:v.get('tone'),volume:+v.get('volume'),repeat:v.has('repeat')},true))toast('Allow audio for this site and try again.')
}
function extraAlarms(){
 if(room?.end&&room.end!==lastRoomAlarm){
 const left=room.end-Date.now()-roomClock
 if(left<=0){
 lastRoomAlarm=room.end
 if(left>-10000)notify(room.mins===25?'Study room · Focus complete':'Study room · Break complete',room.mins===25?'focus':'break',room.end)
 }
 }
 const end=data.unplug?.end
 if(end&&end!==lastPhoneAlarm&&end<=Date.now()){
 lastPhoneAlarm=end
 if(Date.now()-end<10000)notify('Phone break complete','other',end)
 }
}
function notify(text,kind='other',stamp=0){
 let fresh=!stamp||Date.now()-stamp<120000
 if(stamp&&fresh&&localTimer?.state==='running')try{
 const key='daybloomChime_'+kind
 if(localStorage.getItem(key)===String(stamp))fresh=false
 else localStorage.setItem(key,String(stamp))
 }catch{}
 if(fresh){
 const audible=chime(kind)
 try{
 if('Notification'in window&&Notification.permission==='granted')new Notification('Daybloom',{body:text,silent:audible||!alertPrefs.volume||!alertPrefs[['focus','break'].includes(kind)?'timers':kind]})
 }catch{}
 }
 alerts.push(text);render()
}
function tick(){
 if(!ready||!data.prefs)return
 extraAlarms();checkCardTime();morningCheck();memoReminder()
 if(restUntil&&Date.now()>=restUntil){restUntil=0;notify('Rest complete')}
 if(today!==day()){if(date===today)date=day();today=day();render()}
 let t=timer()
 if(t.end&&remaining(t)===0){
 const before=workBefore()
 let focus=t.mode==='Focus',round=focus?t.round+1:t.round===4?0:t.round,mode=focus?(round===4?'Long break':'Short break'):'Focus'
 change({...t,round,mode,left:modes[mode]*60,end:0},...focus?[{id:'session'+t.end,kind:'focus',date:day(new Date(t.end-1)),at:t.end,study:t.study??(!t.task||['German','Study'].includes(find(t.task).cat)),cat:find(t.task).cat||'Personal',name:find(t.task).name||'Focus session'}]:[])
 if(focus)cheerForWork(before,'Focus complete!')
 notify(focus?'Session complete! +20 XP · Time for a '+modes[mode]+' minute break.':'Break complete. Ready to focus?',focus?'focus':'break',t.end)
 }
 paintTimer();paintExtras();refreshRecall()
 for(let r of reminders()){
 let key=r.id+r.when
 if(!r.example&&Date.parse(r.when)<=Date.now()&&!alerted.has(key)){alerted.add(key);notify('Reminder · '+r.name,'reminders',Date.parse(r.when))}
 }
}
function reminderCard(){
 let list=reminders().slice(0,3)
 return `<section class="card reminders">${title(icon('bell',20)+'Reminders',ib('reminder','plus','Add reminder','outline',17))}
 ${list.map(r=>reminderLine(r,true)).join('')||btn('reminder','Set your first reminder','link')}
 ${reminders().length>3?btn('go:Reminders','View all','link'):''}</section>`
}
function reminderLine(r,compact=false){
 let d=r.when.slice(0,10),due=Date.parse(r.when)<=Date.now()&&!r.done
 return `<div class="line reminder">${btn('rdone:'+r.id,r.done?icon('check',15):'','check',r.done?'Reopen reminder':'Complete reminder')}
 ${btn('reminder:'+r.id,'<b>'+esc(r.name)+'</b><small class="'+(due?'danger':'')+'">'+dateLabel(d)+' · '+r.when.slice(11)+(r.example?' · Example':due?' · Due':'')+(r.deadline?' · Deadline '+dateLabel(r.deadline):'')+'</small>','taskname')}
 ${compact?'':ib('ics:'+r.id,'calendar-plus','Download calendar alert','outline')}</div>`
}
function reminderPage(){
 let done=all('reminder').filter(r=>r.done)
 return `<div id="chatInbox">${messageInbox()}</div><div id="inviteList">${lobbyInvites()}</div><section class="card gap">${title('Upcoming',btn('notifications',icon('bell',16)+'Alerts','soft'))}
 ${strip(alertLabel(),btn('dayCardsAlerts','Card reminders','soft'))}<p>Choose Alerts to set up background reminders on this device. You can also download reminders to your calendar.</p>
 ${reminders().map(r=>reminderLine(r)).join('')||empty('calendar-check','You’re all caught up')}</section>
 ${done.length?'<section class="card gap">'+title('Completed')+done.map(r=>reminderLine(r)).join('')+'</section>':''}`
}
function reminderForm(id){
 let r=find(id)
 if(r.task&&data[r.task])return taskForm(r.task)
 dialog(id?'Edit reminder':'Add reminder',field('Milestone or event','name',r.name,'text','required autofocus maxlength=120 placeholder="Register for my German exam"')+field('Remind me on','when',r.when||shift(day(),1)+'T09:00','datetime-local')+field('Deadline (optional)','deadline',r.deadline,'date','')+(id?btn('ics:'+id,icon('calendar-plus')+'Download saved calendar alert','link'):'')+'<p>Use your device’s local time. For alerts while closed, open Reminders → Alerts or download a calendar alert.</p>',v=>{
 if(v.deadline&&v.deadline<v.when.slice(0,10)){toast('Choose a reminder on or before the deadline');return false}
 change({...v,id:id||uid(),kind:'reminder'});toast('Reminder saved')
 },'Save reminder',id)
}
function download(name,content,type){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function ics(r){
 let stamp=d=>d.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
 let clean=s=>s.replace(/[\\,;]/g,c=>'\\'+c).replace(/[\r\n]/g,' ')
 download('Daybloom.ics',['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Daybloom//Planner//EN','BEGIN:VEVENT','UID:'+r.id+'@daybloom','DTSTAMP:'+stamp(new Date()),'DTSTART:'+stamp(new Date(r.when)),'DURATION:PT15M','SUMMARY:'+clean(r.name),r.deadline?'DESCRIPTION:Deadline '+r.deadline:'DESCRIPTION:Daybloom','BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+clean(r.name),'TRIGGER:PT0S','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n'),'text/calendar')
}
function cards(note,pictures){
 let lines=note.body.split(/\n+/).flatMap(line=>{
 if(/\{\{c\d+::/i.test(line))return ankiPairs(line.split('\t')[0],'').map(pair=>pair.join('\t'))
 return line.includes('\t')||studyPair(line)?[line]:line.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ])/)
 }).map(x=>x.trim()).filter(Boolean)
 return imageDeck(note,lines.map((s,i)=>{
 let m=s.includes('\t')?s.match(/^([^\t]+)\t(.+)$/):studyPair(s)||s.match(/^(.+?)\s*(?:=|:| — | - |→)\s*(.+)$/)
 let q,a
 if(m){q=m[1].trim();a=m[2].trim()}
 else{let words=s.match(/[\p{L}\p{N}ß-]+/gu)||[];let w=words.sort((a,b)=>b.length-a.length)[0]
 if(!w||words.length<2){q='Recall item '+(i+1)+' from '+note.name;a=s}
 else{q=s.replace(w,'_____');a=w}}
 let key=note.id+'|'+i+'|'+q+'|'+a,record=note.memory?.[key]
 return {q,a,key,due:record?.due||0,level:record?.level||0,note:note.id}
 }),pictures).map(recallCard)
}
function notes(){
 let list=all('note').reverse(),setAll=list.flatMap(cards)
 return revisionShortcut()+recallDashboard(setAll)+`<div class="notelist">
 ${list.map(n=>{let set=cards(n);return `<section class="card">${title(chip(n.cat),ib('note:'+n.id,'pencil','Edit note'))}<h2>${esc(n.name)}</h2><div class="note">${esc(n.body)}</div><p>${set.filter(c=>c.level>=3).length} / ${set.length} memorized</p>
 <div class="row wrapline">${btn('studyPics:'+n.id,'Image answers','soft')}${btn('note:'+n.id,'Open note','link')}${btn('quiz:'+n.id,icon('brain')+'Quiz me','soft')}</div></section>`}).join('')||empty('book-open','Write a note to make your first quiz.')}</div>`
}
function noteForm(id){
 const n=find(id),owner=id||uid(),initial=all('quizPicture').filter(p=>p.owner===owner),draft=new Map()
 dialog(id?'Study note':'New note',field('Title','name',n.name,'text','required maxlength=90 autofocus')+category(n.cat||'German')+
 '<div class="row wrapline"><b>Quiz answers</b><button type="button" class="soft" id="addNotePic">+ Image answer</button></div><div id="notePics"></div><datalist id="notePrompts"></datalist>'+
 '<label>Notes (optional with images)<textarea name="body" maxlength="7000" placeholder="der Beruf = profession">'+esc(n.body)+'</textarea></label><small>Use question = answer, tab-separated pairs, or Anki cloze like {{c1::Berlin}}. Use the same question above to replace a text answer with a picture.</small>',v=>{
 const note={...v,id:owner,kind:'note',libFrom:n.libFrom,libTo:n.libTo,examples:n.examples},pics=[],questions=new Set()
 for(const [row,p] of draft){
 const q=row.querySelector('.picQ').value.trim(),caption=row.querySelector('.picCaption').value.trim()
 if(!q||questions.has(q)){row.querySelector('.picQ').focus();toast('Enter a unique question for each picture.');return false}
 if(p.loading||!p.photo){row.querySelector('input[type=file]').focus();toast(p.loading?'Wait for the picture to finish loading.':'Choose an image or remove the empty answer.');return false}
 questions.add(q)
 const old=initial.find(x=>x.id===p.id)
 pics.push({id:p.id,owner,kind:'quizPicture',photo:p.photo,q,caption,version:old&&old.photo===p.photo&&old.q===q?old.version:uid()})
 }
 if(!v.body&&!pics.length){toast('Add notes or an image answer.');return false}
 const set=cards(note,pics)
 if(set.length>150){toast('Keep each note to 150 cards or fewer');return false}
 note.memory=Object.fromEntries(set.filter(c=>n.memory?.[c.key]).map(c=>[c.key,n.memory[c.key]]))
 change(note,...all("noteReview").filter(m=>m.note===owner&&!set.some(c=>c.rid===m.id)).map(m=>remove(m.id)),...pics.filter(p=>!initial.some(x=>x.id===p.id&&x.version===p.version&&x.caption===p.caption)),...initial.filter(p=>!pics.some(x=>x.id===p.id)).map(p=>remove(p.id)));toast('Note saved · '+set.length+' cards ready')
 },'Save note',id)
 const add=$('#addNotePic'),list=$('#notePics'),area=modal.querySelector('textarea')
 if(!add||!area)return
 const prompts=()=>{$('#notePrompts').innerHTML=cards({id:owner,body:area.value,name:n.name||'note'},[]).slice(0,150).map(x=>'<option value="'+esc(x.q)+'"></option>').join('')}
 area.oninput=prompts
 function insert(old){
 const p={id:old?.id||uid(),photo:old?.photo||''},row=document.createElement('div')
 row.className='notePic'
 row.innerHTML='<div class="row"><b>Image answer</b><button type="button" class="link">Remove</button></div><label>Question<input class="picQ" list="notePrompts" maxlength="500" placeholder="Choose or type a question" value="'+esc(old?.q)+'"></label><label>Picture · JPG, PNG or WebP up to 16 MB<input type="file" accept="image/jpeg,image/png,image/webp"></label><div role="status">'+quizImg(p.photo)+'</div><label>Caption (optional)<input class="picCaption" maxlength="200" value="'+esc(old?.caption)+'"></label>'
 const upload=row.querySelector('input[type=file]'),preview=row.querySelector('[role=status]')
 row.querySelector('button').onclick=()=>{draft.delete(row);row.remove()}
 upload.onchange=async()=>{
 if(!upload.files.length)return
 p.loading=upload.disabled=true;preview.textContent='Preparing image…'
 try{p.photo=await resizePhoto(upload.files[0],true);preview.innerHTML=quizImg(p.photo)}
 catch(e){p.photo='';preview.textContent=e.message}
 finally{p.loading=upload.disabled=false}
 }
 draft.set(row,p);list.appendChild(row)
 if(!old){prompts();row.querySelector('.picQ').focus();row.scrollIntoView({block:'nearest'})}
 }
 initial.forEach(insert)
 add.onclick=()=>insert()
 prompts()
}
const numField=(l,n,v,step='1',max=2000)=>field(l,n,v,'number','required min="'+step+'" max="'+max+'" step="'+step+'"')
function fitForm(kind,id){
 let x=find(id),lift=kind==='set'
 dialog(lift?'Exercise log':'Body weight',field('Date','date',x.date||day(),'date','required max="'+day()+'"')+(lift?field('Exercise','name',x.name||exercise,'text','required list="exercises" maxlength=90 placeholder="Bench press" autofocus')+'<datalist id="exercises">'+[...new Set(all('set').map(x=>x.name))].map(s=>'<option>'+esc(s)+'</option>').join('')+'</datalist>'+group(field('Weight (kg)','kg',x.kg,'number','required min=0 step=0.01 max=2000'),numField('Reps','reps',x.reps),numField('Sets','sets',x.sets||1,1,100)):'<p>One entry per day. Saving again updates the measurement.</p>'+numField('Weight (kg)','kg',x.kg,'0.01')),v=>{
 let row={...v,kind,id:lift?id||uid():'kg'+v.date,kg:+v.kg}
 if(lift){row.name=all('set').find(s=>s.name.toLowerCase()===v.name.toLowerCase())?.name||v.name;exercise=row.name;row.reps=+v.reps;row.sets=+v.sets}
 if(!lift&&id&&id!==row.id&&data[row.id]){toast('That date already has an entry');return false}
 tab=lift?'Workouts':'Body weight'
 change(row,...id&&id!==row.id?[remove(id)]:[]);toast('Entry saved')
 },'Save entry',id)
}
function graph(points,unit){
 if(!points.length)return empty('activity','Your chart will appear here','Log an entry to get started.')
 let max=Math.max(...points.map(x=>x.v)),min=Math.min(...points.map(x=>x.v)),span=max-min||1
 let coords=points.map(({v},i)=>[points.length===1?300:12+i*576/(points.length-1),max===min?80:150-(v-min)*132/span])
 return `<div class="plot"><div class="row"><small>High · ${max} ${unit}</small><small>Low · ${min} ${unit}</small></div>
 <svg viewBox="0 0 600 170" width="100%" role="img" aria-label="Progress in ${unit}"><path stroke="#eeeaf9" d="M0 16H600M0 82H600M0 149H600"/><polyline points="${coords.join(' ')}" fill="none" stroke="#7054eb" stroke-width="3"/>${coords.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="5" fill="#7054eb"><title>'+points[i].d+' · '+points[i].v+' '+unit+'</title></circle>').join('')}</svg>
 <div class="row"><small>${fmt(points[0].d)}</small><small>${fmt(points.at(-1).d)}</small></div></div>`
}
function fitness(){
 if(tab!=='Body weight')return gymPage()
 let lift=tab==='Workouts',list=all(lift?'set':'weight').sort((a,b)=>b.date.localeCompare(a.date)),names=[...new Set(list.map(s=>s.name))]
 if(lift&&!names.includes(exercise))exercise=names[0]||''
 let entries=list.filter(s=>!lift||s.name===exercise)
 let points=[...new Set(entries.map(s=>s.date))].reverse().map(d=>({d,v:Math.max(...entries.filter(x=>x.date===d).map(x=>x.kg))})).slice(-30)
 return liftTabs()+`<section class="card gap">${title(lift?'Heaviest lift by day':'Daily weight',points.length?'<strong>'+points.at(-1).v+' kg</strong>':'')}
 ${lift&&names.length?select('Exercise','exercise',names,exercise):''}${graph(points,'kg')}</section>
 <section class="card gap">${title(lift?'Workout history':'Weigh-ins')}${list.map(x=>'<div class="line"><small>'+dateLabel(x.date)+'</small><b>'+(lift?esc(x.name):'')+'</b><span>'+x.kg+' kg'+(lift?' · '+x.sets+' × '+x.reps+' reps':'')+'</span>'+ib(x.kind+':'+x.id,'pencil','Edit entry')+'</div>').join('')||btn(lift?'set':'weight',icon('plus')+'Log '+(lift?'exercise':'weight'),'link')}</section>`
}
function bars(values,days,unit){
 let max=unit==='/ 5'?5:Math.max(1,...values.map(v=>v??0))
 return '<div class="bars">'+values.map((v,i)=>'<div title="'+fmt(days[i])+' · '+(v??'–')+' '+unit+'"><small>'+(v??'–')+'</small><i style="height:'+(v==null?0:Math.max(2,v*128/max))+'px"></i><small>'+fmt(days[i],{weekday:'short'})+'</small></div>').join('')+'</div>'
}
function stats(){
 let days=Array.from({length:range},(_,i)=>shift(day(),i+1-range)),list=Object.values(data).filter(x=>days.includes(x.finished||x.date)),sessions=list.filter(x=>x.kind==='focus'),done=list.filter(x=>x.kind==='task'&&x.done),reviews=list.filter(x=>x.kind==='review')
 return lifeSummary()+tabs('range',['7 days','14 days'],range+' days')+`<div class="notelist">
 ${wellnessCharts(days)}
 <section class="card">${title('Focus minutes',duration(sessions.length*25))}${bars(days.map(d=>sessions.filter(x=>x.date===d).length*25),days,'min')}</section>
 <section class="card">${title('Tasks completed',done.length)}${bars(days.map(d=>done.filter(x=>x.finished===d).length),days,'tasks')}</section>
 <section class="card">${title('Focus by category')}${Object.keys(cats).map(c=>{let count=sessions.filter(x=>x.cat===c).length;return count?'<div class="row line">'+chip(c)+duration(count*25)+'</div>'+progress(100*count/sessions.length):''}).join('')||empty('timer','Finish a focus session to see your breakdown.')}</section>
 <section class="card">${title('Activity')}${[['XP earned',sum(list,xp)],['Quiz answers recalled',reviews.filter(r=>r.correct).length+' / '+reviews.length],['Gym sets',sum(list.filter(x=>x.kind==='set'),x=>x.sets)],['Weigh-ins',list.filter(x=>x.kind==='weight').length]].map(([l,v])=>'<div class="row line">'+l+'<b>'+v+'</b></div>').join('')}</section></div>`
}
function rewards(){
 let {level,streak,total}=score()
 dialog('Your rewards','<div class="question">'+icon('trophy',40)+'<h2>Level '+level+' · '+total+' XP</h2>'+progress(total%100)+'<p>'+streak+' day streak · '+(100-total%100)+' XP to level up</p></div>'+strip(btn('go:Garden','Visit garden','primary'),btn('groveLedger','XP breakdown','soft'))+'<p>Earn 10 XP per completed task, 20 per focus session and 5 for each recalled card, exercise entry, daily weigh-in, completed habit or phone break.</p>'+[[10,'sprout','First steps'],[100,'award','Building momentum'],[250,'flame','On fire'],[500,'mountain','Peak performer'],[1000,'gem','Daybloom champion']].map(([n,i,t])=>'<div class="line">'+icon(total>=n?i:'lock')+t+'<small>'+(total>=n?'Unlocked':n+' XP')+'</small></div>').join(''))
}
function settingsItem(action,glyph,label,value=''){
 return btn(action,icon(glyph,19)+'<span>'+label+'</span>'+(value?'<small>'+esc(value)+'</small>':'')+icon('chevron-right',16),'prefItem')
}
function settingsGroup(label,content){
 return content?'<section class="prefSection"><h3>'+label+'</h3><div class="prefList">'+content+'</div></section>':''
}
function settings(){
 const p=prefs(),row=settingsItem
 const owner=!profile&&!file&&(hubOwner||location.hash==='#owner')
 const personal=row('moreCustomize','sun-moon','Appearance',p.mode||'Automatic')+
 row('miniHome','layout-grid','Customize Home')+row('notifications','bell','Notifications & sounds')+
 (profile?row('lifeOffline','cloud-off','Offline planner'):'')
 const accountRows=row('dbPrivacy','lock','Privacy & sharing')+
 (!file?row('moreAccount','shield-check','Security & backups'):'')+
 row('miniData','folders','Manage data')+
 (owner?row(hubOwner?'go:Admin':'hubClaim','chart-column',hubOwner?'Admin dashboard':'Owner setup'):'')
 dialog('Settings','<div class="prefHub">'+profileCard()+
 (file||!online?'<small class="prefNotice">'+(file?'Local copy on this device':'Offline · Changes queued')+'</small>':'')+
 settingsGroup('Preferences',personal+row('miniLinks','star','Personal shortcuts'))+settingsGroup('Account',accountRows)+
 '<div class="prefBottom">'+btn('miniSupport','Help & feedback','link')+
 (!file?'<a target="_top" id="signout" href="'+esc(profile?'/welcome':outLink)+'">Sign out</a>':'')+'</div></div>')
}
function settingsSubpage(a){
 const row=settingsItem
 if(a==='miniSupport')return dialog('Help & feedback','<div class="prefList">'+row('dbWelcome','book-open','Getting started')+
 row('amToggle','message-circle',prefs().hideHelper?'Show help chat':'Hide help chat')+
 row('betaFeedback','messages-square','Send feedback')+row('betaTerms','file-text','Privacy & terms')+'</div>')
 if(a==='miniData')return dialog('Manage data','<div class="prefList">'+row('export','download','Export data','JSON')+
 (Object.values(data).some(x=>x.example)?row('clear','trash-2','Remove starter examples'):'')+'</div>'+
 (profile?'<div class="prefBottom">'+btn('vDelete','Delete account','danger')+'</div>':''))
 if(a==='miniLinks')return dialog('Personal shortcuts','<div class="prefList">'+row('go:Garden','sprout','Garden & rewards')+row('go:Progress','chart-column','Progress')+row('go:Insights','lightbulb','Insights')+row('vQuests','target','Daily quests')+row('betaPlan','calendar-days','Build a plan')+row('dbTools','list-checks','Day tools')+'</div>')
}
document.addEventListener('change',e=>{
 if(e.target.name==='studyFocus')change({...timer(),study:e.target.checked})
 if(e.target.id==='daypick'&&e.target.value){date=e.target.value;render()}
 if(e.target.name==='exercise'){exercise=e.target.value;render()}
})
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-action]');if(!b)return
 const [a,id]=b.dataset.action.split(':'),x=find(id),t=timer()
 if(a.startsWith('beta'))return betaAction(a,id).catch(()=>toast('Could not complete this action. Please try again.'))
 if(a==='miniStart')return miniChoose(true)
 if(a.startsWith('mini'))return miniAction(a,id)
 if(a.startsWith('am'))return morningAction(a,id)
 if(a.startsWith('yt'))return ytControl(a)
 if(a.startsWith('revise'))return revisionAction(a,id)
 if(a.startsWith('memo'))return memoAction(a,id)
 if(a.startsWith('radio'))return radioAction(a,id)
 if(a.startsWith('hub'))return hubAct(a,id).catch(e=>toast(e.message))
 if(['dePhrase','deRun','deRetry','deGood','deHard'].includes(a))return deAction(a,id)
 if(a.startsWith('meal'))return mealAction(a,id)
 if(a.startsWith('tc'))return tutorAction(a,id)
 if(a.startsWith('lib'))return bookAction(a,id).catch(e=>toast(e.message))
 if(a.startsWith('gv'))return gameControls(a)
 if(a==='roomHang'&&room?.game)return gameCallEnd()
 if(a.startsWith('arc'))return arcadeClick(a,id).catch(e=>{if(e.name!=='AbortError')toast(e.message)})
 if(a.startsWith('hunt'))return huntAction(a,id)
 if(a.startsWith('phone')&&['phoneAnswer','phoneDial','phoneEnd','phonePreview'].includes(a))return phoneAction(a,id).catch(e=>toast(e.message))
 if(a==='callSpeaker'||a==='callOutput')return callSpeaker(a==='callOutput').catch(e=>{if(e.name!=='NotAllowedError')toast('Could not change call audio. Try your device volume controls.')})
 if(a==='roomHang'&&room?.direct)return endPhone()
 if(['voiceOn','voiceOff','messageOn','messageOff'].includes(a))return editPush(a).catch(e=>toast(e.message))
 if(a==='alarmSettings')return alarmSettings()
 if(a==='alarmPreview')return previewChime(id)
 if(a.startsWith('study'))return studyAction(a,id).catch(e=>toast(e.message))
 if(a.startsWith('life'))return lifeAction(a,id).catch(e=>toast(e.message))
 if(a==='dockSize'){dockSmall=!dockSmall;paintDock();return}
 if(a==='dockBack'){goto(room?.game?'Games':'Study rooms');$('.meeting')?.scrollIntoView?.({block:'center'});return}
 if(a==='returnCall')return returnCall(id)
 if(a==='dismissCall')return dismissCall(missedCalls().find(c=>c.seq===+id))
 if(a==='openChat')return openChat(id)
 if(a==='closeChatAlert'){$('#chatNotice').hidden=true;return}
 if(a==='addReaction'||a.startsWith('pickEmoji'))return Promise.resolve(optionsForMessage(id,a)).catch(e=>toast(e.message))
 if(a==='dbDismiss')return change({...prefs(),showStart:false})
 if(a.startsWith('db'))return bloomAction(a,id,b).catch(e=>toast(e.message))
 if(a.startsWith('talk'))return talkAction(a,id,b).catch(e=>toast(e.message))
 if(a.startsWith('msg'))return messageAction(a,id,b)
 if(a.startsWith('more'))return moreAction(a,id).catch(e=>toast(e.message))
 if(a.startsWith('gym'))return gymAction(a,id,b)
 if(a.startsWith('friend'))return friendAction(a,id)
 if(a==='mediaUpload')return roomUpload(id)
 if(a==='roomListen'||a==='roomResumeAudio')return toggleSound(a==='roomResumeAudio')
 if(a==='mp3Play')return localListen()
 if(a==='photoRetry')return loadMedia('cover').catch(e=>toast(e.message))
 if(a==='forgot')return passwordHelp()
 if(a==='recoveryEmail')return recoverySettings().catch(e=>toast(e.message))
 if(await extraAction(a,id,x,b))return
 if(a==='menu'){menu=!menu;render()}
 if(a==='retry')sync()
 if(a==='go')goto(id)
 if(a==='week'){date=shift(date,Number(id));render()}
 if(a==='today'||a==='date'){date=id||day();render()}
 if(a==='filter'){filter=id;render()}
 if(a==='task')taskForm(id)
 if(['vQuests','vClaim','vReview','vCV','vFreeze','vSeason'].includes(a))return vAction(a)
 if(a==='vDelete')return removeProfile3()
 if(a==='vCalendar'||a==='vCreateCalendar'||a==='vRevokeCalendar')return calendar3(a==='vCalendar'?'status':a==='vCreateCalendar'?'create':'revoke').catch(e=>toast(e.message))
 if(a==='vCopyCalendar'){
 const el=$('#privateCal')
 el.select()
 return navigator.clipboard.writeText(el.value).then(()=>toast('Copied private link')).catch(()=>toast('Use Copy on the selected link'))
 }
 if(a==='plan')return plan()
 if(a==='done'){
 const before=workBefore()
 let row={...x,example:false,done:!x.done,finished:x.done?'':day()}
 change(row,...taskAlert(row))
 const completed=!x.done&&data[x.mission]&&lifeTasks(x.mission).every(t=>t.done)
 if(x.done){document.getElementById?.('workCheer')?.remove?.();toast('Task reopened')}
 else cheerForWork(before,completed?'Mission complete!':'Task complete!')
 }
 if(a==='close')modal.close()
 if(a==='delete')dialog('Delete entry?','<p>'+esc(x.name||x.date)+(x.kind==='habit'?' and its streak history':'')+' will be removed.</p>',()=>{change(remove(id),...all('noteReview').filter(m=>m.note===id).map(m=>remove(m.id)),...all('quizPicture').filter(p=>p.owner===id).map(p=>remove(p.id)),...x.kind==='job'?[remove('job_'+id)]:[],...all('habitDay').filter(m=>m.habit===id).map(m=>remove(m.id)),...taskAlert({...x,notify:false}));toast('Deleted')},'Delete')
 if(a==='settings')settings()
 if(a==='rewards')goto('Garden')
 if(a==='clear')dialog('Remove examples?','<p>This clears untouched example tasks, the sample note and example reminder. Your own entries stay.</p>',()=>change(...Object.values(data).filter(x=>x.example).map(x=>remove(x.id))),'Remove examples')
 if(a==='export')download('daybloom-'+day()+'.json',JSON.stringify(data,null,2),'application/json')
 if(a==='focus'){sound();switchTimer('Focus',id,true)}
 if(a==='mode'&&id!==t.mode||a==='reset')switchTimer(id||t.mode,t.task)
 if(a==='toggle'){sound();if(t.end&&!remaining(t))return tick();change({...t,left:remaining(t),end:t.end?0:Date.now()+1000*t.left})}
 if(a==='pick')dialog('Focus on',btn('choose','No task','outline')+tasks(day()).filter(t=>!t.done).map(t=>btn('choose:'+t.id,esc(t.name),'line')).join(''))
 if(a==='choose'){change({...t,task:id||'',study:undefined});modal.close()}
 if(a==='dismiss'){alerts.shift();render()}
 if(a==='reminder')reminderForm(id)
 if(a==='rdone')change({...x,done:!x.done,example:false})
 if(a==='ics')ics(x)
 if(a==='notifications')return alertSettings().catch(e=>toast(e.message))
  if(a==='note')noteForm(id)
 if(a==='quiz')return recallStart(id==='due'?all('note').flatMap(cards):cards(x),id==='due'?'due':'all')
 if(a==='reveal')return showCard('show')
 if(a==='buddyVisit')return dialog(esc(groveFriend(groveCurrent()).name),'<div style="width:120px;margin:auto">'+grovePet(groveCurrent(),groveFriend(groveCurrent()).bond)+'</div>'+strip(btn('go:Garden','Visit garden','primary'),btn('grovePick','Switch pet','soft'))+strip(btn('groveMeal','Feed','soft'),btn('grovePlay','Play','soft'),btn('groveWalk','Explore','soft'),btn('groveRest','Rest','soft')))
 if(a.startsWith('sp')&&/^sp[A-Z]/.test(a))return spAction(a,id).catch(spError)
 if(a.startsWith('tunes'))return tunesAction(a)
 if(a.startsWith('grove'))return groveAction(a,id)
 if(a.startsWith('dayCards'))return dailyAction(a,id)
 if(a.startsWith('rc'))return recallAction(a,id)
 if(a==='set'||a==='weight')fitForm(a,id)
 if(a==='fitness'){tab=id;render()}
 if(a==='range'){range=parseInt(id);render()}
})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu){menu=false;render()}})
modal.addEventListener('click',e=>{if(e.target===modal)modal.close()})
// EXTRAS
if(file){
 ready=true;data=JSON.parse(localStorage.daybloom||'{}')
 if(!data.prefs)change(...samples());else render()
}else{
 startApp().catch(()=>accountPage(false,'Please allow browser storage to continue.'));setInterval(()=>{if(!document.hidden&&Date.now()>=syncNext)sync()},15000)

 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
}
setInterval(tick,500)
