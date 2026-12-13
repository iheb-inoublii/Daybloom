const queueKey='daybloom-'+account,roomKey='studio-'+account
let signedOut=false,firstLoad=false,pauseUntil=0
const signLink='/signin-with-chatgpt?return_to=%2F',outLink='/signout-with-chatgpt?return_to=%2Fwelcome'
function entrance(body){
 $('#app').innerHTML='<div class="entry"><div class="brand">'+logo+'Daybloom</div><div class="hero">'+landscape+'</div><section class="card">'+body+'</section></div>'
}
function lockAccount(){
 signedOut=true;ready=false;data={};modal.close();quietRoom();room=null
 entrance('<h1>Welcome to Daybloom</h1><p>Your planner, study notes, habits and progress are personal. Only invited people can join.</p><a target="_top" class="auth primary" href="'+signLink+'">Sign in with ChatGPT</a><p>First visit? Use your invited account, then create a Daybloom profile.</p><a target="_top" class="auth outline" href="'+signLink+'">Sign up with an invitation</a>')
}
function signup(){
 entrance('<h1>Make Daybloom yours</h1><p>Signed in with ChatGPT. Your records stay in your account. In study rooms, only your chosen nickname and room activity are visible to others.</p>'+btn('setup','Create my profile','primary')+'<a class="auth" target="_top" href="'+outLink+'">Use another account</a>')
}
function profileCard(){
 return '<div class="accountLine">'+icon('circle-user-round',26)+'<div><b>'+esc(data.prefs.name||'My profile')+'</b><small>Signed in with ChatGPT</small></div><a target="_top" href="'+outLink+'" id="signout">Sign out</a></div>'
}
document.addEventListener('click',e=>{
 if(e.target.id==='signout'){
 if(Object.keys(pending).length){e.preventDefault();toast('Wait for your changes to sync first.');sync();return}
 quietRoom();sessionStorage.removeItem(roomKey)
 }
})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
window.addEventListener('pagehide',()=>{quietRoom();if(ready)$('#app').innerHTML=''})
const marks=(id,d)=>'mark_'+id+'_'+d
function runs(id){
 const days=all('habitDay').filter(x=>x.habit===id).map(x=>x.date).sort()
 let prev='',longest=0,count=0
 for(let d of days){
 count=prev&&shift(prev,1)===d?count+1:1
 longest=Math.max(count,longest);prev=d
 }
 return {best:longest,current:prev>=shift(day(),-1)?count:0}
}
function habitButton(h,d){
 let checked=!!data[marks(h.id,d)]
 return btn('mark:'+h.id+':'+d,checked?icon('check',16):'','mark '+(checked?'marked':''),(checked?'Uncheck ':'Check ')+h.name+' · '+dateLabel(d))
}
function habitPreview(){
 let habits=all('habit'),reflection=find('day'+day())
 return `<section class="card">${title(icon('sprout')+'Daily habits',btn('go:Habits','View all','link'))}
 ${habits.slice(0,4).map(h=>'<div class="line">'+habitButton(h,day())+esc(h.name)+'<small>'+runs(h.id).current+' day streak</small></div>').join('')||btn('habit',icon('plus',17)+'Start your first habit','soft')}
 <div class="row gap wrapline"><div><b>${reflection.rating?'Day satisfaction · '+reflection.rating+'/5':'How was your day?'}</b><small class="block">${duration(studied(day()))} studied today</small></div>${btn('reflect',reflection.rating?'Edit check-in':'Check in','soft')}</div></section>`
}
function habits(){
 const days=Array.from({length:7},(_,i)=>shift(day(),i-6)),list=all('habit'),count=list.filter(h=>data[marks(h.id,day())]).length
 return `<section class="card"><div class="row wrapline"><h2>${icon('sprout')}Today’s habits</h2><strong>${count} / ${list.length} done</strong></div><p>Check off each day you followed through. You can fill in the last seven days.</p>${progress(count/Math.max(list.length,1)*100)}
 ${list.map(h=>{let r=runs(h.id);return `<div class="habitrow"><div><div class="row"><b>${esc(h.name)}</b>${ib('habit:'+h.id,'pencil','Edit '+h.name)}</div><div class="flex"><span class="chip gold">${icon('flame',16)}${r.current} day${r.current===1?'':'s'}</span><small>Best · ${r.best}</small></div></div><div class="habitweek">${days.map(d=>'<div><small>'+(d===day()?'Today':fmt(d,{weekday:'short'}))+'</small>'+habitButton(h,d)+'</div>').join('')}</div></div>`}).join('')||empty('sprout','What would you like to repeat?',btn('habit','Add a daily habit','primary'))}</section>
 <div class="notelist"><section class="card">${title('Daily check-in',btn('reflect','Check in','soft'))}<p>Rate your day and record study time away from the timer.</p>
 ${days.slice().reverse().map(d=>{let x=find('day'+d);return btn('reflect:'+d,'<span>'+dateLabel(d)+'</span><span>'+duration(studied(d))+' study</span><strong>'+(x.rating?x.rating+'/5':'–')+'</strong>','history')}).join('')}</section>
 <div class="stack"><section class="card">${title(icon('smartphone-off')+'Phone break')}<p>Ready to put your phone away? Pick a small goal and collect uninterrupted minutes.</p>${btn('go:Phone break','Take a break','soft')}</section><section class="card">${title('Your trends')}<p>Compare your study hours, daily satisfaction and phone-free minutes.</p>${btn('go:Progress','See progress','soft')}</section></div></div>`
}
function habitForm(id){
 let h=find(id)
 dialog(id?'Edit habit':'New daily habit',field('I want to…','name',h.name,'text','required maxlength=72 autofocus placeholder="Practice German for 15 minutes"')+'<p>Earn 5 XP each day you complete this habit. A missed day restarts the streak, but your best streak stays.</p>',v=>change({id:id||uid(),kind:'habit',name:v.name}),'Save habit',id)
}
function automatic(d){
 return 25*all('focus').filter(x=>x.date===d&&(x.study??['German','Study'].includes(x.cat))).length
}
function studied(d){return automatic(d)+(find('day'+d).extra||0)}
function reflect(d=day()){
 const x=find('day'+d),extra=x.extra||0
 dialog('Check in · '+dateLabel(d),`<p>How satisfied are you with your day?</p>
 <div class="ratings">${['Very low','Low','Okay','Good','Great'].map((m,i)=>`<label><input type="radio" name="rating" value="${i+1}" ${x.rating==i+1?'checked':''}><span>${icon(i<2?'frown':i===2?'meh':'smile',22)}${i+1}</span></label>`).join('')}</div>
 <div class="row"><small>1 · Very low</small><small>5 · Great</small></div>
 <label>What went well? (optional)<textarea name="note" maxlength="700" style="min-height:84px" placeholder="One thing to remember…">${esc(x.note)}</textarea></label>
 <b>Extra study time</b><p>${duration(automatic(d))} already counted by the timer. Add only time studied outside those sessions.</p>
 ${group(field('Hours','hrs',Math.floor(extra/60),'number','min=0 max=24 required'),field('Minutes','mins',extra%60,'number','min=0 max=59 required'))}`,v=>{
 const extra=+v.hrs*60 + +v.mins
 if(extra+automatic(d)>1440){toast('Study time exceeds one day');return false}
 change({id:'day'+d,date:d,kind:'reflection',rating:Number(v.rating)||null,note:v.note,extra})
 toast('Check-in saved · '+duration(studied(d))+' studied')
 },'Save check-in',x.id)
}
function wellnessCharts(days){
 let ratings=days.map(d=>find('day'+d).rating??null),rated=ratings.filter(Boolean),mins=days.map(studied)
 const chart=(name,summary,values,unit,tip,css)=>'<section class="card '+css+'">'+title(name,'<b>'+summary+'</b>')+bars(values,days,unit)+'<p>'+tip+'</p></section>'
 const breaks=days.map(phoneMinutes),scroll=days.map(d=>find('scroll'+d).min??null)
 return chart('Study hours',duration(sum(mins,x=>x)),mins.map(m=>Number((m/60).toFixed(2))),'h','Study and German sessions, solo focus without a task, and extra time in your check-ins. Adjust the study switch in Focus.','studyBars')+
 chart('Day satisfaction',rated.length?(sum(rated,x=>x)/rated.length).toFixed(1)+' / 5':'No ratings',ratings,'/ 5','Rate each day from 1 to 5. Unrated days are left blank.','moodBars')+
 chart('Phone-free minutes',duration(sum(breaks,x=>x)),breaks,'min','Completed phone breaks you confirmed.','restBars')+
 chart('Scrolling minutes',duration(sum(scroll,x=>x||0)),scroll,'min','Time you logged in Phone break. Missing days are left blank.','scrollBars')
}
function phoneMinutes(d){return sum(all('detox').filter(x=>x.date===d),x=>x.min)}
function phonePage(){
 let t=data.unplug,used=find('scroll'+day()).min,goal=data.prefs.budget??30
 return `<div class="zen"><section class="card unplug">
 ${title(icon('smartphone-off')+'Phone-free time','<span class="chip mint">'+duration(phoneMinutes(day()))+' today</span>')}
 ${t?`<p>${esc(t.goal)}</p><div id="unplugClock" class="digits"></div><p>Put your phone out of reach. Come back after the timer and confirm how it went.</p><div id="confirmBreak">${btn('finishBreak',icon('check')+'I stayed off my phone · +5 XP','primary')}</div>${btn('cancelBreak','End without logging','link gap')}`:
 `<h2>Make room for something better</h2><p>Choose an activity, start the countdown and put your phone away. You can lock your screen.</p>${btn('startBreak','Start a phone break','primary')}`}
 </section>
 <section class="card gap">${title('Urge to scroll?',btn('pauseUrge','Pause for 10s','soft'))}<p>Take a breath and choose one small action before opening a feed.</p><small>${all('resist').filter(x=>x.date===day()).length} urges redirected today</small></section>
 <section class="card gap">${title('Daily scrolling limit',btn('scrollLog','Log time','soft'))}
 <div class="row"><b>${used==null?'No entry':duration(used)}</b><small>Goal · ${duration(goal)}</small></div><br>${progress(Math.min(100,(used||0)*100/goal))}
 <p>${used==null?'Copy your scrolling minutes from Screen Time or Digital Wellbeing.':used>goal?'Over your goal by '+duration(used-goal)+'. Try putting your phone in another room.':duration(goal-used)+' left in your budget.'} Daybloom does not track or block other apps.</p>${btn('go:Progress','See progress','link')}</section></div>`
}
function paintExtras(){
 const el=$('#unplugClock')
 if(page==='Phone break'&&el&&data.unplug){
 let left=Math.max(0,Math.ceil((data.unplug.end-Date.now())/1000))
 el.textContent=left?clock(left):'Time’s up'
 $('#confirmBreak').hidden=left>0
 }
 if(pauseUntil&&$('#urge')){
 let left=Math.ceil((pauseUntil-Date.now())/1000)
 $('#urge').textContent=left>0?left:'Ready?'
 $('#redirect').hidden=left>0
 }
 paintRoom()
}
async function extraAction(a,id,x,b){
 if(a==='setup')dialog('Create your profile',field('First name or nickname','name','','text','required maxlength=24 autofocus')+check('examples','Include starter tasks and a German note',true),v=>{
 firstLoad=true;change({kind:'prefs',id:'prefs',name:v.name},...v.examples?samples().slice(1):[]);resumeRoom()
 },'Create account')
 if(a==='habit')habitForm(id)
 if(a==='mark'){
 let d=b.dataset.action.split(':')[2],key=marks(id,d)
 if(data[key])change(remove(key));else{change({kind:'habitDay',id:key,habit:id,date:d});toast('Habit complete · +5 XP')}
 }
 if(a==='reflect')reflect(id)
 if(a==='scrollLog')dialog('Scrolling time',field('Today’s total (minutes)','min',find('scroll'+day()).min,'number','min=0 max=1440 required')+numField('Daily limit (minutes)','budget',data.prefs.budget??30,1,1440),v=>change({...data.prefs,budget:+v.budget},{id:'scroll'+day(),kind:'scroll',date:day(),min:+v.min}))
 if(a==='startBreak')dialog('Start a phone break',field('What will you do instead?','goal','','text','required maxlength=90 placeholder="Read ten pages"')+numField('Minutes','min',25,1,180),v=>change({id:'unplug',kind:'unplug',min:+v.min,goal:v.goal,end:Date.now()+v.min*60000}),'Start countdown')
 if(a==='finishBreak'&&data.unplug&&data.unplug.end<=Date.now()){let t=data.unplug;change(remove('unplug'),{id:'detox'+t.end,kind:'detox',min:t.min,date:day(new Date(t.end))});toast('Phone break complete · +5 XP')}
 if(a==='cancelBreak')change(remove('unplug'))
 if(a==='pauseUrge'){pauseUntil=Date.now()+10000;dialog('Take a breath','<div class="unplug"><div id="urge" class="digits">10</div><p>Relax your shoulders. Breathe slowly. What did you pick up your phone to do?</p><div id="redirect" hidden>'+['Read one page','Stretch','Return to my task'].map(t=>btn('resist:'+t,t,'outline')).join(' ')+'</div></div>')}
 if(a==='resist'&&pauseUntil<=Date.now()){modal.close();change({id:uid(),kind:'resist',name:id,date:day()});toast('Phone down · '+id)}
 if(a.startsWith('room')){studioAction(a,id).catch(e=>toast(e.message));return true}
 return false
}
