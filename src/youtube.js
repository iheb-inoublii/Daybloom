let ytDock=null,ytReady=null
function ytLoad(){
 if(window.YT?.Player)return Promise.resolve()
 if(ytReady)return ytReady
 ytReady=new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  const fail=()=>{clearTimeout(timer);script.remove();ytReady=null;reject(Error('YouTube controls unavailable'))}
  const timer=setTimeout(fail,15000)
  window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);resolve()}
  script.onerror=fail
  script.src='https://www.youtube.com/iframe_api'
  document.head.appendChild(script)
 })
 return ytReady
}
function ytMove(d,x,y){
 if(ytDock!==d&&radioDock!==d)return
 const h=d.host,v=window.visualViewport
 const left=(v?.offsetLeft||0)+6,top=(v?.offsetTop||0)+6
 const right=left+(v?.width||innerWidth)-12,bottom=top+(v?.height||innerHeight)-12
 const bar=$('.mobileDock')?.getBoundingClientRect()
 const floor=bar?.height&&bar.top>top?Math.min(bottom,bar.top-6):bottom
 const w=h.offsetWidth,height=h.offsetHeight
 const clamp=(a,b,n)=>Math.max(a,Math.min(b,n))
 const maxX=right-w,maxY=Math.max(top,Math.min(bottom-height,Math.max(floor-height,top)))
 let px=clamp(left,maxX,x??d.x??maxX-8),py=clamp(top,maxY,y??d.y??maxY-8)
 // Reserve the help button's corner, even while the app redraws navigation.
 const gap=innerWidth<=1010?64:78
 if(px+w>right-gap&&py+height>floor-gap){
  if(maxY-gap>=top&&(maxX-gap<left||py-maxY<=px-maxX))py=maxY-gap
  else if(maxX-gap>=left)px=maxX-gap
 }
 d.x=px;d.y=py
 Object.assign(h.style,{left:px+'px',top:py+'px',right:'auto',bottom:'auto'})
}
function ytDraggable(d){
 const handle=d.host.querySelector('.ytGrip')
 let drag=null
 handle.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  const r=d.host.getBoundingClientRect()
  handle.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,x:e.clientX-r.left,y:e.clientY-r.top}
 }
 handle.onpointermove=e=>{
  if(drag?.id===e.pointerId)ytMove(d,e.clientX-drag.x,e.clientY-drag.y)
 }
 handle.onlostpointercapture=()=>{drag=null}
 handle.onkeydown=e=>{
  const delta={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-16],ArrowDown:[0,16]}[e.key]
  if(!delta)return
  e.preventDefault();ytMove(d,d.x+delta[0],d.y+delta[1])
 }
 const fit=()=>ytMove(d)
 const watcher=new ResizeObserver(fit)
 watcher.observe(d.host)
 window.addEventListener('resize',fit)
 window.visualViewport?.addEventListener('resize',fit)
 window.visualViewport?.addEventListener('scroll',fit)
 d.detach=()=>{
  watcher.disconnect()
  window.removeEventListener('resize',fit)
  window.visualViewport?.removeEventListener('resize',fit)
  window.visualViewport?.removeEventListener('scroll',fit)
 }
 fit()
}
function ytDispose(){
 const d=ytDock
 if(!d)return
 ytDock=null
 clearInterval(d.tick)
 clearTimeout(d.pauseTimer)
 d.player?.destroy?.()
 d.detach?.()
 for(const side of ['left','right','top','bottom'])d.host.style.removeProperty(side)
 d.host.classList.remove('ytMini','ytHidden','ytPanel','ytBare')
}
function ytMount(path,link){
 const host=$('#tunesDock'),playlist=path.includes('list=')
 const d=ytDock={host,playlist,ready:false,hidden:false,player:null}
 host.hidden=false;host.classList.remove('folded');host.classList.add('ytPanel')
 host.innerHTML='<div class="tunesHead"><button type="button" class="ytGrip" title="Drag to move" aria-label="Move player by dragging or using arrow keys">⠿</button>'+btn('ytMini','Mini','soft','Compact video')+btn('ytBare','Hide controls','link')+btn('amMusic','Change','link')+ib('tunesClose','x','Close YouTube')+'</div>'+
 '<div class="ytBody"><iframe id="ytFrame" title="YouTube player" referrerpolicy="strict-origin-when-cross-origin" width="100%" height="205" src="https://www.youtube-nocookie.com/embed/'+esc(path)+'&amp;enablejsapi=1&amp;origin='+encodeURIComponent(location.origin)+'" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>'+
 '<div class="ytTransport" hidden>'+ib('ytPlay','play','Play','primary')+(playlist?ib('ytNext','skip-forward','Next song'):'')+ib('ytMute','volume-2','Mute')+'<input type="range" min="0" max="100" step="1" aria-label="YouTube volume"></div>'+
 '<div class="ytFoot"><a target="_blank" rel="noopener noreferrer" href="'+esc(link)+'">YouTube ↗</a>'+btn('ytHide','Pause & hide','link')+'</div></div>'
 host.classList.add('ytBare')
 host.querySelector('[data-action="ytBare"]').textContent='Show controls'
 ytDraggable(d)
 const frame=host.querySelector('iframe'),slider=host.querySelector('input')
 slider.oninput=()=>{
  if(!d.ready)return
  const p=d.player
  if(+slider.value>0)p.unMute()
  p.setVolume(+slider.value)
 }
 ytLoad().then(()=>{
  if(ytDock!==d||d.resume||!frame.isConnected)return
  d.player=new YT.Player(frame,{host:'https://www.youtube-nocookie.com',events:{
   onReady:e=>{
    if(ytDock!==d)return
    d.ready=true;d.player=e.target
    host.querySelector('.ytTransport').hidden=false
    ytPaint(d)
    d.tick=setInterval(()=>ytPaint(d),650)
   },
   onStateChange:e=>{
    if(ytDock!==d)return
    if(d.hidden&&(e.data===1||e.data===3))e.target.pauseVideo()
    if(d.hiding&&e.data===2)ytHideNow(d)
    ytPaint(d)
   },
   onError:()=>{if(ytDock===d)toast('This item cannot play here. Try another or open YouTube.')}
  }})
 }).catch(()=>{if(ytDock===d)toast('Use the controls inside the video.')})
}
function ytPaint(d){
 if(!d.ready||d.hidden||ytDock!==d)return
 const p=d.player,playing=[1,3].includes(p.getPlayerState()),muted=p.isMuted(),volume=p.getVolume()
 const set=(a,i,label)=>{
  const b=d.host.querySelector('[data-action="'+a+'"]')
  if(b.title===label)return
  b.title=label;b.setAttribute('aria-label',label);b.innerHTML=icon(i,19)
 }
 set('ytPlay',playing?'pause':'play',playing?'Pause':'Play')
 set('ytMute',muted?'volume-x':'volume-2',muted?'Unmute':'Mute')
 const slider=d.host.querySelector('input')
 if(document.activeElement!==slider&&Number.isFinite(volume))slider.value=volume
}
function ytHideNow(d){
 if(ytDock!==d)return
 clearTimeout(d.pauseTimer)
 d.hiding=false;d.hidden=true
 d.host.classList.add('ytHidden')
 const b=d.host.querySelector('[data-action="ytBare"]')
 b.textContent=d.playOnShow?'Show & play':'Show YouTube'
}
function ytControl(a){
 const d=ytDock
 if(!d)return
 const p=d.player,h=d.host
 if(a==='ytMini'){
  const small=h.classList.toggle('ytMini'),b=h.querySelector('[data-action="ytMini"]')
  b.textContent=small?'Expand':'Mini';b.title=small?'Expand video':'Compact video';b.setAttribute('aria-label',b.title)
  return
 }
 if(a==='ytShow'||d.hidden){
  if(d.resume)return d.resume()
  d.hidden=false;h.classList.remove('ytHidden')
  h.querySelector('[data-action="ytBare"]').textContent='Hide controls'
  if(d.playOnShow&&d.ready){d.playOnShow=false;p.playVideo()}
  ytPaint(d);return
 }
 if(a==='ytBare'){
  const bare=h.classList.toggle('ytBare')
  h.querySelector('[data-action="ytBare"]').textContent=bare?'Show controls':'Hide controls'
  ytMove(d);return
 }
 if(a==='ytHide'){
  if(!d.ready){
   const f=h.querySelector('iframe')
   f.src='about:blank'
   d.player?.destroy?.();d.player=null
   d.resume=()=>{const link=h.querySelector('a').href,path=musicPath(link);closeTunes();ytMount(path,link)}
   return ytHideNow(d)
  }
  d.playOnShow=[1,3].includes(p.getPlayerState())
  if(!d.playOnShow)return ytHideNow(d)
  d.hiding=true;clearTimeout(d.pauseTimer)
  d.pauseTimer=setTimeout(()=>{if(d.hiding){d.hiding=false;toast('Pause the video first, then tap Hide.')}},2000)
  p.pauseVideo();return
 }
 if(!d.ready)return
 if(a==='ytPlay')return [1,3].includes(p.getPlayerState())?p.pauseVideo():p.playVideo()
 if(a==='ytNext'&&d.playlist)return p.nextVideo()
 if(a==='ytMute')return p.isMuted()?p.unMute():p.mute()
}
