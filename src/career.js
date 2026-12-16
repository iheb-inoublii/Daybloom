const jobSteps=['Saved','Started','Applied','Interview','Offer','Accepted','Closed']
let jobFilter='All',jobView='Find jobs',jobResults=[],jobPage=0,jobFetched=0,jobBusy=false,jobError='',jobFailed=[],jobLastTry=0
const vacancyPrefs=()=>data.jobPreferences||{}
const jobSafe=u=>{try{const url=new URL(u);return url.protocol==='https:'&&!url.username&&!url.password?url.href:''}catch{return ''}}
const jobNorm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
const jobWords=v=>jobNorm(v).split(',').map(s=>s.trim()).filter(Boolean)
function jobMatches(x,p){
 const primary=jobNorm(x.name+' '+x.company),search=primary+' '+jobNorm(x.types),loc=jobNorm(x.location)
 const areas=jobWords(p.areas),roles=jobWords(p.roles),exclude=jobWords(p.avoid)
 if(roles.length&&!roles.some(w=>search.includes(w)))return false
 if(areas.length&&!areas.some(w=>loc.includes(w)||x.source==='Arbeitnow'&&['germany','deutschland'].includes(w)))return false
 if(exclude.some(w=>search.includes(w)))return false
 if(p.mode==='Remote'&&!x.remote||p.mode==='Hybrid'&&!x.hybrid)return false
 if(p.source&&p.source!=='All sources'&&p.source!==x.source)return false
 if(p.level==='Entry level'&&!/junior|entry.level|intern\b|internship|graduate|werkstudent|praktik|trainee|berufseinstieg|ausbildung/.test(search))return false
 if(p.level==='Senior'&&!/senior|lead|principal|staff |manager/.test(search))return false
 return true
}
function jobPreferences(){
 const p=vacancyPrefs()
 dialog('Job preferences',blank('Separate alternatives with commas. Leave fields blank to include everything.')+
 field('Role, company or skill','roles',p.roles,'text','maxlength=180 placeholder="Frontend, JavaScript, React"')+
 field('Location','areas',p.areas,'text','maxlength=160 placeholder="Berlin, Hamburg, EMEA"')+
 group(select('Work style','mode',['Any','Remote','Hybrid'],p.mode),select('Experience','level',['Any','Entry level','Senior'],p.level))+
 field('Exclude keywords','avoid',p.avoid,'text','maxlength=160 placeholder="Senior, lead"')+
 select('Source','source',['All sources','Arbeitnow','GitLab','Canonical','Stripe'],p.source)+
 check('auto','Refresh matches automatically while Daybloom is open',p.auto!==false)+
 blank('Search uses listing titles, tags, company and location. Remote roles can have country restrictions.'),v=>{
 jobPage=0;jobView='Find jobs';window.scrollTo(0,0)
 change({...v,id:'jobPreferences',kind:'jobPreferences',auto:!!v.auto})
 if(!jobFetched)refreshJobs(true)
 },'Save & search')
}
function career(){
 return '<div class="careerNav">'+tabs('huntView',['Find jobs','Applications','Prepare'],jobView)+'</div><div class="stack gap">'+
 (jobView==='Prepare'?careerPrep():jobView==='Applications'?jobTracker():'<section class="card" id="jobBoard">'+jobBoard()+'</section>')+'</div>'
}
function huntDigest(){
 if(!data.jobPreferences||vacancyPrefs().auto===false||!jobResults.length)return ''
 const tracked=new Set(all('job').map(j=>j.url))
 const hits=jobResults.filter(x=>!tracked.has(x.url)&&jobMatches(x,vacancyPrefs())),count=hits.length
 return count?pane('Job matches',blank(count+' untracked matches for your preferences.')+hits.slice(0,3).map(x=>'<div class="huntRow"><p>'+esc(x.name+' · '+x.company)+'</p>'+jobApply(x,'huntOpen:'+jobResults.indexOf(x))+'</div>').join('')+btn('huntBrowse','Browse matches','soft')):''
}
function paintJobs(){
 const digest=$('#huntDigest')
 if(page==='My day'&&digest)digest.innerHTML=huntDigest()
 const box=$('#jobBoard')
 if(page==='Career'&&box)box.innerHTML=jobBoard()
}
let jobNew=new Set(),jobNext=0,jobRestored=false
function related(x,p){
 return ['roles','areas','mode','source','level'].reduce((n,k,i)=>n+(p[k]&&jobMatches(x,{[k]:p[k]})?5-i:0),0)
}
function acceptListings(result){
 const seen=new Set(),previous=new Set(jobResults.map(x=>x.url))
 const jobs=result.jobs.filter(x=>{
  const code=jobNorm(x.name+'|'+x.company.replace(/linkedin$/i,'')+'|'+x.location)
  if(seen.has(code)||!jobSafe(x.url))return false
  seen.add(code);return true
 })
 if(!jobs.length)throw Error('Empty feed')
 if(result.checked>jobFetched){
  jobNew=new Set(jobs.filter(x=>previous.size&&!previous.has(x.url)).map(x=>x.url))
  if(jobNew.size)jobPage=0
 }
 jobResults=jobs;jobFetched=result.checked;jobFailed=result.failed||[]
}
async function liveListings(){
 let feed
 try{
  const response=await fetch('/api/vacancies',{signal:AbortSignal.timeout(9500),cache:'no-store'})
  if(response.ok)feed=await response.json()
 }catch{}
 if(!feed?.jobs?.length||feed.stale){
  const direct=await jobFeed(jobBoards.slice())
  return direct.jobs.length?direct:feed
 }
 if(feed.failed?.length){
  const extra=await jobFeed(jobBoards.filter(([name])=>feed.failed.includes(name)))
  feed.jobs=feed.jobs.concat(extra.jobs).sort((a,b)=>b.posted-a.posted)
  feed.failed=extra.failed
 }
 return feed
}
async function refreshJobs(force=false){
 if(jobBusy||!ready||!data.prefs||signedOut||file||!account)return
 const board=page==='Career'&&jobView==='Find jobs'
 if(!force&&(!board&&!data.jobPreferences||vacancyPrefs().auto===false&&(!board||jobLastTry)||Date.now()<jobNext))return
 jobLastTry=Date.now();jobBusy=true;jobError=''
 if(!jobRestored){
  jobRestored=true
  try{
   const saved=JSON.parse(localStorage.getItem('daybloomPublicJobs'))
   if(saved?.checked>Date.now()-86400000)acceptListings(saved)
  }catch{}
 }
 paintJobs()
 try{
  const result=await liveListings()
  if(!result?.jobs?.length||result.stale)throw Error('Sources unavailable')
  acceptListings(result)
  try{localStorage.setItem('daybloomPublicJobs',JSON.stringify(result))}catch{}
 }catch{
  jobError=(jobResults.length?'Showing saved listings. ':'Job sources are unavailable. ')+(vacancyPrefs().auto===false?'Try Refresh.':'Retrying in a minute.')
 }finally{
  jobNext=Date.now()+(jobError||jobFailed.length?60000:600000)
  jobBusy=false;paintJobs()
 }
}
setInterval(()=>{if(!document.hidden)refreshJobs()},15000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshJobs()})
window.addEventListener('online',()=>{if(jobError||jobFailed.length)jobNext=0;refreshJobs()})

