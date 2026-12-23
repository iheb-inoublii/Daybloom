let hubOwner=false,hubStats,hubStorage,hubNewsData,hubTopic='For you',hubMonth='',hubFilter='All',hubLoadingNews=false,hubReading=false
const hubQuotes=new Map()
const hubQuoted=t=>/^“(.{1,120}?)”\s+([\s\S]+)$/.exec(t||'')
const hubQuoteBox=s=>'<div class="hubQuote"><strong>↩ Replying to</strong><div>'+esc(s)+'</div></div>'
function hubPreview(key){
 const s=hubQuotes.get(key)
 return s?'<div class="hubPreview" data-preview="'+esc(key)+'">'+hubQuoteBox(s)+ib('hubCancel:'+key,'x','Cancel reply')+'</div>':''
}
function hubClear(key){
 hubQuotes.delete(key)
 document.querySelectorAll('.hubPreview').forEach(el=>{if(el.dataset.preview===key){el.nextElementSibling?.querySelector('input')?.setAttribute('maxlength',key[0]==='r'?600:1000);el.remove()}})
}
function hubReply(group,s){
 const key=group?'r'+room.code:'d'+chatThread,form=$(group?'#chatForm':'#dmForm')
 hubClear(key)
 hubQuotes.set(key,s.replace(/\s+/g,' ').replace(/”/g,'"').slice(0,120))
 form.insertAdjacentHTML('beforebegin',hubPreview(key))
 form.querySelector('input').maxLength=(group?600:1000)-hubQuotes.get(key).length-3
}
function hubCompose(key,text){
 const value=hubQuotes.has(key)?'“'+hubQuotes.get(key)+'” '+text:text
 if(value.length>(key[0]==='r'?600:1000)){toast('Shorten the message to include this reply.');throw Error('Message too long')}
 return value
}
const hubLine=(a,b)=>'<div class="hubLine"><div>'+a+'</div><div>'+b+'</div></div>'
const hubMetrics=rows=>'<div class="hubMetrics">'+rows.map(([t,v])=>'<div><small>'+t+'</small><strong>'+v+'</strong></div>').join('')+'</div>'
const hubTrack=(v,total)=>'<div class="hubTrack"><div style="width:'+Math.min(100,Math.max(0,100*v/(total||1)))+'%"></div></div>'
async function hubRequest(op,extra={}){
 const r=await personalFetch('/api/dashboard',{method:'POST',headers:{'Content-Type':'application/json','X-Daybloom':account},body:JSON.stringify({op,...extra})})
 if(!r.ok)throw Error(r.status===403?'Owner access required. Check your account and setup code.':'Could not complete the request.')
 return r.json()
}
async function hubRefresh(){
 if(hubReading||!hubOwner)return
 hubReading=true
 try{
  hubStats=await hubRequest('stats')
  if(page==='Admin')render()
 }catch(e){hubStats={error:e.message};if(page==='Admin')render()}finally{hubReading=false}
}
function hubAdmin(){
 if(!hubOwner)return ''
 const s=hubStats
 if(!s){queueMicrotask(hubRefresh);return pane('Owner dashboard','Loading activity…')}
 const refresh=btn('hubRefresh','Refresh','soft')
 if(s.error)return pane('Dashboard',esc(s.error),refresh)
 const {accounts:u,now}=s,ymd=t=>new Date(t).toISOString().slice(0,10),days=Array.from({length:14},(_,i)=>ymd(now-(13-i)*86400000))
 const count=f=>u.filter(f).length,active=x=>now-x.seen<90000
 const sign=n=>count(x=>x.created>=now-n*86400000)
 const data=days.map(d=>[count(x=>x.created&&ymd(x.created)===d),count(x=>x.days.includes(d))])
 const peak=Math.max(1,...data.flat()),prior=u.filter(x=>x.days.some(d=>days.slice(0,7).includes(d))),retained=prior.filter(x=>x.days.some(d=>days.slice(7).includes(d))).length
 const chart='<div class="hubBars">'+data.map(([a,b],i)=>'<div title="'+days[i]+'"><small>'+a+'/'+b+'</small><div><i style="height:'+a/peak*96+'px"></i><i style="height:'+b/peak*96+'px"></i></div><small>'+days[i].slice(-2)+'</small></div>').join('')+'</div>'
 const size=n=>n>=1e9?(n/1e9).toFixed(2)+' GB':(n/1e6).toFixed(2)+' MB'
 return betaInbox(s)+pane('Owner overview',hubMetrics([['Accounts',u.length],['Online · 90s',count(active)],['Daybloom',count(x=>x.created)],['ChatGPT',count(x=>!x.created)]])+'<p>Updated '+new Date(now).toLocaleTimeString()+' · Online counts visible tabs with a recent check-in.</p>',refresh)+
 hubGemma(s.gemma)+'<div class="hubGrid">'+pane('New signups',hubMetrics([['24 hours',sign(1)],['7 days',sign(7)],['30 days',sign(30)]])+'<p>Daybloom signups only. ChatGPT profiles have no signup date.</p><h3>Signups / active accounts</h3>'+chart+'<p>14 days · UTC · Purple for signups, teal for visits. Visits tracked from this release.</p>')+
 pane('Weekly retention',prior.length?'<h2>'+Math.round(retained/prior.length*100)+'% returned</h2>'+hubTrack(retained,prior.length)+'<p>'+retained+' of '+prior.length+' active in the previous 7 days returned in the latest 7 days.</p>':'<p>Waiting for activity in the prior week.</p>','')+'</div>'+
 '<div class="hubGrid">'+pane('Storage',(s.bytes?'<b>'+size(s.bytes)+' of 10 GB</b>'+hubTrack(s.bytes,1e10)+'<p>'+(s.bytes>=8e9?'⚠ Database above 80% · ':'')+size(Math.max(0,1e10-s.bytes))+' remaining</p>':'<p>Database size unavailable · 10 GB limit</p>')+'<p>File storage · '+(hubStorage||'Scan to total files and backups')+'</p>'+btn('hubFiles','Measure files','soft'))+
 pane('Backups & exports','<p>'+s.copies.n+' automatic daily copies · Latest '+(s.copies.last||'—')+'</p><p>Manual snapshot saves personal records privately in file storage. Excludes accounts, chats and uploads. Keep this page open until complete.</p><small>Last snapshot · '+(s.last?new Date(s.last).toLocaleString():'—')+'</small>'+strip(btn('hubBackup','Back up records','soft'),btn('hubExport','Export account stats','outline')))+' </div>'+
 pane('Rooms',s.rooms.map(r=>hubLine(esc(r.title||'Study room'),r.n+' present')).join('')+s.games.map(g=>hubLine(esc(arcadeGames[g.game]?.[0]||'Game'),g.n+' seats')).join('')+'<small>'+s.rooms.length+' active study rooms · '+s.games.length+' unexpired games</small>')+
 pane('Accounts',u.map(x=>hubLine('<b>'+esc(x.name)+'</b><br><small>'+x.key.slice(0,8)+' · '+(x.until?'Blocked':active(x)?'Online':x.seen?new Date(x.seen).toLocaleString():'No recent visit')+'</small>',x.key===account?'Owner':btn('hubUser:'+x.key,x.until?'Restore':'Manage','soft'))).join(''))
}
async function hubReadNews(){
 if(hubLoadingNews)return
 hubLoadingNews=true;const requested=JSON.stringify(morningPrefs())
 try{
  const res=await personalFetch('/api/headlines',{method:'POST',headers:{'X-Daybloom':account,'Content-Type':'application/json'},body:JSON.stringify({regions:morningPrefs().regions})})
  if(!res.ok)throw Error()
  const feed=await res.json();if(requested!==JSON.stringify(morningPrefs())){hubLoadingNews=false;return hubReadNews()}hubNewsData=feed;morningStore()
 }catch{hubNewsData={articles:[],time:0}}
 hubLoadingNews=false
 if(page==='News'||page==='My day')render()
}
function hubNews(){
 const d=hubNewsData,saved=all('hubStory')
 if(!d&&!hubLoadingNews)queueMicrotask(hubReadNews)
 const list=morningList(d,saved)
 const story=(x,i)=>{
 const savedItem=saved.find(r=>r.link===x.link)
 if(!/^https:\/\//i.test(x.link))return ''
 const brief=x.brief||d?.articles.find(t=>t.link===x.link)?.brief
 return '<article class="card hubStory">'+morningPicture(x,i)+'<small>'+esc(x.topic)+' · '+esc(x.source)+' · '+new Date(x.at).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})+'</small><div><a target="_blank" rel="noopener noreferrer" href="'+esc(x.link)+'">'+esc(x.title)+' ↗</a>'+(brief?'<p>'+esc(brief)+'</p>':'')+'</div>'+btn(savedItem?'hubForget:'+savedItem.id:'hubSave:'+i,savedItem?'Saved ✓':'Save','soft')+'</article>'
 }
 return morningHeader(d,list.length)+(list.length?'<div class="hubGrid">'+list.slice(0,morningLimit).map(story).join('')+'</div>'+(list.length>morningLimit?btn('amMore','More stories','outline'):''):pane(esc(hubTopic),hubTopic==='Saved'?'Save headlines to read later.':!d?'Checking the feeds…':'No matching stories yet. Check Explore or refresh in a few minutes.'))
}

