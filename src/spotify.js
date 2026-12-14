const sp={player:null,device:'',state:null,list:[],offset:0,version:0}
const spReturn=()=>location.origin+'/spotify-callback'
const spKey=()=> 'daybloom.spotify.'+account
function spClient(){
 try{return localStorage.getItem(spKey())||''}catch{return ''}
}
function spAuth(){
 try{return JSON.parse(sessionStorage.getItem(spKey())||'null')}catch{return null}
}
function spGuide(){
 dialog('Connect Spotify','<p>Full playback requires Spotify Premium and a browser that supports protected audio. Set this up once on this browser.</p>'+
 '<ol class="spSteps"><li>Open the <a target="_blank" rel="noopener noreferrer" href="https://developer.spotify.com/dashboard">Spotify Developer Dashboard ↗</a>. Sign in and choose <b>Create app</b>, or open your existing personal app.</li>'+
 '<li>Use a name like <b>My Daybloom player</b>. Describe your personal study player. Select Web API and Web Playback SDK if asked.</li>'+
 '<li>In Redirect URIs, add this exact address and save your changes.</li></ol><div class="spAddress"><code>'+esc(spReturn())+'</code>'+btn('spCopy','Copy','soft')+'</div>'+
 '<p>Copy the public Client ID from the app settings. Keep the Client Secret private. Personal apps allow up to five approved users.</p>'+
 field('Spotify Client ID','client',spClient(),'text','required maxlength="32" autocomplete="off" placeholder="32-character public ID"')+
 '<small>Spotify will ask permission to read your profile, including email, see your playlists and control playback. Daybloom keeps the ID in this browser and the authorization in this tab. Disconnect anytime.</small>',v=>{
 if(!/^[a-f0-9]{32}$/i.test(v.client)){toast('Enter the 32-character Client ID from Spotify.');return false}
 try{localStorage.setItem(spKey(),v.client)}catch{toast('Allow browser storage to connect.');return false}
 spConnect().catch(spError);return false
 },'Authorize with Spotify')
}
const sp64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
function spError(e){
 const message=e?.message||'Spotify could not connect. Please try again.'
 if(signedOut)return
 const area=document.getElementById('spStatus')
 if(area)area.textContent=message
 else if(document.getElementById('spConnecting'))dialog('Spotify connection',blank(esc(message))+btn('spGuide','Check settings','soft'))
 else toast(message)
}
async function spConnect(){
 if(!spClient())return spGuide()
 if(sp.cancel)sp.cancel()
 const popup=window.open('about:blank','_blank','popup,width=520,height=720')
 if(!popup)throw Error('Allow pop-ups for Daybloom, then try again.')
 const state=sp64(crypto.getRandomValues(new Uint8Array(24))),verifier=sp64(crypto.getRandomValues(new Uint8Array(48))),client=spClient(),version=sp.version
 const challenge=sp64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)))
 const params=new URLSearchParams({client_id:client,response_type:'code',redirect_uri:spReturn(),code_challenge:challenge,code_challenge_method:'S256',state,scope:'streaming user-read-email user-read-private playlist-read-private playlist-read-collaborative user-modify-playback-state'})
 dialog('Connecting Spotify','<p id="spConnecting">Approve access in the Spotify window. You can stay on this page.</p>'+btn('spCancel','Cancel','outline'))
 const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('dbSpotify'+state):null
 let done=false
 function clear(){
 done=true;clearInterval(timer);window.removeEventListener('message',receive);channel?.close();sp.cancel=null
 try{popup.close()}catch{}
 }
 function receive(e){
 if(e.origin!==location.origin||e.source!==popup)return
 accept(e.data)
 }
 function accept(value){
 if(done||value?.state!==state)return
 clear()
 if(!value.code)return spError(Error('Spotify access was declined. You can reconnect when ready.'))
 spToken({code:value.code,code_verifier:verifier,grant_type:'authorization_code',redirect_uri:spReturn(),client_id:client},version).then(()=>{
 if(version!==sp.version)return
 if(document.getElementById('spConnecting'))modal.close()
 spOpen().catch(spError)
 }).catch(spError)
 }
 const timer=setInterval(()=>{if(!document.getElementById('spConnecting')||!modal.open||Date.now()-started>180000){clear();if(modal.open&&document.getElementById('spConnecting'))spError(Error('Authorization timed out. Please try again.'))}},800),started=Date.now()
 sp.cancel=clear
 window.addEventListener('message',receive)
 if(channel)channel.onmessage=e=>accept(e.data)
 popup.location.replace('https://accounts.spotify.com/authorize?'+params)
}
async function spToken(form,version){
 const r=await fetch('https://accounts.spotify.com/api/token',{method:'POST',body:new URLSearchParams(form),signal:AbortSignal.timeout(20000)})
 if(version!==sp.version||signedOut)throw Error('Spotify disconnected.')
 if(!r.ok){
 if(form.refresh_token&&r.status===400)spLogout()
 throw Error('Spotify authorization failed. Check the Client ID and redirect address, then reconnect.')
 }
 const t=await r.json()
 if(version!==sp.version||signedOut)throw Error('Spotify disconnected.')
 sessionStorage.setItem(spKey(),JSON.stringify({token:t.access_token,refresh:t.refresh_token||form.refresh_token,expires:Date.now()+1000*t.expires_in}))
 return t.access_token
}
async function spAccess(force=false){
 const auth=spAuth()
 if(!auth)throw Error('Connect your Spotify account first.')
 if(!force&&auth.expires>Date.now()+60000)return auth.token
 if(!sp.refresh)sp.refresh=spToken({client_id:spClient(),grant_type:'refresh_token',refresh_token:auth.refresh},sp.version).finally(()=>{sp.refresh=null})
 return sp.refresh
}
async function spApi(path,body,retry=true){
 const token=await spAccess(),r=await fetch('https://api.spotify.com/v1/'+path,{method:body?'PUT':'GET',headers:{Authorization:'Bearer '+token,...body?{'Content-Type':'application/json'}:{}},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)})
 if(r.status===401&&retry){await spAccess(true);return spApi(path,body,false)}
 if(!r.ok)throw Error(r.status===403?'Check Spotify Premium, app access and playback restrictions.':r.status===429?'Spotify is busy. Wait before trying again.':r.status===404?'Player unavailable. Reconnect the player and try again.':'Spotify could not complete this request.')
 if(r.status!==204&&!body)return r.json()
}
function spSdk(){
 if(window.Spotify?.Player)return Promise.resolve()
 if(sp.loading)return sp.loading
 sp.loading=new Promise((ok,fail)=>{
 const script=document.createElement('script')
 const timeout=setTimeout(()=>script.onerror(),18000)
 window.onSpotifyWebPlaybackSDKReady=()=>{clearTimeout(timeout);ok()}
 script.onerror=()=>{clearTimeout(timeout);script.remove();sp.loading=null;fail(Error('Spotify player blocked. Check browser permissions for Spotify and protected content.'))}
 script.src='https://sdk.scdn.co/spotify-player.js'
 document.head.appendChild(script)
 })
 return sp.loading
}
function spStop(){
 sp.version++;sp.cancel?.();sp.player?.disconnect()
 Object.assign(sp,{player:null,device:'',state:null,refresh:null,list:[],offset:0})
}
function spLogout(){
 spStop()
 try{sessionStorage.removeItem(spKey())}catch{}
 closeTunes()
}
function spPaint(){
 const slot=document.getElementById('spPlaying')
 if(!slot)return
 const track=sp.state?.track_window?.current_track
 const artwork=track?.album?.images?.[0]?.url
 slot.innerHTML=(track?'<div class="spTrack">'+(/^https:\/\/i\.scdn\.co\//.test(artwork)?'<img alt="" src="'+esc(artwork)+'">':'')+'<div><a target="_blank" rel="noopener noreferrer" href="https://open.spotify.com/track/'+esc(track.id)+'">'+esc(track.name)+'</a><small>'+esc(track.artists.map(x=>x.name).join(', '))+'</small></div></div>':'')+
 '<div class="spControls">'+btn('spLibrary','My playlists','soft')+(track?btn('spPrev','‹‹','outline','Previous track')+btn('spPause',icon(sp.state.paused?'play':'pause',16),'primary',sp.state.paused?'Resume':'Pause')+ib('spNext','skip-forward','Next track'):'')+'</div>'
}
async function spOpen(){
 const host=document.getElementById('tunesDock')
 if(!spAuth())return tunesSetup()
 if(sp.player)spStop()
 const version=sp.version
 host.hidden=false;host.classList.remove('folded');delete host.dataset.path
 host.innerHTML='<div class="tunesHead">'+btn('tunesFold',icon('headphones',17)+'Spotify','link','Minimize or expand Spotify')+btn('spMenu','Settings','link')+ib('tunesFold','minus','Minimize player')+ib('tunesClose','x','Stop and close Spotify')+'</div><div id="spPlaying"></div><small role="status" id="spStatus">Connecting player…</small>'
 spPaint()
 await spSdk()
 if(version!==sp.version)return
 const player=sp.player=new Spotify.Player({name:'Daybloom',getOAuthToken:cb=>spAccess().then(key=>{if(player===sp.player)cb(key)}).catch(spError),volume:.5})
 const on=(event,callback)=>player.addListener(event,v=>{if(sp.player===player)callback(v)})
 on('ready',({device_id})=>{sp.device=device_id;$('#spStatus').textContent='Ready · Choose a playlist to start.'})
 on('not_ready',()=>{sp.device='';$('#spStatus').textContent='Player offline. Use Settings to reconnect.'})
 on('player_state_changed',state=>{sp.state=state;spPaint();if(state)$('#spStatus').textContent=state.paused?'Paused':'Playing on Daybloom'})
 on('account_error',()=>spError(Error('Spotify Premium is required for full playback.')))
 on('initialization_error',()=>spError(Error('Protected audio unavailable. Enable DRM in your browser or try another device.')))
 on('authentication_error',()=>spError(Error('Authorization expired. Disconnect and connect again in Settings.')))
 on('playback_error',()=>spError(Error('Spotify cannot play this item. Try another playlist.')))
 on('autoplay_failed',()=>spError(Error('Tap Resume to allow playback on this device.')))
 if(!await player.connect()&&player===sp.player)throw Error('Could not start Spotify. Use Settings to reconnect.')
}
async function spLibrary(offset=0){
 const version=sp.version
 dialog('My playlists','<p id="spLoading">Loading your Spotify playlists…</p>')
 const loading=$('#spLoading')
 try{
 const result=await spApi('me/playlists?limit=20&offset='+offset)
 if(version!==sp.version||!modal.open||loading!==$('#spLoading'))return
 sp.offset=offset;sp.list=result.items.filter(x=>x&&/^[A-Za-z0-9]{22}$/.test(x.id))
 dialog('My playlists',strip(btn('spPaste','Play a link','soft'),btn('spDeep','Deep Focus','soft'))+
 (sp.list.map((x,i)=>listRow(x.name,x.owner?.display_name||'Spotify',btn('spPlay:'+i,icon('play',16),'primary','Play '+x.name))).join('')||'<p>No playlists found. Try a Spotify link.</p>')+
 strip(offset?btn('spBack','Previous','link'):'',result.next?btn('spMore','Next','link'):''))
 }catch(e){if(version===sp.version&&loading===$('#spLoading'))dialog('My playlists',blank(esc(e.message))+btn('spLibrary','Retry','soft')+btn('spPaste','Play a link','soft'))}
}
async function spPlay(path){
 if(!sp.device||!sp.player){toast('Wait for the player to connect, or reconnect in Spotify settings.');return}
 const [kind,id]=path.split('/'),uri='spotify:'+kind+':'+id
 const version=sp.version
 const device=sp.device
 await sp.player.activateElement()
 if(version!==sp.version)return
 modal.close()
 $('#spStatus').textContent='Starting playback…'
 await spApi('me/player/play?device_id='+encodeURIComponent(device),kind==='track'?{uris:[uri]}:{context_uri:uri})
}
async function spAction(a,id){
 if(a==='spGuide')return spGuide()
 if(a==='spConnect')return spConnect()
 if(a==='spCopy'){await navigator.clipboard.writeText(spReturn());return toast('Redirect address copied')}
 if(a==='spCancel'){sp.cancel?.();modal.close();return}
 if(a==='spLibrary'||a==='spMore'||a==='spBack')return spLibrary(a==='spLibrary'?0:sp.offset+(a==='spMore'?20:-20))
 if(a==='spPlay')return spPlay('playlist/'+sp.list[+id].id)
 if(a==='spDeep')return spPlay(spotifyPath(spotifyFocus))
 if(a==='spPause'){await sp.player.activateElement();return sp.player.togglePlay()}
 if(a==='spPrev')return sp.player.previousTrack()
 if(a==='spNext')return sp.player.nextTrack()
 if(a==='spPaste')return dialog('Play a Spotify link',field('Song, playlist, album or artist','url','','text','required placeholder="https://open.spotify.com/…"'),v=>{
 const path=spotifyPath(v.url)
 if(!path||/^(episode|show)/.test(path)){toast('Choose a song, playlist, album or artist.');return false}
 spPlay(path).catch(spError);return false
 },'Play here')
 if(a==='spMenu')return dialog('Spotify settings',blank('Playback is private to this device. Disconnect to clear Spotify access from this tab.')+strip(btn('spReconnect','Reconnect player','soft'),btn('spDisconnect','Disconnect','outline'))+'<a href="https://www.spotify.com/account/apps/" target="_blank" rel="noopener noreferrer">Manage Spotify permissions ↗</a>')
 if(a==='spReconnect'){modal.close();return spOpen()}
 if(a==='spDisconnect'){spLogout();modal.close();toast('Spotify disconnected')}
}
