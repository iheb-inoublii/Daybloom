// Public HTTPS streams. Only the selected station is contacted.
const radioSources=[
 ['Hotmix LoFi','Lo-fi','hotmix-lofi-en-mp3',0],
 ['Lofi · laut.fm','Lo-fi','lofi',3],
 ['I Love Chillhop','Lo-fi','iloveradio17.mp3',4],
 ['Solo Piano','Piano','fSolo_piano',1],
 ['Ambient Piano','Piano','fAmbient_piano',1],
 ['Jazz Piano','Jazz','fJazz_piano',1],
 ['FIP Jazz','Jazz','fipjazz',2],
 ['Hotmix Jazz','Jazz','hotmix-jazz-en-mp3',0],
 ['Ambient','Ambient','fAmbient',1],
 ['Nature','Ambient','fNature',1],
 ['Meditation','Ambient','fMeditation',1],
 ['Ambient Radio','Ambient','ambient',3],
 ['France Musique','Classical','francemusique',2],
 ['J. S. Bach','Classical','fBach',1],
 ['Chopin','Classical','fChopin',1],
 ['Mozart','Classical','fMozart',1],
 ['Hotmix Classical','Classical','hotmix-classical-en-mp3',0],
 ['Classical','Classical','fClassical',1],
 ['Film Scores','Instrumental','fFilm_scores',1],
 ['Acoustic Guitar','Instrumental','fGuitar',1],
 ['FIP World','International','fipworld',2],
 ['Hotmix Japan','International','hotmix-japan-en-mp3',0],
 ['Paris','International','fParis',1],
 ['FIP France','International','fip',2],
 ['FIP Electro','Electronic','fipelectro',2],
 ['Hotmix Lounge','Electronic','hotmix-lounge-en-mp3',0],
 ['FIP Groove','Groove','fipgroove',2],
 ['FIP Rock','Rock','fiprock',2],
 ['Mouv’','Hip-hop','mouv',2]
].map(([name,genre,path,provider],i)=>({
 name,genre,i,key:'radioFav_'+path.replace(/\W/g,'_'),
 source:['Hotmix','Radio Art','Radio France','laut.fm','I Love Music'][provider],
 url:'https://'+['streaming.hotmixradio.com/','live.radioart.com/','icecast.radiofrance.fr/','stream.laut.fm/','streams.ilovemusic.de/'][provider]+path+(provider===1?'.mp3':provider===2?'-midfi.mp3':'')
}))
let radioDock=null,radioGenre='All',radioQuery='',radioLevel=.55
const radioSearch=s=>s.toLowerCase().replace(/[\s-]/g,'')
function radioMatches(){
 return radioSources.filter(s=>(radioGenre==='All'||radioGenre===s.genre||radioGenre==='Favorites'&&data[s.key])&&radioSearch(s.name+' '+s.genre+' '+s.source).includes(radioSearch(radioQuery)))
}
function radioStar(s){
 return ib('radioStar:'+s.i,'star',data[s.key]?'Remove '+s.name+' from favorites':'Favorite '+s.name,data[s.key]?'radioGold':'')
}
function radioRows(){
 const list=$('#radioList')
 if(!list)return
 const matches=radioMatches(),top=list.scrollTop
 list.innerHTML=matches.map(s=>'<div class="rdRow">'+btn('radioStart:'+s.i,icon(radioDock?.station===s?'radio':'play',17)+'<span><b>'+esc(s.name)+'</b><small>'+esc(s.genre)+' · '+esc(s.source)+'</small></span>',radioDock?.station===s?'rdSelect soft':'rdSelect')+radioStar(s)+'</div>').join('')||blank(radioGenre==='Favorites'&&!radioQuery?'Tap a star beside a station to save it here.':'No stations match. Try another genre or search.')
 list.scrollTop=top
}
function radioBrowse(){
 dialog('Live radio','<div class="rdFilters">'+field('Search','radioSearch',radioQuery,'search','autocomplete="off" placeholder="Station or genre"')+select('Listen to','radioGenre',['All','Favorites',...new Set(radioSources.map(s=>s.genre))],radioGenre)+'</div><div id="radioList"></div><small>Free live streams from independent broadcasters. Availability and ads vary by station.</small>'+btn('amMusic','Other music options','link'))
 const input=modal.querySelector('[name=radioSearch]')
 input.oninput=()=>{radioQuery=input.value;radioRows();$('#radioList').scrollTop=0}
 modal.querySelector('[name=radioGenre]').onchange=e=>{radioGenre=e.target.value;radioRows();$('#radioList').scrollTop=0}
 radioRows()
}
function radioStop(){
 const d=radioDock
 if(!d)return
 radioDock=null
 d.detach()
 clearTimeout(d.timer)
 d.audio.pause();d.audio.removeAttribute('src');d.audio.load()
 d.host.classList.remove('rdPlayer','rdSmall')
 for(const side of ['left','right','top','bottom'])d.host.style.removeProperty(side)
}
function radioStart(s,queue){
 const old=radioDock
 const d={station:s,host:$('#tunesDock'),queue:queue.length?queue:[s],x:old?.x,y:old?.y,audio:new Audio(),playing:false}
 const small=old?.host.classList.contains('rdSmall')??false
 closeTunes()
 radioDock=d
 const {host,audio}=d
 host.hidden=false;host.classList.remove('folded');host.classList.add('rdPlayer');host.classList.toggle('rdSmall',small)
 host.innerHTML='<div class="rdLine"><button type="button" class="ytGrip" aria-label="Drag radio or move with arrow keys">⠿</button>'+btn('radioBrowse','<strong>'+esc(s.name)+'</strong><small role="status" id="rdStatus">Connecting…</small>','rdName','Choose a station')+ib('radioPlay','pause','Pause radio','primary')+ib('radioNext','skip-forward','Next station')+ib('radioSize',small?'expand':'minus',small?'Expand radio':'Minimize radio')+ib('tunesClose','x','Close radio')+'</div><div class="rdVolume">'+ib('radioMute','volume-2','Mute radio')+'<input type="range" min="0" max="100" aria-label="Radio volume" value="'+Math.round(radioLevel*100)+'"><span id="rdFavorite">'+radioStar(s)+'</span></div>'
 ytDraggable(d)
 const volume=host.querySelector('input')
 audio.volume=radioLevel
 if(Math.abs(audio.volume-radioLevel)>.01)volume.outerHTML='<small>Use device volume</small>'
 volume.oninput=()=>{audio.muted=false;audio.volume=radioLevel=+volume.value/100;radioMutePaint(d)}
 const state=(msg,active)=>{
  if(d!==radioDock)return
  d.playing=active
  $('#rdStatus').textContent=msg
  const b=host.querySelector('[data-action=radioPlay]')
  b.innerHTML=icon(active?'pause':'play',18);b.title=active?'Pause radio':'Play radio';b.setAttribute('aria-label',b.title)
 }
 const wait=()=>{
  clearTimeout(d.timer)
  d.timer=setTimeout(()=>{if(d===radioDock&&audio.readyState<3){audio.pause();state('Try another station',false)}},18000)
 }
 audio.onplaying=()=>{clearTimeout(d.timer);state('Live · '+s.genre,true)}
 audio.onwaiting=()=>{if(!audio.paused){state('Buffering…',true);wait()}}
 audio.onerror=()=>{clearTimeout(d.timer);state('Unavailable · Retry',false)}
 audio.onpause=()=>{clearTimeout(d.timer);if(!audio.error)state('Paused',false)}
 audio.onended=()=>state('Reconnect',false)
 d.play=()=>{
  state('Connecting…',true);wait()
  audio.src=s.url
  audio.play().catch(e=>{if(e.name!=='AbortError'){clearTimeout(d.timer);state(e.name==='NotAllowedError'?'Tap play':'Unavailable · Retry',false)}})
 }
 d.play()
}
function radioMutePaint(d){
 const b=d.host.querySelector('[data-action=radioMute]')
 b.innerHTML=icon(d.audio.muted?'volume-x':'volume-2',18)
 b.title=d.audio.muted?'Unmute radio':'Mute radio';b.setAttribute('aria-label',b.title)
}
function radioAction(a,id){
 const d=radioDock,s=radioSources[id]
 if(a==='radioBrowse')return radioBrowse()
 if(a==='radioStar'&&s){
  change(data[s.key]?remove(s.key):{kind:'radioFavorite',id:s.key})
  if(d?.station===s)$('#rdFavorite').innerHTML=radioStar(s)
  radioRows();return
 }
 if(a==='radioStart'&&s){
  modal.close()
  if(d?.station===s&&d.playing)return
  return radioStart(s,radioMatches())
 }
 if(!d)return
 if(a==='radioPlay')return d.playing?d.audio.pause():d.play()
 if(a==='radioMute'){d.audio.muted=!d.audio.muted;return radioMutePaint(d)}
 if(a==='radioSize'){
  const small=d.host.classList.toggle('rdSmall'),b=d.host.querySelector('[data-action=radioSize]')
  b.innerHTML=icon(small?'expand':'minus',18);b.title=small?'Expand radio':'Minimize radio';b.setAttribute('aria-label',b.title)
  ytMove(d);return
 }
 if(a==='radioNext'){
  const q=d.queue.length>1?d.queue:radioSources
  radioStart(q[(q.indexOf(d.station)+1)%q.length],q)
 }
}
