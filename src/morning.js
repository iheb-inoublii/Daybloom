let morningLimit=10,morningExplore='All',morningRetry=0,morningToday='',morningPicker=[]
const morningTopics=['Cybersecurity','IT','World','Business','Science','Sport']
const morningPrefs=()=>data.morningSettings||{topics:morningTopics.slice(0,3),regions:[],time:'07:00',enabled:true}
const morningRegion=c=>new Intl.DisplayNames('en',{type:'region'}).of(c)
const morningDue=()=>Date.parse(day()+'T'+morningPrefs().time)
function morningPicture(x,i){
 if(!/^https:\/\/(?:ichef\.bbci\.co\.uk|i\.guim\.co\.uk|cdn\.arstechnica\.net|blogger\.googleusercontent\.com)\//.test(x.image||''))return ''
 return '<img class="amPhoto" '+(i===0?'fetchpriority="high"':'loading="lazy"')+' decoding="async" referrerpolicy="no-referrer" alt="" src="'+esc(x.image)+'">'
}
document.addEventListener('error',e=>{if(e.target?.classList?.contains('amPhoto'))e.target.hidden=true},true)
function morningRank(d,short){
 const p=morningPrefs(),rows=d?.articles||[],groups=[...p.regions,...p.topics]
 const buckets=groups.map(g=>rows.filter(x=>x.topic===g||x.region===g))
 const out=[]
 const cyber=groups.indexOf('Cybersecurity')
 if(cyber>=0&&buckets[cyber].length)out.push(buckets[cyber].shift())
 while(buckets.some(x=>x.length)){
  for(const bucket of buckets)if(bucket.length)out.push(bucket.shift())
 }
 return short?out.slice(0,5):out
}
function morningList(d,saved){
 if(hubTopic==='Saved')return saved
 if(hubTopic==='Briefing')return data.dailyIssue?.date===day()?data.dailyIssue.items:morningRank(d,true)
 if(hubTopic==='Explore')return (d?.articles||[]).filter(x=>morningExplore==='All'||morningExplore===x.topic)
 return morningRank(d,false)
}
function morningStore(){
 const p=morningPrefs()
 if(!p.enabled||Date.now()<morningDue()||data.dailyIssue?.date===day())return
 const items=morningRank(hubNewsData,true)
 if(!items.length)return
 change({kind:'dailyIssue',id:'dailyIssue',date:day(),items})
 if(Date.now()-morningDue()<120000)notify('Morning briefing · '+items[0].title,'reminders',morningDue())
}
function morningCheck(){
 if(location.hash==='#morning'&&morningToday!==day()){morningToday=day();hubTopic='Briefing';history.replaceState(null,'',location.pathname);goto('News')}
 if(document.hidden||!morningPrefs().enabled||Date.now()<morningRetry||Date.now()<morningDue()||data.dailyIssue?.date===day()||hubLoadingNews)return
 morningRetry=Date.now()+900000
 if(hubNewsData?.time>=morningDue())morningStore()
 else hubReadNews()
}
function morningCard(){
 const issue=data.dailyIssue
 if(!morningPrefs().enabled||issue?.date!==day()||issue.dismissed||!issue.items.length)return ''
 return '<div class="amToday">'+btn('amRead','<small>Morning briefing · '+issue.items.length+' stories</small><strong>'+esc(issue.items[0].title)+' ↗</strong>','link')+ib('amDismiss','x','Dismiss today’s briefing')+'</div>'
}
function morningHeader(d,n){
 const p=morningPrefs()
 const picker=hubTopic==='Explore'?select('Topic or country','amExplore',['All',...morningTopics,...p.regions.map(morningRegion)],morningExplore):''
 return '<section class="amHead">'+strip(...['For you','Briefing','Explore','Saved'].map(x=>btn('hubTopic:'+x,x,hubTopic===x?'soft':'')),btn('amPrefs',icon('settings',16)+'Interests','outline'),ib('hubNews','refresh-cw','Refresh news'))+picker+'<small>'+(hubTopic==='Briefing'?(data.dailyIssue?.date===day()?'Your morning edition · '+fmt(day()):'Preview of your top stories'):(d?.time?n+' stories · Updated '+new Date(d.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'Daily news'))+(p.enabled?' · Briefing at '+esc(p.time):'')+'</small></section>'
}
document.addEventListener('change',e=>{
 if(e.target.name==='amExplore'){morningExplore=e.target.value;morningLimit=10;render()}
 if(e.target.name==='amCountry'){
 const code=e.target.value.slice(-3,-1)
 if(morningPicker.includes(code))return
 if(morningPicker.length===4){toast('Choose up to four countries');return}
 if(/^[A-Z]{2}$/.test(code)){morningPicker.push(code);morningChips()}
 e.target.selectedIndex=0
 }
})
function morningChips(){
 $('#amPlaces').innerHTML=strip(...morningPicker.map(c=>btn('amRemove:'+c,esc(morningRegion(c))+' ×','soft')))
}
function morningSettings(){
 const p=morningPrefs()
 morningPicker=p.regions.slice()
 const display=new Intl.DisplayNames('en',{type:'region',fallback:'none'})
 const regions=[]
 for(let a=65;a<91;a++)for(let b=65;b<91;b++){
 const c=String.fromCharCode(a,b),name=display.of(c)
 if(name&&c!=='ZZ'&&c!=='UN'&&c!=='EU')regions.push(name+' ('+c+')')
 }
 dialog('Your news','<h3>Topics</h3><div class="amChecks">'+morningTopics.map((t,i)=>check('topic'+i,t,p.topics.includes(t))).join('')+'</div>'+select('Countries · up to four','amCountry',['Add a country',...regions.sort()])+'<div id="amPlaces"></div><small>Country headlines come from Google News. Selected country names are sent to look up news.</small>'+check('daily','Morning briefing on Today',p.enabled)+field('Local time','time',p.time,'time')+'<small>Five stories, with cybersecurity first when selected. Daybloom checks while open or on your next visit. For a reminder while closed, save your time and import the calendar event.</small>'+btn('amCalendar','Download daily reminder','outline'),v=>{
 const topics=morningTopics.filter((_,i)=>v['topic'+i])
 if(!topics.length&&!morningPicker.length){toast('Choose a topic or country');return false}
 hubNewsData=null;hubTopic='For you';morningLimit=10;morningExplore='All';morningRetry=0
 change({id:'morningSettings',kind:'morningSettings',topics,regions:morningPicker.slice(),time:v.time,enabled:!!v.daily},remove('dailyIssue'))
 if(page!=='News')goto('News')
 },'Save interests')
 morningChips()
}
function morningCalendar(){
 const time=modal.querySelector('[name=time]').value
 if(!time)return toast('Choose a time')
 const start=day().replaceAll('-','')+'T'+time.replace(':','')+'00',url=location.origin+'/#morning'
 const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Daybloom//Morning//EN','BEGIN:VEVENT','UID:morning-'+account.slice(0,12)+'@daybloom','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z','DTSTART:'+start,'DURATION:PT5M','RRULE:FREQ=DAILY','SUMMARY:Daybloom morning briefing','URL:'+url,'DESCRIPTION:'+url,'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Read your morning briefing','TRIGGER:PT0S','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n')
 const a=document.createElement('a');a.download='Daybloom-morning.ics';a.href=URL.createObjectURL(new Blob([ics],{type:'text/calendar'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function musicChoice(){
 dialog('Study music',btn('radioBrowse',icon('radio',18)+'Live radio · Free','primary')+btn('amYT','YouTube · Video or playlist','outline')+btn('amSP','Spotify · Music and playlists','outline')+'<small>Playback is personal. The player stays on screen as you switch sections.</small>')
}
function musicPath(s){
 try{
 const u=new URL(s.trim()),h=u.hostname.replace(/^(www\.|music\.|m\.)/,'')
 if(u.protocol!=='https:'||!['youtube.com','youtu.be','youtube-nocookie.com'].includes(h))return ''
 const path=u.pathname.split('/'),v=h==='youtu.be'?path[1]:['shorts','live','embed'].includes(path[1])?path[2]:u.searchParams.get('v'),list=u.searchParams.get('list')
 const video=v&&/^[\w-]{11}$/.test(v)?v:'',pl=list&&/^[\w-]{10,100}$/.test(list)?list:''
 return video?video+'?playsinline=1'+(pl?'&list='+pl:''):pl?'videoseries?list='+pl+'&playsinline=1':''
 }catch{return ''}
}
function musicYT(){
 dialog('Play YouTube',field('Video or playlist link','link',data.ytStudy?.link||'','url','required placeholder="https://youtu.be/…"')+check('save','Remember this link',!!data.ytStudy)+'<small>Drag the dotted handle to move the player. Hide controls keeps the music playing. Pause &amp; hide hides the whole video. Use a playlist to skip songs.</small>',v=>{
 const path=musicPath(v.link)
 if(!path){toast('Use a YouTube video or playlist link');return false}
 if(v.save)change({kind:'ytStudy',id:'ytStudy',link:v.link})
 else if(data.ytStudy)change(remove('ytStudy'))
 closeTunes()
 ytMount(path,v.link)
 },'Open player')
}

const guideIndex=[
 ['My day','tasks todo today organize schedule','Add one task with an estimated duration. Use Plan my day to arrange your work. Use Profile and Customize Home to choose widgets.'],
 ['Planner','calendar routine recurring week','Pick a date, add a task and choose a time. Use More for routines and calendar options.'],
 ['Life Missions','goals deadlines milestone','Create a mission, split it into milestones and give each step a deadline.'],
 ['Reminders','alert alarm notifications sounds','Create a reminder with a date and time. Open browser alerts to check permissions and sounds.'],
 ['News','cybersecurity cyber security morning briefing articles countries topics','Open Interests, pick topics and up to four countries, then set the time. Download the reminder for your calendar. Saved keeps articles for later.'],
 ['Focus','timer break pomodoro study block','Pick a task, start a 25-minute session and take a short break afterwards. Use the long break after four rounds.'],
 ['Music','radio youtube spotify song playlist listen audio','Open Music in Focus. Pick Live radio and star a station to save it. For YouTube, paste a link and tap Show controls to expand the player.'],
 ['Phone break','scrolling addiction distraction blocker iphone','Start a phone-free challenge and log distractions. Use the blocker instructions to connect your devices.'],
 ['Study Center','subjects exam studying courses','Create a subject. Add related materials and plan your next study session.'],
 ['Notes & quiz','anki notes flashcards cards pdf review memorize','Create a note and enter one question = answer per line. Review due cards and rate how hard each answer was.'],
 ['German','german deutsch sprechen pronunciation speaking interview dictionary ai','Try a speaking scenario. Listen, repeat aloud and compare the words. AI conversation offers extra practice.'],
 ['Library','books read translation highlight','Find a book by language or level. Select a word while reading to translate it or save it for review.'],
 ['Career','jobs apply applications cv work','Set your job search preferences. Open a listing to apply and update its stage as you hear back.'],
 ['Fitness','gym weights lifts exercise reps workout','Choose an exercise and log sets, weight and reps. Open My lifts for exercises you have already logged.'],
 ['Recipes','food shopping cooking meals calories protein nutrition','Set nutrition goals, choose meals for the week and check the shopping list. Swap a meal to update ingredients.'],
 ['Training','measurements program workouts','Build a routine and track your training over time. Use Fitness to log individual lifts.'],
 ['Health log','sleep water health','Record your daily health measurements and check how they change.'],
 ['Habits','streak habit daily','Choose a repeatable habit and check it off each day. Track your streak in Habits.'],
 ['Friends','chat friend message call gif photo','Search for a friend, send a request and open the conversation. Tap the phone to call or swipe a message to reply.'],
 ['Study rooms','room microphone camera share video','Create a room and share the code. Join the call and grant microphone or camera permissions when prompted.'],
 ['Games','play werewolf bent walad party','Choose a game, create a room and share its code. The host can start when enough people join.'],
 ['Garden','rewards pet xp coins feed','Complete tasks or focus sessions to earn XP and coins. Visit Garden to care for your companion.'],
 ['Progress','stats charts reports hours','Open Personal → Progress to review study time and check in on your day.'],
 ['Insights','analytics trends','Compare your activity over time and choose one thing to improve next week.'],
 ['Money','budget income spend expense subscription finance','Open Budget settings and set your income. Divide 100% among categories. Add expenses or recurring subscriptions.'],
 ['Revision notes','confused questions revise unclear doubts understood','Under Learn, open Revision notes to save questions. Add an explanation when you find the answer, then mark the note understood.'],
 ['Memorization Studio','memorize memorise paragraph recite speech shadowing presentation','Under Learn, paste a passage or import a text PDF. Choose the language, practice with hints and recall it without help to schedule your reviews.'],
 ['Settings','help guide hide assistant profile theme account password privacy backup','Open your profile to change appearance, manage account access, export your data or bring back this guide.']
]
let guideLog=[]
guideIndex.push(['My apps','mini apps launch favorites home widgets','Open My apps to explore all eight apps. Tap a star to pin an app to Home. In Profile choose Customize Home for widgets.'])
function guideJump(name){return btn(name==='Music'?'amMusic':name==='Settings'?'settings':'go:'+name,'Open '+esc(name)+' ↗','soft')}
function guideButton(){
 return page==='My apps'||prefs().hideHelper?'':btn('amHelp',icon('message-circle',20),'amHelper','Ask the Daybloom guide')
}
function guideTour(n){
 const [name,keys,tip]=guideIndex[[0,5,9,4,22][n]]
 dialog('Getting started','<small>Step '+(n+1)+' of 5</small>'+hubTrack(n+1,5)+'<h2>'+esc(name)+'</h2><p>'+esc(tip)+'</p>'+guideJump(name)+strip(n?btn('amTour:'+(n-1),'Back','link'):'',btn('amHelp','Ask the guide','outline'),n<4?btn('amTour:'+(n+1),'Next','primary'):btn('amDone','Finish','primary')))
}
function guideAsk(q){
 const words=q.toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>2&&!['how','can','the','where','and','with','what','want','for','use','this','add','you','does','from','get'].includes(w))
 const matches=guideIndex.map(([name,tags,tip])=>{
 const text=(name+' '+tags).toLowerCase()
 return {name,tip,score:words.reduce((n,w)=>n+(text.split(' ').includes(w)?3:text.includes(w)?1:0),0)}
 }).filter(x=>x.score).sort((a,b)=>b.score-a.score)
 if(q==='Browse features')return strip(...guideIndex.map(([name],i)=>btn('amQuestion:'+i,esc(name),'soft')))
 const best=matches[0]
 if(!best)return '<p>Which part would you like help with?</p>'+strip(btn('amBrowse','Browse features','soft'),btn('amTour:0','Start the tour','outline'))
 return '<p>'+esc(best.tip)+'</p>'+guideJump(best.name)+(matches.length>1?strip(...matches.slice(1,3).map(x=>btn('amQuestion:'+guideIndex.findIndex(r=>r[0]===x.name),esc(x.name)+'?','link'))):'')
}
function guideChat(q){
 if(q)guideLog=[...guideLog.slice(-4),[q,guideAsk(q)]]
 dialog('Daybloom guide','<div id="amChat" aria-live="polite">'+(guideLog.length?guideLog.map(([ask,answer])=>'<div class="amAsk">'+esc(ask)+'</div>'+answer).join(''):'<p>What would you like to do? I can walk you through Daybloom using built-in answers.</p>'+strip(...[0,4,6,9,24].map(i=>btn('amQuestion:'+i,esc(guideIndex[i][0]),'soft'))))+'</div>'+strip(btn('amBrowse','All features','link'),btn('amTour:0','Tour','link'),btn('amToggle','Hide guide','link'))+field('Ask a question','ask','','text','required maxlength="180" placeholder="How do I review cards?"'),v=>{guideChat(v.ask);return false},'Ask')
 const log=$('#amChat');log.scrollTop=log.scrollHeight
}
function morningAction(a,id){
 switch(a){
 case 'amPrefs':return morningSettings()
 case 'amCalendar':return morningCalendar()
 case 'amRemove':morningPicker=morningPicker.filter(c=>c!==id);return morningChips()
 case 'amRead':hubTopic='Briefing';return goto('News')
 case 'amDismiss':return change({...data.dailyIssue,dismissed:true})
 case 'amMore':morningLimit+=10;return render()
 case 'amMusic':return musicChoice()
 case 'amSP':modal.close();if(ytDock||radioDock)closeTunes();if(spAuth())return spOpen().catch(spError);return tunesSetup()
 case 'amYT':return musicYT()
 case 'amHelp':return guideChat()
 case 'amBrowse':return guideChat('Browse features')
 case 'amQuestion':return guideChat(guideIndex[id][0])
 case 'amTour':return guideTour(+id)
 case 'amDone':modal.close();return change({...prefs(),showStart:false})
 case 'amToggle':modal.close();guideLog=[];change({...prefs(),hideHelper:!prefs().hideHelper});return toast(prefs().hideHelper?'Restore help in Account & settings':'Help chat is back')
 }
}
