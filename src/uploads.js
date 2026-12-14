const roomUrls={cover:null,track:null}
let trackPlayer=null,uploading=false
async function resizePhoto(file,small){
 if(!file||!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>16000000)throw Error('Choose a JPG, PNG or WebP up to 16 MB.')
 const pic=await createImageBitmap(file).catch(()=>{throw Error('Unable to open this photo.')})
 let canvas=document.createElement('canvas'),ratio=Math.min(1,(small?420:1920)/Math.max(pic.width,pic.height))
 canvas.width=Math.max(1,Math.round(pic.width*ratio));canvas.height=Math.max(1,Math.round(pic.height*ratio))
 const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(pic,0,0,canvas.width,canvas.height);pic.close()
 for(let q of [.86,.69,.52,.36,.25]){
  if(small){let url=canvas.toDataURL('image/jpeg',q);if(url.length<35000)return url}
  else {let blob=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',q));if(blob&&blob.size<=2000000)return blob}
 }
 throw Error('Try a smaller photo.')
}
const mediaPath=(code,kind,id)=>'/api/files/'+code+'/'+kind+'/'+id
function roomUpload(kind){
 if(uploading||!room?.admin)return
 const code=room.code,cover=kind==='cover'
 dialog(cover?'Upload a background':'Upload music','<label>'+(cover?'Photo · JPG, PNG or WebP up to 16 MB':'Track · MP3 up to 15 MB')+'<input id="roomFile" type="file" accept="'+(cover?'image/jpeg,image/png,image/webp':'audio/mpeg,.mp3')+'"></label><p>Choose media you can share. Current and future room members can access it while it’s selected. '+(cover?'':'Everyone controls their own playback.')+'</p><div id="uploadStatus" role="status"></div>',()=>{
  const input=$('#roomFile'),file=input.files[0]
  if(uploading)return false
  if(!file||!cover&&(!/\.mp3$/i.test(file.name)||file.size>15000000)){toast(cover?'Choose a photo.':'Choose an MP3 up to 15 MB.');return false}
  const submit=modal.querySelector('button[type=submit]')
  uploading=submit.disabled=true;$('#uploadStatus').textContent='Uploading…'
  ;(async()=>{
   let blob=cover?await resizePhoto(file,false):file
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('')
   if(!modal.open||input!==$('#roomFile')||code!==room?.code)return
   const res=await personalFetch(mediaPath(code,kind,uid()),{method:'POST',headers:{'X-Daybloom':account,'Content-Type':'application/octet-stream','X-File-Hash':hash},body:blob,signal:AbortSignal.timeout(90000)})
   const r=await res.json()
   if(!res.ok)throw Error(r.error||'Upload failed.')
   if(room?.code===code){if(input===$('#roomFile'))modal.close();showRoom(r,true);toast(cover?'Background updated':'Track ready · Select Listen')}
  })().catch(e=>{if($('#uploadStatus'))$('#uploadStatus').textContent='';toast(e.message||'Try uploading again.')}).finally(()=>{uploading=submit.disabled=false})
  return false
 },cover?'Use background':'Share music')
}
function stopTrackPlayer(){if(trackPlayer){trackPlayer.pause();trackPlayer.src='';trackPlayer=null}}
function refreshMedia(){
 for(let kind of ['cover','track']){
  const id=room?.[kind]?.id,old=roomUrls[kind]
  if(old?.id!==id){
   if(kind==='track')stopTrackPlayer()
   if(old?.url)URL.revokeObjectURL(old.url)
   roomUrls[kind]=null
  }
  if(id&&kind==='cover'&&page==='Study rooms'&&!roomUrls.cover)loadMedia(kind).catch(()=>{})
 }
}
async function loadMedia(kind){
 const code=room.code,id=room[kind].id
 const cur=roomUrls[kind]
 if(cur?.id===id&&!cur.error)return cur.loading
 const slot=roomUrls[kind]={id}
 slot.loading=(async()=>{
  try{
   const res=await personalFetch(mediaPath(code,kind,id),{headers:{'X-Daybloom':account},signal:AbortSignal.timeout(90000)})
   if(!res.ok)throw Error()
   const blob=await res.blob()
   if(slot!==roomUrls[kind])return
   slot.url=URL.createObjectURL(blob)
   if(kind==='cover'&&$('#roomCover')){$('#roomCover').src=slot.url;customize()}
   return slot.url
  }catch{slot.error=true;if(kind==='cover'&&room?.cover?.id===id)render();throw Error('Unable to load this file. Please retry.')}
 })()
 return slot.loading
}
function customCover(){
 const url=roomUrls.cover?.url
 return '<div class="scenery myScene">'+(url?'<img alt="" id="roomCover" src="'+url+'">':'<img alt="" id="roomCover">')+'</div>'
}
function roomSound(r){
 if(!r.track)return '<b>'+music[r.music]+'</b>'+(r.music?btn('roomListen',soundtrack?'Mute':'Listen','soft')+(soundtrack?'<input id="ambientLevel" type="range" min="0" max="1" step=".05" aria-label="Soundtrack volume" value="'+roomLevel+'">':''):'')
 return '<b>Uploaded MP3</b>'+btn('mp3Play',trackPlayer?'Mute':'Listen','soft')+(trackPlayer?'<input id="trackLevel" type="range" min="0" max="1" step=".05" aria-label="Music volume" value="'+trackPlayer.volume+'">':'')
}
async function localListen(){
 if(trackPlayer){stopTrackPlayer();render();return}
 if(!room?.track)return
 const player=trackPlayer=new Audio()
 player.loop=true;player.volume=.4;render()
 try{
  const src=await loadMedia('track')
  if(!src||player!==trackPlayer)return
  player.src=src;await player.play()
 }catch{if(player===trackPlayer){stopTrackPlayer();render();toast('Playback failed. Tap Listen to retry or choose another MP3.')}}
}
document.addEventListener('input',e=>{if(e.target.id==='trackLevel'&&trackPlayer)trackPlayer.volume=+e.target.value})