const hubCats=['Needs','Food','Transport','Subscriptions','Pleasure','Savings','Other']
function hubPeriod(){
 const m=hubMonth||day().slice(0,7),plan=all('hubPlan').filter(p=>p.month<=m).sort((a,b)=>b.month.localeCompare(a.month))[0]||{income:0,weights:[35,15,10,5,10,20,5],currency:'EUR'}
 const end=day(new Date(+m.slice(0,4),+m.slice(5),0))
 const rows=all('hubExpense').filter(x=>x.monthly?x.date<=end&&(!x.stop||x.stop>=m):x.date.slice(0,7)===m).map(x=>({...x,due:x.monthly?m+'-'+[end.slice(-2),x.date.slice(-2)].sort()[0]:x.date})).sort((a,b)=>a.due.localeCompare(b.due))
 return {m,plan,rows}
}
function hubMoney(){
 const {m,plan:p,rows}=hubPeriod(),cost=n=>new Intl.NumberFormat(undefined,{style:'currency',currency:p.currency}).format(n/100)
 const total=list=>sum(list,x=>x.amount),spent=total(rows.filter(x=>x.due<=day())),balance=p.income-total(rows),bills=rows.filter(x=>x.monthly)
 const item=x=>hubLine('<b>'+esc(x.name)+'</b><br><small>'+esc(x.cat)+' · '+fmt(x.due)+(x.due>day()?' · Upcoming':'')+(x.monthly?' · Monthly':'')+'</small>',btn('hubExpense:'+x.id,cost(x.amount)+'  ›','soft'))
 return pane(fmt(m+'-01',{month:'long',year:'numeric'}),hubMetrics([['Income',cost(p.income)],['Spent or saved',cost(spent)],['Upcoming',cost(total(rows)-spent)],[balance<0?'Over budget':'After commitments',cost(Math.abs(balance))]])+
 '<p>'+(p.income?(balance<0?'Over budget. Review highlighted categories.':'Includes savings and upcoming payments.'):'Set your monthly take-home income and adjust the split to fit your goals.')+'</p>'+
 strip(btn('hubExpense','+ Expense','primary'),btn('hubSub','+ Subscription','soft'),btn('hubPlan','Budget settings','outline')),strip(btn('hubPrev','‹','soft','Previous month'),btn('hubNow','Today','outline'),btn('hubNext','›','soft','Next month')))+
 '<div class="hubGrid">'+pane('Monthly allocation',hubCats.map((c,i)=>{
 const used=total(rows.filter(x=>x.cat===c)),limit=Math.round(p.income*p.weights[i]/100)
 return '<div class="hubBudget '+(used>limit?'hubOver':'')+'">'+hubLine(btn('hubFilter:'+i,c+' · '+p.weights[i]+'%','link'),'<small>'+cost(used)+' / '+cost(limit)+'</small>')+hubTrack(used,limit)+(used>limit?'<small>'+cost(used-limit)+' over allocation</small>':'')+'</div>'
 }).join('')+'<p>Tap a category to filter entries. Record transfers to savings under Savings.</p>')+
 '<div>'+pane('Subscriptions · '+cost(total(bills)),bills.map(item).join('')||'<p>Add your recurring services here.</p>')+pane('Entries · '+hubFilter,rows.filter(x=>hubFilter==='All'||x.cat===hubFilter).map(item).join('')||'<p>No entries here yet.</p>',btn('hubFilter','Show all','soft'))+'</div></div>'
}
function hubFinance(a,id){
 const {m,plan:p}=hubPeriod()
 if(a==='hubPlan')return dialog('Monthly budget',field('Take-home income','income',p.income/100,'number','required min="0" max="100000000" step=".01"')+select('Currency · no conversion','currency',['EUR','USD','GBP','TND','CAD','MAD','DZD','CHF','INR','AED','SAR','EGP'],p.currency)+'<p>Applies from '+m+' until the next budget. Adjust the percentages to total 100%.</p><div class="hubGrid">'+hubCats.map((c,i)=>field(c+' %','c'+i,p.weights[i],'number','required min="0" max="100" step="1"')).join('')+'</div>',v=>{
 const weights=hubCats.map((c,i)=>+v['c'+i])
 if(weights.reduce((a,b)=>a+b,0)!==100){toast('The split must total 100%.');return false}
 change({id:'budget-'+m,kind:'hubPlan',month:m,income:Math.round(+v.income*100),currency:v.currency,weights})
 })
 if(a==='hubStop'){modal.close();return change({...find(id),stop:m})}
 if(a==='hubFilter'){hubFilter=hubCats[id]||'All';return render()}
 if(['hubPrev','hubNow','hubNext'].includes(a)){
 hubMonth=a==='hubNow'?'':day(new Date(+m.slice(0,4),+m.slice(5)+(a==='hubPrev'?-2:0),1)).slice(0,7);hubFilter='All';return render()
 }
 const x=find(id),sub=x.monthly||a==='hubSub'
 return dialog((id?'Edit ':'Add ')+(sub?'subscription':'entry'),field('Name','name',x.name||'','text','required maxlength="60"')+field('Amount · '+p.currency,'amount',x.amount?x.amount/100:'','number','required min=".01" step=".01" max="100000000"')+field(sub?'First payment':'Date','date',x.date||(day().startsWith(m)?day():m+'-01'),'date')+(sub?'<p>Counted monthly on the payment date or the last day of shorter months. Edits affect the whole series.</p>'+(id?btn('hubStop:'+id,'End after '+m,'outline'):''):select('Category','cat',hubCats,x.cat||hubFilter))+field('Note','note',x.note||'','text','maxlength="200"'),v=>{
 hubMonth=id&&sub?m:v.date.slice(0,7);hubFilter='All'
 change({...x,id:id||uid(),kind:'hubExpense',date:v.date,name:v.name,note:v.note,cat:sub?'Subscriptions':v.cat,amount:Math.round(v.amount*100),monthly:!!sub})
 },'Save',id)
}
let hubWorking=false
async function hubAct(a,id){
 if(a==='hubCancel')return hubClear(id)
 if(a==='hubTopic'){morningLimit=10;hubTopic=id;return render()}
 if(a==='hubNews')return hubReadNews()
 if(a==='hubSave'){const x=morningList(hubNewsData,all('hubStory'))[id];if(!x)return;if(!all('hubStory').some(t=>t.link===x.link))change({...x,kind:'hubStory',id:uid()});return}
 if(a==='hubForget')return change(remove(id))
 if(a==='hubClaim')return dialog('Activate owner dashboard','<p>Use your private one-time setup code while signed in with your ChatGPT account.</p>'+field('Setup code','code','','password','required autocomplete="off"'),v=>{
 hubRequest('claim',{code:v.code}).then(()=>{modal.close();hubOwner=true;nav.Admin='users';goto('Admin')}).catch(e=>toast(e.message));return false
 },'Activate')
 if(page!=='Admin')return hubFinance(a,id)
 if(!hubOwner)return
 if(a==='hubRefresh')return hubRefresh()
 if(a==='hubUser'){
 const x=hubStats.accounts.find(r=>r.key===id)
 return dialog('Manage access','<p>'+esc(x.name)+' · '+id.slice(0,8)+'</p>'+select('Account access','access',x.until?['Restore']:['Suspend 24 hours','Suspend 7 days','Ban indefinitely'])+'<p>Restrictions apply to server access on all devices.</p>',v=>{
 hubRequest('block',{target:id,days:{'Restore':0,'Suspend 24 hours':1,'Suspend 7 days':7,'Ban indefinitely':-1}[v.access]}).then(()=>{modal.close();hubRefresh()}).catch(e=>toast(e.message));return false
 },'Confirm')
 }
 if(a==='hubExport'){
 const el=document.createElement('a')
 el.href=URL.createObjectURL(new Blob([JSON.stringify({asOf:hubStats.now,users:hubStats.accounts.map(({key,...rest})=>({...rest,ref:key.slice(0,8)}))},null,2)],{type:'application/json'}))
 el.download='daybloom-accounts-'+day()+'.json';el.click();setTimeout(()=>URL.revokeObjectURL(el.href),5000);return
 }
 if(hubWorking)return toast('An operation is in progress.')
 hubWorking=true
 try{
 if(a==='hubFiles'){
 let cursor,bytes=0,n=0
 do{const r=await hubRequest('files',{cursor});if(r.unavailable)throw Error('Storage scan unavailable');bytes+=r.bytes;n+=r.count;cursor=r.next}while(cursor)
 hubStorage=n+' files · '+(bytes/1e6).toFixed(2)+' MB';render()
 }
 if(a==='hubBackup'){
 const run=String(Date.now());let after=0
 toast('Saving snapshot…')
 do{after=(await hubRequest('backup',{after,run})).next}while(after)
 toast('Records snapshot saved');await hubRefresh()
 }
 }finally{hubWorking=false}
}
setInterval(()=>{if(document.hidden)return;if(page==='News'&&Date.now()-(hubNewsData?.time||0)>=900000)hubReadNews();if(page==='Admin')hubRefresh()},60000)

function hubGemma(g){
 if(!g)return ''
 const today=g.days[0]
 return pane('Gemma 4 · Today',hubMetrics([['Requests',g.used+' / '+g.limit],['Coach replies',today.ok],['Failed requests',today.failed],['Reported tokens',today.tokens.toLocaleString()]])+hubTrack(g.used,g.limit)+
 '<p>'+Math.max(0,g.limit-g.used)+' shared Daybloom requests left. Resets at midnight UTC.</p>'+
 '<details><summary>Last seven days · UTC</summary>'+g.days.map(d=>listRow(d.date,d.ok+' replies · '+d.failed+' failed · '+d.tokens.toLocaleString()+' tokens')).join('')+
 '<small>Reply and token tracking starts with this update. Tokens are reported by the provider. For Neuron usage, open Workers AI in the <a href="https://dash.cloudflare.com/" target="_blank" rel="noopener noreferrer">Cloudflare dashboard</a>.</small></details>',btn('hubRefresh','Refresh','soft'))
}
