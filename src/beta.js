// The preview uses disposable examples only. It never calls change() or an account API.
function betaTour(){
 const demo=['Review five German cards','Finish a 25-minute focus block','Take a short walk']
 dialog('Try a day in Daybloom','<p>Guest preview · Nothing here is saved.</p><div id="betaCount"></div>'+demo.map((t,i)=>check('demo'+i,t,false)).join('')+
 '<div class="betaSample"><small>LEARN · GERMAN</small><h2>die Bewerbung</h2><details><summary>Show answer</summary><p>Job application</p><p>Ich schicke heute meine Bewerbung ab.</p></details></div>'+
 '<small>Choose a tool to explore</small><div class="miniChecks">'+miniApps.map(x=>btn('betaExample:'+x.id,miniGlyph(x)+x.name,'outline')).join('')+'</div><p id="betaDescription" role="status"></p>'+btn('betaSignup','Create a free account','primary'))
 const paint=()=>{
  const n=modal.querySelectorAll('input:checked').length
  $('#betaCount').innerHTML='<b>'+n+' of 3 tasks complete</b>'+progress(100*n/3)
 }
 modal.querySelectorAll('input').forEach(el=>el.onchange=paint);paint()
}
function betaPolicies(){
 dialog('Privacy & terms','<h3>Your data</h3><p>Daybloom stores personal records under your account. Devices can keep sign-in details, preferences and queued changes. Optional offline access saves a local copy. On shared devices, sign out before leaving.</p><p>Personal record backups cover up to seven active days. They exclude chats and uploaded files. Feedback includes an account identifier and is visible to the site owner.</p><h3>Sharing</h3><p>People in a room can see what you share. Anyone signed in can join listed public rooms. Calls can connect devices directly. Optional features may send requests to providers for speech, news, jobs, GIFs, music, email or call relays.</p><h3>Community rules</h3><p>Share only content you have permission to share. No harassment, spam or impersonation. Respect other people’s privacy. Report abuse through Profile and Beta feedback. The owner can suspend accounts.</p><p>During beta, keep a separate copy of important work. Open Profile and Account settings to manage your data.</p>'+btn('close','Done','soft'))
}
function betaFeedback(){
 dialog('Beta feedback',select('Type','category',['Suggestion','Bug','Safety report'],'Suggestion')+'<label>What happened?<textarea name="comment" required maxlength="900" rows="5" placeholder="What were you trying to do?"></textarea></label><small>Your report and account identifier go to the site owner. Leave out passwords, keys and sensitive personal details.</small><small id="betaSent" role="status"></small>',v=>{
  const status=$('#betaSent'),send=modal.querySelector('[type=submit]')
  send.disabled=true;status.textContent='Sending…'
  hubRequest('feedback',v).then(()=>{if(status.isConnected){modal.close();toast('Thank you. Feedback sent.')}}).catch(()=>{send.disabled=false;status.textContent='Could not send. Check your connection or wait before trying again.'})
  return false
 },'Send feedback')
}
function betaInbox(s){
 const reports=[...(s.reports||[]),...(s.feedback||[])]
 const dayRate=n=>{
  const cohort=s.accounts.filter(x=>x.created&&s.now-x.created>=(n+1)*86400000&&s.now-x.created<59*86400000)
  const back=cohort.filter(x=>x.days.includes(day(new Date(x.created+n*86400000)))).length
  return cohort.length?back+' / '+cohort.length:'—'
 }
 return pane('Beta check-in',hubMetrics([['Day 1 returns',dayRate(1)],['Day 7 returns',dayRate(7)],['Recent reports',reports.length]])+'<small>Returns count eligible password accounts created in the past 59 days.</small>'+
 '<details class="betaSample"><summary>Feedback and safety reports</summary>'+reports.map(x=>'<section><b>'+esc(x.category)+'</b><small> · '+esc(new Date(x.created).toLocaleDateString())+' · '+esc(x.member.slice(0,8))+'</small><p dir="auto">'+esc(x.comment)+'</p>'+strip(btn((x.category==='User report'?'betaResolveReport:':'betaResolve:')+x.id,'Dismiss','soft'),s.accounts.some(u=>u.key===x.member)?btn('hubUser:'+x.member,'Review account','link'):'')+'</section>').join('')+(reports.length?'':blank('No open reports.'))+'</details>'+btn('betaSetup','Service setup','link'))
}
function betaSetup(){
 dialog('Owner setup','<p>Keep the current Daybloom address. Configure secret values in the hosting environment, never in chat or the repository. Check current provider pricing and spending limits before enabling each service.</p>'+
 '<h3>1. Email</h3><p>Verify a sender in Brevo. Create a transactional API key and save it as BREVO_API_KEY. Set DAYBLOOM_FROM to the verified email address. Test signup, verification and password reset with a spare inbox.</p>'+
 '<h3>2. Calls</h3><p>Create a TURN key in Cloudflare Realtime. Store the key ID in TURN_KEY_ID and its secret in TURN_KEY_API_TOKEN. Test a call between Wi-Fi and mobile data.</p>'+
 '<h3>3. Scheduled alerts</h3><p>Keep VAPID_JWK unchanged. Set a random CRON_SECRET and have a trusted scheduler call GET /api/wake every minute with an Authorization header containing Bearer followed by a space and that secret. Never include secrets in the URL. Enable alerts on each device and test with the tab closed.</p>'+
 '<h3>4. Before inviting people</h3><p>Test backups, review safety reports and try signing in on a second device. Use the device browser menu to install Daybloom. On iPhone, use Safari, Share, then Add to Home Screen.</p>'+btn('moreAccount','Check services and backups','soft'))
}
function betaPlan(){
 const options=data.planOptions||{}
 dialog('Build my first plan',select('Main goal','goal',Object.keys(cats),'Study')+field('What are you working on?','topic','','text','required maxlength="70" placeholder="German for interviews"')+
 group(field('Available from','start',options.start||'09:00','time'),field('Finish by','end',options.end||'18:00','time'))+
 select('Time to spend','budget',['15 minutes','30 minutes','60 minutes','90 minutes'],'30 minutes')+
 '<small>We’ll fit a short plan around existing tasks. Review it before saving.</small>',v=>{
  const start=minutes(v.start),end=minutes(v.end)
  if(end<=start){toast('Choose an end time after the start.');return false}
  const now=minutes(new Date().toTimeString()),d=now>=end-parseInt(v.budget)?shift(day(),1):day()
  const begin=d===day()?Math.max(start,now):start
  const items=tasks(d).filter(t=>t.time&&!t.done).map(t=>({...t,fixed:true}))
  const blocks={15:[10,5],30:[20,10],60:[25,25,10],90:[25,25,25,15]}[parseInt(v.budget)]
  const labels={German:['Listen and repeat','Role-play a conversation','Write example sentences'],Study:['Learn the key ideas','Test yourself','Explain without notes'],Career:['Find a matching job','Tailor your CV','Practice an interview'],Fitness:['Warm up','Train','Cool down']}
  const steps=blocks.map((min,i)=>({id:uid(),kind:'task',name:(i===blocks.length-1?'Review progress':(labels[v.goal]||['Start','Practice','Refine'])[i])+' · '+v.topic,date:d,cat:v.goal,min,done:false}))
  let planned
  try{planned=schedule3([...items,...steps],begin,end,5,'Peak early',d)}catch{toast('Check overlapping tasks in Planner first.');return false}
  const rows=planned.rows.filter(t=>!t.fixed)
  if(rows.length!==steps.length){toast('Choose a wider window including five-minute breaks.');return false}
  dialog('Your plan · '+esc(dateLabel(d)),rows.map(t=>listRow(t.name,t.time+' · '+duration(t.min))).join('')+btn('betaPlan','Change plan','link'),()=>{
   change(...rows,{...options,kind:'planOptions',id:'planOptions',start:v.start,end:v.end})
   goto('Planner');date=d;render()
  },'Add to Planner')
  return false
 },'Preview plan')
}
async function betaAction(a,id){
 if(a==='betaTour')return betaTour()
 if(a==='betaSignup'){modal.close();return accountPage(true)}
 if(a==='betaTerms')return betaPolicies()
 if(a==='betaExample'){
  const x=miniApps.find(t=>t.id===id)
  $('#betaDescription').textContent=x.description+' · '+x.pages.join(' · ');return
 }
 if(!ready||!account||signedOut)return
 if(a==='betaSession')return betaSession()
 if(a==='betaStory')return betaStory(Number(id)||0)
 if(a==='betaPartner'){goto('Friends');return friendAction('friendOpen',id)}
 if(a==='betaResolveReport'){await hubRequest('resolveReport',{id});return hubRefresh()}
 if(a==='betaPlan')return betaPlan()
 if(a==='betaFeedback')return betaFeedback()
 if(a==='betaSetup')return betaSetup()
 if(a==='betaResolve'){await hubRequest('resolve',{id});return hubRefresh()}
 if(a==='betaBackup'){
  const rows=await communityAPI('copy',{day:id})
  const valid=Array.isArray(rows)&&rows.length>0&&rows.every(r=>typeof r?.id==='string'&&typeof r.kind==='string')&&new Set(rows.map(r=>r.id)).size===rows.length
  if(!valid)return toast('This copy is empty or incomplete. Choose another date.')
  return dialog('Backup check',blank(esc(id)+' · '+rows.length+' readable records. No changes made.')+metrics([['Tasks',rows.filter(x=>x.kind==='task').length],['Notes',rows.filter(x=>x.kind==='note').length],['Lifts',rows.filter(x=>x.kind==='set').length]])+'<p>This checks structure and duplicate IDs. It cannot prove every item is present.</p>'+btn('lifeRestore:'+id,'Preview recovery','soft'))
 }
 if(a==='betaDeck'){
  const c=data[id]
  if(c?.kind!=='chapter')return
  const set=studyCards(c).filter(x=>!x.pic)
  if(!set.length)return toast('There are no text cards in this chapter.')
  const clean=t=>t.replace(/[\t\r\n]+/g,' ').replace(/^\s*[=+@-]/,m=>"'"+m)
  const text=set.map(x=>clean(x.q)+'\t'+clean(x.a)).join('\n')
  dialog('Share a deck',blank(set.length+' text cards. Images, grades and review history stay private. Check for personal information before sharing.')+'<textarea readonly rows="6">'+esc(text)+'</textarea><p>Send the file to a friend. They can use Import Anki in Notes & quiz.</p>',()=>{
   const url=URL.createObjectURL(new Blob([text],{type:'text/tab-separated-values'})),a=document.createElement('a')
   a.href=url;a.download='Daybloom-cards.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
  },'Download deck')
 }
}
function betaPartners(list){
 const topic=prefs().partner
 if(!topic)return '<h3>Study partners</h3>'+blank('Share one study topic in Sharing & status to find friends who selected the same topic.')
 const partners=list.filter(x=>x.partner===topic)
 return '<h3>Study partners · '+esc(topic)+'</h3>'+(partners.map(x=>{
  const contact=activeFriends().find(c=>!c.group&&c.label===x.label)
  return listRow(friendLabel(x.label),topic,contact?btn('betaPartner:'+contact.thread,'Message','soft'):'')
 }).join('')||blank('No friends have shared this topic yet.'))+btn('betaSession','Schedule a session','soft')
}
function betaSession(){
 const time=new Date(Date.now()+3600000)
 dialog('Schedule a study session',field('Topic','topic',prefs().partner||'','text','required maxlength=60')+
 field('Start in your local time','start',day(time)+'T'+clock(time.getHours()*60+time.getMinutes()),'datetime-local')+
 select('Duration in minutes','duration',['25','50','75','90'],'50')+check('notify','Remind me when it starts',true)+blank('This adds a task to your planner. Share the invitation with friends, then start a room when you meet.'),v=>{
  if(!Number.isFinite(Date.parse(v.start))||Date.parse(v.start)<=Date.now()){toast('Choose a future time.');return false}
  const [date,time]=v.start.split('T')
  if(minutes(time)+Number(v.duration)>1440||tasks(date).some(x=>!x.done&&x.time&&minutes(x.time)<minutes(time)+Number(v.duration)&&minutes(x.time)+Number(x.min)>minutes(time))){toast('Choose a free slot that ends by midnight.');return false}
  const t={kind:'task',id:uid(),name:'Study session · '+v.topic,date,time,min:Number(v.duration),cat:'Study',notify:!!v.notify,fixed:true,done:false}
  change(t,...taskAlert(t))
  const invite=t.name+' · '+new Date(v.start).toLocaleString([],{dateStyle:'medium',timeStyle:'short'})+' ('+Intl.DateTimeFormat().resolvedOptions().timeZone+') · '+t.min+' min. Meet in Daybloom Study rooms. I’ll share the code when we start. '+location.origin+'/?app=connect&rooms=1'
  dialog('Added to Planner','<p>Copy this invitation to send to your friends. No message has been sent.</p><textarea id="miniUrl" readonly rows="5">'+esc(invite)+'</textarea>'+strip(btn('miniCopy','Copy invitation','primary'),btn('go:Friends','Friends','soft')))
  return false
 },'Schedule')
}
function betaStory(offset){
 const today=new Date(),start=new Date(today.getFullYear(),today.getMonth()-offset,1)
 const days=Array.from({length:new Date(start.getFullYear(),start.getMonth()+1,0).getDate()},(_,i)=>shift(day(start),i)).filter(d=>d<=day())
 const stats=bloomStats(days),best=days.map(d=>[d,studied(d)]).sort((a,b)=>b[1]-a[1])[0]
 const pet=groveFriend(groveCurrent())
 dialog('Your month · '+fmt(day(start),{month:'long',year:'numeric'}),
 '<div class="betaSample"><small>'+esc(pet.name)+' · '+stats.points+' XP earned</small><h2>'+duration(stats.minutes)+' of study</h2><p>'+ (best?.[1]?'Most focused day · '+fmt(best[0])+' · '+duration(best[1]):'Start a focus block to record your first study day.')+'</p></div>'+
 metrics([['Tasks',stats.tasks],['Card reviews',stats.cards],['Workout days',stats.workouts]])+
 '<h3>'+stats.habits+' habit check-ins</h3>'+blank('Take time to rest. A rest day in Garden protects your streak.')+strip(btn('betaStory:'+(offset+1),'Previous month','outline'),offset?btn('betaStory:'+(offset-1),'Next month','soft'):'',btn('go:Garden','Garden','link')))
}


async function betaResize(file){
 if(file.type!=='image/jpeg'||file.size<250000||!window.createImageBitmap)return file
 let image
 try{
  image=await createImageBitmap(file)
  const scale=Math.min(1,1600/Math.max(image.width,image.height))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale))
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.84))
  if(blob?.size&&blob.size<file.size)return new File([blob],file.name,{type:'image/jpeg'})
 }catch{}finally{image?.close()}
 return file
}
