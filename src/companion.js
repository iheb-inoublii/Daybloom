function myDayFriend(){
 const i=groveCurrent(),p=groveFriend(i)
 return btn('buddyVisit',grovePet(i,p.bond)+'<span>'+esc(p.name)+'</span>','dayFriend','Visit '+p.name)
}
let cheerTimer
function cheerForWork(before,reason){
 const {total,level}=score(),gain=total-before.total
 if(gain<=0||typeof document.createElement!=='function')return
 const coins=groveBalance()-before.balance
 const i=groveCurrent(),p=groveFriend(i)
 clearTimeout(cheerTimer)
 document.getElementById('workCheer')?.remove()
 const card=document.createElement('div')
 card.id='workCheer'
 card.setAttribute('role','status')
 card.innerHTML='<div class="cheerPet">'+grovePet(i,p.bond)+'<i>✦</i><i>♥</i><i>✦</i></div><div><b>'+esc(level>before.level?'Level '+level+' unlocked!':reason)+'</b><small>'+esc(p.name)+' cheers you on!</small><div class="cheerPoints"><strong>+'+gain+' XP</strong><strong>+'+coins+' coins</strong></div></div>'
 ;(modal.open?modal:document.body).appendChild(card)
 const friend=document.querySelector('.dayFriend')
 if(friend&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
 friend.querySelector('svg').animate([{transform:'translateY(0)'},{transform:'translateY(-13px) rotate(7deg)'},{transform:'translateY(0)'},{transform:'translateY(-7px) rotate(-5deg)'},{transform:'translateY(0)'}],{duration:900})
 }
 cheerTimer=setTimeout(()=>card.remove(),3800)
}
const workBefore=()=>({...score(),balance:groveBalance()})
const spotifyButton=()=>btn('tunesOpen',icon('headphones',17)+'Music','soft')
const spotifyFocus='https://open.spotify.com/playlist/37i9dQZF1DWZeKCadgRdKQ'
function spotifyPath(value){
 const cleaned=value.trim().replace(/^https:\/\/open\.spotify\.com\/user\/spotify\/playlist\//,'https://open.spotify.com/playlist/')
 const match=cleaned.match(/^(?:https:\/\/open\.spotify\.com\/(?:intl-[a-zA-Z-]+\/)?(?:embed\/)?|spotify:)(playlist|album|track|episode|show|artist)[/:]([A-Za-z0-9]{22})\/?(?:[?#].*)?$/)
 return match?match[1]+'/'+match[2]:''
}
function tunesSetup(){
 const last=data.studyMusic?.link||''
 dialog('Study with Spotify',btn('spConnect','Connect Spotify','primary')+(spClient()?btn('spGuide','Connection settings','link'):'')+'<small>Spotify Premium · Play full songs and your playlists inside Daybloom. First-time setup requires a Spotify developer app.</small><h3>Listen with the embedded player</h3>'+
 btn('tunesFocus',icon('play',16)+'Deep Focus · Spotify playlist','soft')+
 field('Or paste a Spotify link','link',last,'text','required placeholder="https://open.spotify.com/playlist/…"')+
 check('remember','Remember this link on my account',!!last)+
 '<small>In Spotify, choose Share → Copy link. Supports playlists, albums, songs, artists and podcasts. Opening the player connects to Spotify. Playback may be limited to previews.</small>',v=>{
 const path=spotifyPath(v.link)
 if(!path){toast('Use a full open.spotify.com link or Spotify URI.');return false}
 if(v.remember)change({kind:'studyMusic',id:'studyMusic',link:'https://open.spotify.com/'+path})
 else if(last)change(remove('studyMusic'))
 launchTunes(path)
 },'Open player')
}
function launchTunes(path){
 const host=document.getElementById('tunesDock')
 if(!host||!path)return
 host.hidden=false;host.classList.remove('folded')
 if(host.dataset.path===path)return
 host.dataset.path=path
 host.innerHTML='<div class="tunesHead">'+btn('tunesFold',icon('headphones',17)+'Spotify','link','Minimize or expand Spotify')+btn('tunesChange','Change','link')+ib('tunesFold','minus','Minimize player')+ib('tunesClose','x','Stop and close Spotify')+'</div><iframe title="Spotify player" width="100%" height="152" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" src="https://open.spotify.com/embed/'+path+'?utm_source=generator" allowfullscreen></iframe><a target="_blank" rel="noopener noreferrer" href="https://open.spotify.com/'+path+'">Open in Spotify '+icon('arrow-up-right',14)+'</a>'
}
function closeTunes(){
 radioStop()
 ytDispose()
 if(sp.player||sp.loading)spStop()
 const host=document.getElementById?.('tunesDock')
 if(host){host.hidden=true;host.innerHTML='';if(host.dataset)delete host.dataset.path}
}
function tunesAction(a){
 const host=document.getElementById('tunesDock')
 if(a==='tunesOpen'&&radioDock)return radioBrowse()
 if(a==='tunesClose')return closeTunes()
 if(a==='tunesFold')return host.classList.toggle('folded')
 if(a==='tunesFocus'){modal.close();return launchTunes(spotifyPath(spotifyFocus))}
 if(a==='tunesOpen'&&!host.hidden){if(ytDock?.hidden)return ytControl('ytShow');host.classList.remove('folded');return}
 musicChoice()
}