function jobBoard(){
 const p=vacancyPrefs(),filters=[p.roles,p.areas,...[p.mode,p.level,p.source].filter(v=>v&&v!=='Any'&&v!=='All sources'),p.avoid?'Exclude '+p.avoid:''].filter(Boolean)
 const tracked=new Map(all('job').filter(j=>j.url).map(j=>[j.url,j]))
 const rows=jobResults.map((x,i)=>({x,i}))
 const matches=rows.filter(({x})=>jobMatches(x,p))
 const alternatives=!matches.length&&rows.length>0
 const list=alternatives?rows.filter(({x})=>jobMatches(x,{avoid:p.avoid})).sort((a,b)=>related(b.x,p)-related(a.x,p)):matches
 rank3(list)
 const pages=Math.max(1,Math.ceil(list.length/12));jobPage=Math.min(jobPage,pages-1)
 const count=list.filter(({x})=>!tracked.has(x.url)).length
 const state=jobBusy?'Checking listings…':jobFetched?'Checked '+new Date(jobFetched).toLocaleString():'Search recent vacancies from Arbeitnow, GitLab, Canonical and Stripe.'
 return '<div class="searchBanner">'+title('Your job search',btn('huntPrefs',icon('settings',15)+'Preferences','primary'))+
 btn('vCV',data.cvKeywords?.skills?.length?'CV matching on':'Match my CV','soft')+'<p>'+esc(filters.join(' · ')||'All roles and locations')+'</p><div class="huntRow"><small role="status">'+esc(state)+(p.auto===false?' · Auto-refresh off':' · Auto-refresh every 10 min')+'</small>'+btn('huntRefresh',icon('refresh-cw',15)+'Refresh','link')+'</div></div>'+
 (jobError?blank(esc(jobError)):'')+(jobFailed.length?blank('Some listings unavailable · '+esc(jobFailed.join(', '))):'')+
 '<div class="huntRow gap"><h2>'+(alternatives?'No exact matches':jobFetched?matches.length+' matches':'Search jobs')+'</h2>'+tool('Job','plus','Add manually')+'</div>'+
 (alternatives?'<p>'+jobResults.length+' listings checked. '+(list.length?'Other openings below may differ from your preferences.':'Your excluded keywords hide all listings.')+'</p>'+btn('huntPrefs','Adjust preferences','soft'):'')+
 '<small>'+(jobFetched?count+' untracked · ':'')+'Opening a listing saves it as Started. Confirm submission in Applications.</small>'+
 (list.length?'<div class="jobCards">'+list.slice(jobPage*12,jobPage*12+12).map(({x,i})=>{
 const t=tracked.get(x.url)
 return '<article class="jobTile"><div class="huntRow"><small>'+(jobNew.has(x.url)?'<b>New</b> · ':'')+esc(x.source)+(x.posted?' · '+esc(new Date(x.posted).toLocaleDateString()):'')+'</small><small>'+esc([x.remote?'Remote':'',x.hybrid?'Hybrid':''].filter(Boolean).join(' · '))+'</small></div><h3>'+esc(x.name)+'</h3><b>'+esc(x.company)+'</b>'+badges3(x)+'<p>'+esc(x.location||'Location on listing')+'</p><div class="huntRow">'+(t?btn('huntTrack:'+t.id,esc(t.stage),'soft'):btn('huntSave:'+i,icon('plus',15)+'Save','outline'))+jobApply(x,'huntOpen:'+i)+'</div></article>'
 }).join('')+'</div><div class="huntRow gap">'+(jobPage?btn('huntPage:'+(jobPage-1),'Previous','soft'):'')+'<small>Page '+(jobPage+1)+' of '+pages+'</small>'+(jobPage+1<pages?btn('huntPage:'+(jobPage+1),'Next','soft'):'')+'</div>':jobFetched?empty('search','No matches in this feed',btn('huntPrefs','Adjust preferences','soft')):'')
}
function jobApply(x,action){
 const url=jobSafe(x.url)
 return url?'<a class="jobExternal" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer" data-action="'+esc(action)+'">Apply ↗</a>':''
}
function jobTransition(x,stage){
 const prev=x.events|| (x.stage?[{stage:x.stage,date:''}]:[])
 if(x.stage===stage)return x
 const date=day()
 return {...x,stage,events:[...prev,{date,stage}].slice(-100),updated:date,...(stage==='Applied'&&!x.applied?{applied:date}:{})}
}
function saveVacancy(x,opened){
 if(!x)return
 const old=all('job').find(j=>j.url===x.url)
 if(old&&(!opened||old.stage!=='Saved'))return
 const item=old||{...x,id:uid(),kind:'job',created:day()}
 change(jobTransition(item,opened?'Started':'Saved'))
 toast(opened?'Started · Confirm when submitted in Applications':'Saved to Applications')
}
function jobTracker(){
 const jobs=all('job').sort((a,b)=>(a.follow||a.deadline||'9999').localeCompare(b.follow||b.deadline||'9999')||(b.updated||'').localeCompare(a.updated||''))
 const selected=jobs.filter(j=>jobFilter==='All'||j.stage===jobFilter)
 return pane('Applications','<div class="huntFilters">'+['All',...jobSteps].map(s=>btn('moreStage:'+s,s+' '+(s==='All'?jobs.length:jobs.filter(j=>j.stage===s).length),s===jobFilter?'soft':'link')).join('')+'</div>'+
 (selected.map(j=>{
 const next={Started:'Applied',Applied:'Interview',Interview:'Offer'}[j.stage]
 return '<article class="jobEntry"><div class="huntRow"><span class="liftBadge">'+esc(j.stage)+'</span><small>'+esc(j.applied?'Applied '+liftDate(j.applied):j.updated?liftDate(j.updated):'')+'</small></div><h3>'+esc(j.name)+'</h3><b>'+esc(j.company)+'</b><p>'+esc([j.location,j.salary,j.deadline?'Due '+dateLabel(j.deadline):'',j.follow?'Follow up '+j.follow.replace('T',' '):''].filter(Boolean).join(' · '))+'</p>'+
 strip(jobApply(j,'huntLink:'+j.id),next?btn('huntNext:'+j.id,next==='Applied'?'Mark applied':'Move to '+next,'soft'):'',btn('moreJob:'+j.id,'Update','outline'))+
 (j.events?.length?'<details><summary>Stage history</summary>'+j.events.map(e=>listRow(e.stage,e.date?liftDate(e.date):'Earlier record')).join('')+'</details>':'')+'</article>'
 }).join('')||empty('briefcase-business','No applications in this stage',btn('huntView:Find jobs','Find jobs','soft'))),tool('Job','plus','Add job'))
}
function huntAction(a,id){
 if(a==='huntBrowse'){jobView='Find jobs';jobPage=0;return goto('Career')}
 if(a==='huntMonth')return monthWrap(id||undefined)
 if(a==='huntPrefs')return jobPreferences()
 if(a==='huntRefresh')return refreshJobs(true)
 if(a==='huntSave')return saveVacancy(jobResults[+id],false)
 if(a==='huntOpen'){const job=jobResults[+id];setTimeout(()=>saveVacancy(job,true),0);return}
 if(a==='huntLink'){const j=find(id);if(j.stage==='Saved')setTimeout(()=>change(jobTransition(j,'Started')),0);return}
 if(a==='huntNext'){
 const x=find(id),next={Started:'Applied',Applied:'Interview',Interview:'Offer'}[x.stage]
 if(!next)return
 jobFilter='All'
 return change(jobTransition(x,next))
 }
 if(a==='huntPage'){jobPage=+id;paintJobs();$('#jobBoard')?.scrollIntoView?.({block:'start'});return}
 if(a==='huntTrack'){jobView='Applications';jobFilter='All';render();return jobForm(id)}
 if(a==='huntView'){jobView=id;jobFilter='All';render()}
}
let myLiftGroup='All muscles',myLiftQuery='',myLiftSort='Most recent'
function liftSummary(list){
 const sessions=liftSessions(list),latest=sessions[0],top=liftBest(latest),prior=sessions.slice(1).flat().filter(s=>s.kg===top.kg)
 const previous=prior.length?liftBest(liftSessions(prior)[0]):null
 const reps=previous?top.reps-previous.reps:0
 const record=sessions.length>1&&top.kg>Math.max(...sessions.slice(1).flat().map(x=>x.kg))
 return {latest,top,previous,reps,record}
}
function myLiftCards(){
 const items=gymIndex.filter(x=>gymHistory(x).length&&(myLiftGroup==='All muscles'||x.muscle===myLiftGroup)&&jobNorm(x.name+' '+x.muscle).includes(jobNorm(myLiftQuery)))
 if(myLiftSort==='A to Z')items.sort((a,b)=>a.name.localeCompare(b.name))
 if(myLiftSort==='Most practiced')items.sort((a,b)=>liftSets(gymHistory(b))-liftSets(gymHistory(a)))
 return '<small>'+items.length+' exercises · Last workout for each lift</small><div class="myLiftCards">'+items.map(x=>{
 const list=gymHistory(x),{latest,top,previous,reps,record}=liftSummary(list)
 const message=record?'New weight record':previous?(reps>0?'+':'')+reps+' reps at '+liftWeight(top):'First log at '+liftWeight(top)
 return '<article class="myLift"><div class="myLiftTitle">'+gymPhoto(x)+'<div><small>'+esc(x.muscle)+' · '+dateLabel(top.date)+'</small><h3>'+esc(x.name)+'</h3></div></div>'+
 '<div class="liftSeries">'+[...latest].reverse().map(r=>'<span>'+r.sets+' × '+r.reps+' reps · '+liftWeight(r)+'</span>').join('')+'</div>'+
 '<div class="huntRow"><b>'+gymReps(latest)+' reps total</b><small>'+esc(message)+'</small></div>'+
 '<div class="huntRow">'+btn('gymQuick:'+x.id,'View progress','link')+btn('gymAdd:'+x.id,icon('plus',15)+'Log sets','primary')+'</div></article>'
 }).join('')+'</div>'+(!items.length?blank('No matching lifts. Clear the filters or choose an exercise from the library.'):'')
}
function myLifts(){
 const seen=gymIndex.filter(x=>gymHistory(x).length)
 const muscles=[...new Set(seen.map(x=>x.muscle))].sort()
 if(!muscles.includes(myLiftGroup))myLiftGroup='All muscles'
 return '<section class="card gap">'+title('My lifts',btn('fitness:Workouts',icon('plus',15)+'Exercise library','soft'))+
 training3()+(seen.length?'<div class="liftFind">'+field('Search logged exercises','loggedQuery',myLiftQuery,'search','placeholder="Exercise or muscle" autocomplete="off"')+select('Muscle','loggedMuscle',['All muscles',...muscles],myLiftGroup)+select('Sort by','loggedSort',['Most recent','Most practiced','A to Z'],myLiftSort)+'</div><div id="loggedResults">'+myLiftCards()+'</div>':blank('Log your first set from the exercise library. Only exercises you have performed will appear here.'))+'</section>'
}
document.addEventListener('input',e=>{
 if(e.target.name==='loggedQuery'&&$('#loggedResults')){myLiftQuery=e.target.value;$('#loggedResults').innerHTML=myLiftCards()}
})
document.addEventListener('change',e=>{
 if(!['loggedMuscle','loggedSort'].includes(e.target.name))return
 if(e.target.name==='loggedMuscle')myLiftGroup=e.target.value
 else myLiftSort=e.target.value
 $('#loggedResults').innerHTML=myLiftCards()
})
function monthWindow(month){
 const first=month+'-01',next=shift(first,32).slice(0,7)+'-01',last=shift(next,-1)
 const prevLast=shift(first,-1),prevFirst=prevLast.slice(0,7)+'-01'
 const end=last>day()?day():last
 const priorEnd=end===last?prevLast:shift(prevFirst,Math.min(+end.slice(8),+prevLast.slice(8))-1)
 const dates=(a,b)=>lastDays(daySpan(a,b)+1,b)
 return {first,end,next:next.slice(0,7),prev:prevFirst.slice(0,7),days:dates(first,end),prior:dates(prevFirst,priorEnd)}
}
function monthWrap(month=day().slice(0,7)){
 const w=monthWindow(month),allSets=all('set').sort(gymOrder),rows=allSets.filter(s=>w.days.includes(s.date)),prior=allSets.filter(s=>w.prior.includes(s.date))
 const now=bloomStats(w.days),before=bloomStats(w.prior),lifts=liftByName(rows)
 const old=new Map(liftByName(allSets.filter(s=>s.date<w.first)).map(g=>[gymName(g[0].name),g]))
 let records=0
 const highlights=lifts.map(g=>{
 const top=liftBest(g),history=old.get(gymName(top.name)),prev=history&&liftBest(history)
 const same=history?.filter(s=>s.kg===top.kg)||[],bestReps=same.length?liftBest(same).reps:0
 const pr=prev&&(top.kg>prev.kg||top.kg===prev.kg&&top.reps>bestReps)
 if(pr)records++
 const diff=!prev?'First month':top.kg>prev.kg?'+'+rounded(top.kg-prev.kg)+' kg':top.kg===prev.kg&&top.reps>bestReps?'+'+(top.reps-bestReps)+' reps':'Earlier best · '+liftText(prev)
 return {pr,html:listRow(top.name,liftText(top)+' · '+gymReps(g)+' total reps','<small>'+esc(diff)+'</small>')}
 }).sort((a,b)=>Number(!!b.pr)-Number(!!a.pr))
 const wrapStat=(label,n,m,suffix='')=>'<div><small>'+label+'</small><strong>'+liftNumber(n)+suffix+'</strong><small>'+(n>m?'+':'')+liftNumber(n-m)+suffix+' vs prior</small></div>'
 const jobs=all('job').filter(j=>w.days.includes(j.applied)).length
 const name=fmt(w.first,{month:'long',year:'numeric'})
 const label=d=>fmt(d,{month:'short',day:'numeric'})
 dialog('Monthly wrap', '<div class="huntRow">'+btn('huntMonth:'+w.prev,'‹ Previous','outline')+(w.next<=day().slice(0,7)?btn('huntMonth:'+w.next,'Next ›','outline'):'')+'</div>'+
 '<section class="dbStory gap"><h2>'+esc(name)+'</h2><p>'+liftSessions(rows).length+(liftSessions(rows).length===1?' workout':' workouts')+' · '+now.workouts+(now.workouts===1?' active gym day':' active gym days')+'</p><h2>'+liftNumber(gymReps(rows))+' reps</h2><p>'+records+' new top set'+(records===1?'':'s')+' · '+lifts.length+(lifts.length===1?' exercise':' exercises')+'</p></section>'+
 blank(label(w.first)+' – '+label(w.end)+' compared with '+label(w.prior[0])+' – '+label(w.prior.at(-1)))+
 '<div class="liftStats monthStats">'+wrapStat('Workouts',liftSessions(rows).length,liftSessions(prior).length)+wrapStat('Sets',liftSets(rows),liftSets(prior))+wrapStat('Reps',gymReps(rows),gymReps(prior))+wrapStat('Volume',gymVol(rows),gymVol(prior),' kg')+'</div>'+
 '<h3>Best sets this month</h3>'+(highlights.map(x=>x.html).join('')||blank('No sets logged in this month.'))+blank('Records compare the heaviest set with your earlier best. At equal weight, more reps count as a record.')+
 '<h3>Beyond the gym</h3>'+metrics([['Study',duration(now.minutes)],['Tasks',now.tasks],['Habits',now.habits],['Cards',now.cards],['Applications',jobs],['XP',now.points]])+blank('Previous period · '+duration(before.minutes)+' of study and '+before.tasks+' completed tasks. Applications count tracked submission dates.'))
}
