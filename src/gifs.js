// Search labels derived from googlefonts/emoji-metadata, Emoji 17.0 (Apache 2.0).
const notoIndex=/*GIF_INDEX*/
const gifAliases=[
 ['lol laugh funny haha lmao laughing memes','joy|rofl|laugh|grin|zany|smile cat'],
 ['yay happy excited congrats celebrate party birthday','party|confetti|star struck|smile|grin|cake|clap|fireworks'],
 ['love miss you kiss hugs cute','heart|kiss|hug|blush|pleading'],
 ['no angry mad nope annoyed','rage|angry|unamused|head shake|rolling eyes|cursing|thumbs down'],
 ['yes ok thanks thank you great good nice','thumbs up|head nod|clap|folded hands|ok hand|100|salute'],
 ['hi hey bye hello wave','waving|raised hand|salute'],
 ['cry sad sorry tears','cry|sad|frown|pleading|broken heart|worried'],
 ['wow omg surprised shock','scream|astonished|exploding|open mouth|flushed'],
 ['sleep tired good night','sleep|yawn|zzz|moon face'],
 ['study work school focus','book|writing|pencil|computer|thinking|coffee|brain|teacher'],
 ['dance music','danc|disco|music|headphone|party|guitar'],
 ['pets animals','cat|dog|bear|monkey|rabbit|hamster']
]
function searchNoto(query){
 const q=query.toLowerCase().trim().replace(/[-_]+/g,' ')
 const words=q.split(/\s+/)
 const hints=gifAliases.filter(([keys])=>q&&(' '+keys+' ').includes(' '+q+' ')).map(([,s])=>new RegExp(s))
 const rows=notoIndex.filter(([id,label,group])=>{
  const tags=label+' '+['faces emotions','people','animals nature','food drink','travel places','sports activities','objects','symbols','flags'][group]
  return !q||words.every(w=>tags.includes(w))||hints.some(re=>re.test(label))||String.fromCodePoint(...id.split('_').map(x=>parseInt(x,16))).includes(q)
 })
 const order=['joy','red heart','party popper','thumbs up','heart eyes','rofl','fire','cry','hug face','thinking face','clap','waving hand']
 const rank=([,s])=>q?(s===q?0:s.includes(q)?1:2):order.includes(s)?order.indexOf(s):99
 return rows.sort((a,b)=>rank(a)-rank(b)).map(([id,label])=>{
  const url='https://fonts.gstatic.com/s/e/notoemoji/latest/'+id+'/512.gif'
  return {label,url,preview:url,name:'Noto-'+id+'.gif'}
 })
}
const gifCache=new Map()
async function commonsGifs(q,signal){
 if(gifCache.has(q))return gifCache.get(q)
 const {items}=await communityAPI('gifSearch',{term:q})
 if(signal.aborted)return []
 if(gifCache.size>=12)gifCache.delete(gifCache.keys().next().value)
 gifCache.set(q,items)
 return items
}
function gifCredit(name){
 if(/^Noto-[0-9a-f_]+\.gif$/.test(name))return '<small>Animated Noto Emoji by <a target="_blank" rel="noopener noreferrer" href="https://googlefonts.github.io/noto-emoji-files/">Google</a> · <a target="_blank" rel="noopener noreferrer" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></small>'
 const id=/^Commons-([0-9]+)\.gif$/.exec(name)?.[1]
 return id?'<small><a target="_blank" rel="noopener noreferrer" href="https://commons.wikimedia.org/?curid='+id+'">Wikimedia Commons · Source, creator and license</a></small>':''
}
async function gifAsset(url,signal){
 if(url.startsWith('https://fonts.gstatic.com/'))return fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal})
 return personalFetch('/api/community',{method:'POST',headers:{'Content-Type':'application/json','X-Daybloom':account},body:JSON.stringify({op:'gifAsset',url}),signal})
}
// Keep only the public GIF identifier. Never fetch an arbitrary pasted URL.
function giphyId(value){
 const text=String(value||'').trim()
 if(!/^https:\/\//i.test(text)||text.length>2048||/\s/.test(text))return ''
 try{
  const u=new URL(text)
  if(u.username||u.password||u.port)return ''
  const page=/^(www\.|m\.)?giphy\.com$/.test(u.hostname)
  const media=/^media\d*\.giphy\.com$/.test(u.hostname)
  const path=u.pathname.replace(/\/$/,'')
  if(page&&/^\/(gifs|stickers|embed)\/[^/]+$/.test(path)){
   const id=path.split('/').pop().split('-').pop()
   return /^[a-zA-Z0-9]{5,64}$/.test(id)?id:''
  }
  return media?(/^\/media\/(?:v1\.[^/]+\/)?([a-zA-Z0-9]{5,64})\/[\w.-]+\.(?:gif|webp)$/i.exec(path)?.[1]||''):''
 }catch{return ''}
}
const giphyMedia=id=>'https://media.giphy.com/media/'+id+'/giphy.gif'
const giphyPage=id=>'https://giphy.com/gifs/'+id
function giphyBubble(text){
 const id=giphyId(text)
 if(!id)return ''
 return '<a class="gifRemote" target="_blank" rel="noopener noreferrer" href="'+giphyPage(id)+'"><img loading="lazy" referrerpolicy="no-referrer" alt="View GIF on GIPHY" src="'+giphyMedia(id)+'"><small>GIF via GIPHY ↗</small></a>'
}
function giphyPanel(host,query,sendLink){
 host.innerHTML='<small>Find a GIF on GIPHY, copy its link, then paste it here. Previews and shared GIFs load from GIPHY.</small><a class="giphySearch" href="https://giphy.com/" target="_blank" rel="noopener noreferrer">Search GIPHY ↗</a><div class="giphyPreview"></div><div class="giphyActions"><button type="button" class="soft">Football meme</button><button type="button" class="primary" disabled>Send GIF</button></div><small role="status"></small>'
 const link=host.querySelector('a'),box=host.querySelector('.giphyPreview'),[example,submit]=host.querySelectorAll('button'),status=host.querySelector('[role=status]')
 let ready='',sending=false
 function update(){
  const raw=query.value.trim(),id=giphyId(raw)
  ready='';submit.disabled=true;box.replaceChildren()
  link.href='https://giphy.com/'+(raw&&!/^https?:/i.test(raw)?'search/'+encodeURIComponent(raw.slice(0,100)):'')
  link.textContent=raw&&!/^https?:/i.test(raw)?'Search GIPHY for “'+raw.slice(0,40)+'” ↗':'Search GIPHY ↗'
  status.textContent=''
  if(!id){
   if(/^https?:/i.test(raw))status.textContent='Use a full giphy.com GIF page or media.giphy.com image link.'
   return
  }
  status.textContent='Loading preview…'
  const img=new Image()
  img.referrerPolicy='no-referrer';img.alt='GIPHY preview'
  img.onload=()=>{if(box.contains(img)){ready=id;submit.disabled=false;status.textContent='Ready to send'}}
  img.onerror=()=>{if(box.contains(img)){box.replaceChildren();status.textContent='Could not load this GIF. Check the link or try another.'}}
  box.append(img);img.src=giphyMedia(id)
 }
 example.onclick=()=>{query.value='https://giphy.com/gifs/football-meme-tasruf-eguKu30iC3sohkV5Sl';update()}
 submit.onclick=async()=>{
  if(!ready||sending||ready!==giphyId(query.value))return
  sending=true;submit.disabled=query.disabled=example.disabled=true
  status.textContent='Sending…'
  try{
   await sendLink(giphyPage(ready))
   if(host.isConnected&&modal.open)modal.close()
  }catch{status.textContent='Could not send. Reopen this chat and try again.'}
  finally{sending=false;submit.disabled=query.disabled=example.disabled=false}
 }
 update()
 return update
}
function browseGifs(recipient,send,sendLink){
 dialog('GIFs','<div class="gifBrowser"><small>Tap a GIF to send it to <b>'+esc(recipient)+'</b></small><input type="search" aria-label="Search GIFs" placeholder="Search GIFs… try love, cats or happy" maxlength="2048" autofocus><div class="gifTabs"><button type="button" class="soft">Reactions</button><button type="button" class="outline">Wikimedia</button><button type="button" class="outline">GIPHY</button><button type="button" class="link">Upload GIF</button></div><div class="gifTopics">'+['Funny','Love','Yes','Wow','Sad','Cat','Dance','Study','Party','Sleep'].map(t=>'<button type="button" class="outline">'+t+'</button>').join('')+'</div><small role="status"></small><div class="gifResults"></div><div class="gifSource"></div></div>')
 const root=$('.gifBrowser'),input=root.querySelector('input'),grid=$('.gifResults'),status=root.querySelector('[role=status]'),tabs=root.querySelectorAll('.gifTabs button')
 let web=false,timer,controller,busy=false
 const active=()=>root.isConnected&&modal.open
 const urls=new Set()
 function clearGrid(){grid.onscroll=null;for(const url of urls)URL.revokeObjectURL(url);urls.clear();grid.replaceChildren()}
 function request(){
  if(busy)return
  clearTimeout(timer);controller?.abort()
  const task=controller=new AbortController(),q=input.value.trim().slice(0,60)
  clearGrid()
  tabs[0].className=web?'outline':'soft';tabs[1].className=web?'soft':'outline'
  $('.gifSource').innerHTML=web?'<small>Searches go to Wikimedia Commons. Results come from the public collection.</small>':gifCredit('Noto-1.gif')
  status.textContent='Searching…'
  timer=setTimeout(async()=>{
   try{
    const rows=web?await commonsGifs(q,task.signal):searchNoto(q)
    if(!active()||task.signal.aborted)return
    status.textContent=rows.length?rows.length+' GIFs available':web?'No animated matches under 10 MB. Try another word.':'No matches. Try Wikimedia or a different word.'
    grid.scrollTop=0
    let pos=0
    const queue=[]
    let loading=0
    async function pump(){
     if(!queue.length||loading>=2||task.signal.aborted)return
     const {img,row,button}=queue.shift()
     loading++
     try{
      const response=await gifAsset(row.preview,task.signal)
      if(!response.ok)throw Error()
      const blob=await response.blob()
      if(task.signal.aborted||!active())return
      img.src=URL.createObjectURL(blob);urls.add(img.src)
      if(row.preview===row.url)row.file=blob
     }catch{if(!task.signal.aborted)img.onerror()}
     finally{loading--;pump()}
    }
    let pending=false
    function nearEnd(){
     if(pending||pos>=rows.length||task.signal.aborted||!active())return
     pending=true
     requestAnimationFrame(()=>{
      pending=false
      if(!task.signal.aborted&&active()&&grid.clientHeight&&grid.scrollHeight-grid.scrollTop-grid.clientHeight<grid.clientHeight*.65)more()
     })
    }
    grid.onscroll=nearEnd
    function more(){
     const tiles=document.createDocumentFragment()
     const end=Math.min(pos+12,rows.length)
     for(;pos<end;pos++){
      const row=rows[pos],button=document.createElement('button'),img=new Image()
      button.type='button';button.className='gifTile';button.title='Send '+row.label;button.setAttribute('aria-label',button.title)
      img.alt=row.label;img.loading='lazy';img.referrerPolicy='no-referrer'
      img.onload=()=>button.classList.add('loaded')
      img.onerror=()=>{
       button.className='gifTile failed'
       button.setAttribute('aria-label','Retry '+row.label)
      }
      function preview(){
       button.className='gifTile'
       button.setAttribute('aria-label',button.title)
       if(web){queue.push({img,row,button});pump()}else img.src=row.preview
      }
      button.append(img);tiles.append(button);preview()
      button.onclick=async()=>{
       if(busy||filePosting)return
       if(button.classList.contains('failed'))return preview()
       if(!button.classList.contains('loaded'))return
       busy=true;status.textContent='Sending GIF…';input.disabled=true
       try{
        const res=row.file?new Response(row.file):await gifAsset(row.url,AbortSignal.timeout(25000))
        if(!res.ok)throw Error()
        const blob=await res.blob()
        if(blob.size>10000000||!(await blob.slice(0,6).text()).match(/^GIF8[79]a$/))throw Error()
        if(active())send(new File([blob],row.name,{type:'image/gif'}))
       }catch{status.textContent='Could not load this GIF. Try another.'}
       finally{busy=false;input.disabled=false}
      }
     }
     grid.append(tiles)
     if(pos>=rows.length)grid.onscroll=null
     else nearEnd()
     if(rows.length)status.textContent='Showing '+pos+' of '+rows.length+' GIFs'
    }
    more()
   }catch{if(!task.signal.aborted)status.textContent='Wikimedia is unavailable. Try Reactions or search again.'}
  },web?650:80)
 }
 const panel=document.createElement('div'),topics=root.querySelector('.gifTopics'),source=root.querySelector('.gifSource')
 panel.className='giphyPanel';panel.hidden=true;root.append(panel)
 const placeholder=input.placeholder
 let updatePanel
 function switchSource(index){
  if(busy||filePosting||input.disabled)return
  const remote=index===2
  clearTimeout(timer);controller?.abort();clearGrid()
  if(!remote&&giphyId(input.value))input.value=''
  input.placeholder=remote?'Paste a GIPHY link or type a search…':placeholder
  panel.hidden=!remote
  for(const node of [topics,status,grid,source])node.hidden=remote
  tabs.forEach((t,i)=>{if(i<3)t.className=i===index?'soft':'outline'})
  if(remote)updatePanel=giphyPanel(panel,input,sendLink)
  else{web=index===1;panel.replaceChildren();request()}
 }
 input.oninput=()=>{
  if(!panel.hidden)return updatePanel()
  if(giphyId(input.value))return switchSource(2)
  request()
 }
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(panel.hidden)request();else if(!giphyId(input.value))panel.querySelector('a').click()}}
 for(let i=0;i<3;i++)tabs[i].onclick=()=>switchSource(i)
 tabs[3].onclick=()=>{if(!busy&&!filePosting&&!input.disabled)send(null)}
 for(const chip of root.querySelectorAll('.gifTopics button'))chip.onclick=()=>{if(!busy){input.value=chip.textContent;request()}}
 modal.addEventListener('close',()=>{clearTimeout(timer);controller?.abort();clearGrid()},{once:true})
 request()
}
