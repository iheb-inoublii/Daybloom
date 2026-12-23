// The launcher routes to original pages. All apps share a single session and data store.
const miniApps=[
 ['day','Daybloom','calendar-days','#7050dd','Plan your day',['Planner','Focus','Habits','Life Missions','Phone break','Reminders']],
 ['learn','Learn','graduation-cap','#236bb8','Study and remember',['Study Center','Notes & quiz','Revision notes','Memorization Studio','Library']],
 ['languages','Languages','languages','#b74777','Practice German',['German']],
 ['fit','Fit','dumbbell','#09806b','Train and eat well',['Fitness','Training','Recipes','Health log']],
 ['career','Career','briefcase-business','#a65b19','Jobs and applications',['Career']],
 ['money','Money','chart-column','#287448','Budgets and spending',['Money']],
 ['connect','Connect','messages-square','#5554ca','Friends, rooms and games',['Friends','Study rooms','Games']],
 ['news','News','book-open','#ad4439','Your daily briefing',['News']]
].map(([id,name,glyph,color,description,pages])=>({id,name,glyph,color,description,pages}))
const miniPersonal={name:'Personal',glyph:'sprout',color:'#248369',pages:['Garden','Progress','Insights']}
const miniFor=p=>[...miniApps,miniPersonal].find(x=>x.pages.includes(p))
const miniPrefs=()=>data.workspace4||{}
const miniPins=()=>miniApps.filter(x=>(miniPrefs().pins||['day','learn','connect']).includes(x.id))
const miniWidgets=['Daily plan','Study review','Habits','Focus timer','Reminders','Next mission','Morning briefing','Revision notes','Memorization','Job matches','Motivation','Weekly overview']
const miniDefaults=pins=>[...(pins.includes('day')?['Daily plan','Focus timer']:[]),...(pins.some(p=>['learn','languages'].includes(p))?['Study review']:[]),...(pins.includes('news')?['Morning briefing']:[]),...(pins.includes('career')?['Job matches']:[])]
const miniShown=k=>k==='Motivation'?!prefs().hideQuote:(miniPrefs().widgets||['Focus timer','Study review','Reminders']).includes(k)
const miniGlyph=x=>'<span class="miniGlyph" style="--mini:'+x.color+'">'+icon(x.glyph,22)+'</span>'
function miniNav(dock=false){
 const items=[['go:My day','sun','Home'],['go:My apps','layout-grid','My apps'],['miniQuick','plus','Quick add'],['go:Reminders','bell','Notifications'],['miniProfile','circle-user-round','Profile']]
 const links=items.map(([a,i,label])=>btn(a,icon(i,20)+'<span>'+label+'</span>',(a==='go:'+page||dock&&a==='go:My apps'&&miniFor(page)&&page!=='Reminders'?(dock?'picked':'active'):'')+(a==='miniQuick'?' quick4':''),label)).join('')
 if(dock)return links
 return links+'<small>Favorites</small>'+miniPins().map(x=>btn('go:'+x.pages[0],miniGlyph(x)+'<span>'+x.name+'</span>'+(x.id==='connect'?'<span id="friendBadge">'+friendBadge()+'</span>':''),miniFor(page)===x?'active':'')).join('')+
 btn('miniChoose',icon('settings',17)+'Edit favorites','miniEdit')+'<small>Personal</small>'+miniPersonal.pages.map(p=>btn('go:'+p,icon(nav[p],18)+p,page===p?'active':'')).join('')+(hubOwner?btn('go:Admin',icon('shield-check',18)+'Admin'):'')+btn('go:Focus',icon('timer',17)+'Focus <small class="live"></small>','miniLive')
}
function pageMenu(label,items,kind='utilities'){
 return '<details class="pageMenu '+kind+'" name="pageMenus"><summary>'+label+icon('chevron-down',15)+'</summary><div class="pageChoices">'+items+'</div></details>'
}
function closePageMenus(e){
 if(e.type==='keydown'&&e.key!=='Escape')return
 for(const d of document.querySelectorAll('.pageMenu[open]')){
  if(e.type==='keydown')d.querySelector('summary').focus()
  else if(d.querySelector('summary').contains(e.target))continue
  d.open=false
 }
}
document.addEventListener('click',closePageMenus,true)
document.addEventListener('keydown',closePageMenus)
function miniHeader(){
 const x=miniFor(page)
 if(!x)return ''
 const copy=x.id?ib('miniLink:'+x.id,'copy','Copy '+x.name+' shortcut','pageCopy'):''
 const many=x.pages.length>1
 const tabs=x.pages.map(p=>btn('go:'+p,p,p===page?'soft':'').replace('<button ',p===page?'<button aria-current="page" ':'<button ')).join('')
 const pages=many?pageMenu(miniGlyph(x)+x.name,tabs+btn('go:My apps',icon('layout-grid',17)+'All apps'),'sections')+'<div class="pageTabs">'+tabs+'</div>':''
 const actions=additions()
 if(!many&&!actions)return ''
 return '<div class="pageBar" style="--mini:'+x.color+'">'+pages+actions+(many?copy:'')+'</div>'
}
function miniLauncher(){
 const pins=miniPins()
 return '<div class="miniIntro">'+title('Choose an app',strip(btn('miniChoose','Edit favorites','soft'),prefs().hideHelper?'':ib('amHelp','message-circle','Ask the Daybloom guide')))+'<p>Star an app to keep it on Home.</p><input id="miniFind" type="search" aria-label="Find apps and tools" placeholder="Search apps and tools"><div id="miniMatches"></div></div>'+
 '<div class="miniGrid">'+miniApps.map(x=>'<section class="miniTile" style="--mini:'+x.color+'">'+
 btn('go:'+x.pages[0],miniGlyph(x)+'<b>'+x.name+'</b><small>'+x.description+'</small>','miniOpen')+
 ib('miniPin:'+x.id,'star',(pins.includes(x)?'Unpin ':'Pin ')+x.name,'miniStar '+(pins.includes(x)?'pinned':''))+
 '</section>').join('')+'</div>'+
 '<div class="miniIntro">'+title('Personal',btn('vQuests','Daily quests','soft'))+strip(...miniPersonal.pages.map(p=>btn('go:'+p,icon(nav[p],18)+p,'outline')),hubOwner?btn('go:Admin','Admin','outline'):'')+'</div>'
}
function miniFavorites(){
 const pins=miniPins()
 return '<div class="miniPins">'+pins.map(x=>btn('go:'+x.pages[0],miniGlyph(x)+x.name,'miniShortcut')).join('')+ib('miniHome','settings','Customize Home')+'</div>'
}
function miniHomeTop(){
 return (miniShown('Motivation')?dailyLine():'')+miniFavorites()+(miniShown('Morning briefing')?morningCard():'')+(miniShown('Memorization')?memoToday():'')+(miniShown('Revision notes')?revisionToday():'')+(miniShown('Daily plan')?today3():'')+(miniShown('Weekly overview')?bloomHome():'')
}
function miniChoose(first=false){
 const pins=miniPins()
 dialog(first?'What would you like to improve?':'Favorite apps','<p>Choose shortcuts for Home. You can change these anytime.</p><div class="miniOptions">'+miniApps.map(x=>'<label>'+miniGlyph(x)+'<span><b>'+x.name+'</b><small>'+x.description+'</small></span><input type="checkbox" name="'+x.id+'" '+(pins.includes(x)?'checked':'')+'></label>').join('')+'</div>'+check('suggest','Match Home widgets to these apps',first),v=>{
 const ids=miniApps.filter(x=>v[x.id]).map(x=>x.id)
 change({...miniPrefs(),kind:'workspace',id:'workspace4',pins:ids,...v.suggest?{widgets:miniDefaults(ids)}:{}},{...prefs(),showStart:false})
 if(first){betaPlan();return false}
 },first?'Plan my day':'Save favorites')
}
function miniAction(a,id){
 if(a==='miniLink'){
  const app=miniApps.find(x=>x.id===id)
  if(!app)return
  const url=location.origin+'/?app='+app.id
  return dialog(app.name+' shortcut','<p>Bookmark this link to open '+app.name+' directly. On iPhone, open it in Safari and choose Share, then Add to Home Screen.</p><input readonly id="miniUrl" aria-label="App link" value="'+esc(url)+'">'+btn('miniCopy','Copy link','primary'))
 }
 if(a==='miniCopy'){
  const field=$('#miniUrl');field.select()
  if(!navigator.clipboard?.writeText)return toast('Select the link and copy it.')
  return navigator.clipboard.writeText(field.value).then(()=>toast('App link copied')).catch(()=>toast('Select the link and copy it.'))
 }
 if(a==='miniChoose')return miniChoose()
 if(a==='miniPin'){
 const pins=miniPins().map(x=>x.id),remove=pins.includes(id)
 change({...miniPrefs(),kind:'workspace',id:'workspace4',pins:remove?pins.filter(k=>k!==id):[...pins,id]})
 return toast(remove?'Removed from Home':'Pinned to Home')
 }
 if(a==='miniHome')return dialog('Customize Home',strip(btn('miniChoose','Favorite apps','soft'),btn('lifeWidgets','Arrange widgets','link'))+'<h3>Widgets</h3><div class="miniChecks">'+miniWidgets.map((key,i)=>check('widget'+i,key,miniShown(key)&&!prefs()[miniHidden[key]])).join('')+'</div>',v=>{
 const widgets=miniWidgets.filter((k,i)=>v['widget'+i])
 const next={...prefs(),hideQuote:!widgets.includes('Motivation')}
 for(const key of widgets)if(miniHidden[key])next[miniHidden[key]]=false
 change({...miniPrefs(),kind:'workspace',id:'workspace4',widgets},next)
 },'Save Home')
 if(a==='miniProfile')return settings()
 if(a==='miniEditProfile')return appearance(true)
 if(['miniData','miniSupport','miniLinks'].includes(a))return settingsSubpage(a)
 if(a==='miniQuick')return dialog('Quick add','<div class="miniChecks">'+[['task','plus','Task'],['note','notebook-pen','Note'],['reminder','bell','Reminder'],['habit','sprout','Habit'],['reflect','chart-column','Check in'],['go:Focus','timer','Focus session']].map(([act,k,t])=>btn(act,icon(k,18)+t,'soft')).join('')+'</div>')
}
const miniHidden={'Habits':'hideHabits','Focus timer':'hideTimer','Study review':'hideReview','Reminders':'hideAlerts','Motivation':'hideQuote'}
function miniRoute(){
 if(!location.search)return
 const id=new URLSearchParams(location.search).get('app')
 const app=miniApps.find(x=>x.id===id)
 if(app&&page==='My day')goto(id==='connect'&&new URLSearchParams(location.search).has('rooms')?'Study rooms':app.pages[0])
}

document.addEventListener('input',e=>{
 if(e.target?.id!=='miniFind')return
 const query=e.target.value.trim().toLowerCase()
 const aliases={'Notes & quiz':'flashcards anki questions','Study Center':'chapters flashcards subjects','Library':'books reading','German':'pronunciation vocabulary speaking dictionary','Fitness':'gym exercise workouts weight','Recipes':'meals nutrition calories shopping','Career':'jobs cv interviews applications','Friends':'chat messages calls gifs','Games':'play werewolf draw','Focus':'timer pomodoro music','Phone break':'blocker','Money':'finance budget expenses subscriptions','News':'headlines cybersecurity','Life Missions':'goals'}
 const matches=[...miniApps,miniPersonal].flatMap(x=>x.pages.filter(p=>(x.name+' '+p+' '+(x.description||'')+' '+(aliases[p]||'')).toLowerCase().includes(query)).map(p=>btn('go:'+p,miniGlyph(x)+esc(p),'outline')))
 $('#miniMatches').innerHTML=query?strip(...matches)||'':''
 if(query&&!matches.length)$('#miniMatches').textContent='No matches. Try Focus, Recipes or German.'
 $('.miniGrid').hidden=!!query
})
