function dailyPool(){return [...all('note').flatMap(cards),...all('chapter').flatMap(studyCards)]}
const frequentCards=pool=>pool.filter(c=>data[c.rid]?.lapses>=2).sort((a,b)=>Number(b.miss)-Number(a.miss)||data[b.rid].lapses-data[a.rid].lapses)
function studyPrompt(){
 const pool=dailyPool(),now=Date.now(),fresh=pool.filter(x=>!x.when).length,due=pool.filter(x=>x.when&&x.when<=now).length,weak=frequentCards(pool)
 const next=pool.reduce((a,x)=>x.when>now&&x.when<a?x.when:a,Infinity)
 return '<section class="card rcTop">'+title(icon('brain',20)+'Study review',btn('dayCardsAlerts',icon('bell',15)+(data.reviewAlarm?.off?'Off':'Alerts'),'soft'))+
 (!pool.length?'<p>Add your first cards to start a review schedule.</p>'+btn('go:Notes & quiz','Notes & quiz','soft'):
 metrics([['Due now',due],['New',fresh],['Often missed',weak.length]])+
 (isFinite(next)?'<p>Next review · '+new Date(next).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})+'</p>':due?'':'<p>No scheduled reviews due.</p>')+
 strip(due?btn('dayCardsDue','Review '+Math.min(due,30),'primary'):'',fresh?btn('dayCardsNew','Learn new','soft'):'',weak.length?btn('dayCardsWeak','Practice weak cards','outline'):'')+
 (weak.length?'<div class="dayWeak"><b>Often missed</b>'+weak.slice(0,3).map(c=>listRow(c.q,data[c.rid].lapses+' misses · '+find(recallOwner(c)).name,btn('dayCardsOne:'+c.rid,'Review','link'))).join('')+(weak.length>3?btn('dayCardsList','See all '+weak.length,'link'):'')+'</div>':'')+btn('go:Notes & quiz','Open study notes','link'))+'</section>'
}
function dailyAction(a,id){
 if(a==='dayCardsImport')return ankiImport()
 if(a==='dayCardsAlerts')return dialog('Card reminders',check('enabled','Remind me when reviews are due',!data.reviewAlarm?.off)+'<p>Notes and Study Center share one reminder for the next group of scheduled cards. New cards stay on My Day without sending alerts.</p><small>For alerts when Daybloom is closed, connect background alerts on this device. Background delivery also requires an active site scheduler.</small>'+strip(btn('alarmSettings','Sounds','soft'),btn('notifications','Background alerts','soft')),v=>{
 change({id:'reviewAlarm',kind:'reviewAlarm',off:!v.enabled,next:v.enabled?nextCardTime():0})
 toast(v.enabled?'Review reminders enabled':'Review reminders off')
 })
 const pool=dailyPool()
 if(a==='dayCardsList')return dialog('Often missed',frequentCards(pool).map(c=>listRow(c.q,data[c.rid].lapses+' misses · '+find(recallOwner(c)).name,btn('dayCardsOne:'+c.rid,'Review','link'))).join(''))
 if(a==='dayCardsDue')return recallStart(pool.filter(x=>x.when),'due')
 recallStart(a==='dayCardsWeak'?frequentCards(pool):pool.filter(x=>a==='dayCardsNew'?!x.when:x.rid===id))
}
function nextCardTime(){
 const now=Date.now()
 return dailyPool().reduce((a,c)=>c.when>now&&(!a||c.when<a)?c.when:a,0)
}
let cardCheck=0,cardCache=null
function checkCardTime(){
 const now=Date.now(),alarm=data.reviewAlarm
 if(cardCache===data&&now<cardCheck)return
 const expired=cardCheck<=now
 cardCache=data
 const next=nextCardTime()
 cardCheck=next||Infinity
 if(alarm?.next&&alarm.next<=now&&!alarm.off&&now-alarm.next<900000){
 const pool=dailyPool(),due=pool.filter(c=>c.when&&c.when<=now)
 if(due.some(c=>c.when===alarm.next)&&!alerted.has('review'+alarm.next)){
 alerted.add('review'+alarm.next)
 notify('Time to review · '+due.length+(due.length===1?' card':' cards')+' due on My Day','reminders',alarm.next)
 }
 }
 if(!alarm?.off&&next!==(alarm?.next||0))change({id:'reviewAlarm',kind:'reviewAlarm',next,off:false})
 else if(page==='My day'&&expired&&!modal.open)render()
}
