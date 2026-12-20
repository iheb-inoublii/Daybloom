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
function gifCredit(name){
 if(/^Noto-[0-9a-f_]+\.gif$/.test(name))return '<small>Animated Noto Emoji by <a target="_blank" rel="noopener noreferrer" href="https://googlefonts.github.io/noto-emoji-files/">Google</a> · <a target="_blank" rel="noopener noreferrer" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></small>'
 const id=/^Commons-([0-9]+)\.gif$/.exec(name)?.[1]
 return id?'<small><a target="_blank" rel="noopener noreferrer" href="https://commons.wikimedia.org/?curid='+id+'">Wikimedia Commons · Source, creator and license</a></small>':''
}
async function gifAsset(url,signal){
 if(url.startsWith('https://fonts.gstatic.com/'))return fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal})
 throw Error("Unsupported GIF source")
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
function giphyPanel(host,query,sendLink,saved){
 let key=saved.value,pending=null,term='',offset=0,more=false,sending=false,preview=''
 host.innerHTML='<div class="gpSearchRow"><small role="status"></small><img width="140" src="data:image/png;base64,/*GIPHY_MARK*/" alt="Powered by GIPHY"></div>'+
 '<details class="gpSetup"><summary>Set up GIPHY search</summary><div class="gpOwner" hidden><small>The shared web key is visible to signed-in browsers. Everyone shares its hourly limit. Replacing the key stops sharing until you enable it again.</small><button class="soft gpToggle" type="button"></button></div><small class="gpShared" hidden>Daybloom provides GIPHY search. A personal key is optional.</small><small>Sign in at the <a target="_blank" rel="noopener noreferrer" href="https://developers.giphy.com/dashboard/">GIPHY Developer Dashboard</a>. Create an API key for Daybloom web chat. Paste only the API key here. Save once to your Daybloom account for use on your signed-in devices. Search requests go directly to GIPHY. Use a trusted device.</small>'+
 '<input type="password" aria-label="GIPHY API key" placeholder="GIPHY API key" maxlength="128" autocomplete="off" spellcheck="false"><div class="giphyActions"><button type="button" class="soft gpSave">Verify and save</button><button type="button" class="soft gpSync">Sync saved key</button><button type="button" class="link gpClear">Remove key</button></div></details>'+
 '<div class="gifResults" hidden></div><div class="giphyPreview"></div><div class="giphyActions"><button type="button" class="soft gpSample">Football meme</button><button type="button" class="primary gpSend" hidden>Send GIF</button></div>'
 const get=s=>host.querySelector(s),box=get('.giphyPreview'),grid=get('.gifResults'),status=get('[role=status]'),setup=get('details'),entry=get('input'),sample=get('.gpSample'),submit=get('.gpSend'),go=query.closest('.gifSearchLine').querySelector('button'),save=get('.gpSave'),sync=get('.gpSync')
 const active=()=>host.isConnected&&modal.open&&!host.hidden&&host.contains(grid)
 function controls(){
  setup.open=!key&&!saved.failed
  sample.hidden=!!key
  setup.style.order=key?'5':'0'
  sync.hidden=!saved.local
  entry.value=''
  setup.hidden=saved.failed&&!key
  get('summary').textContent=saved.shared?'Using Daybloom GIPHY · Options':key?'Manage GIPHY key':'Set up GIPHY search'
  get('.gpOwner').hidden=!saved.manager||!key||saved.local
  get('.gpShared').hidden=!saved.shared
  get('.gpToggle').textContent=saved.sharing?'Stop sharing with everyone':'Share with everyone'
  get('.gpClear').hidden=!key||saved.shared
  go.textContent=!key?'Set up search':query.value.trim()?'Search':'Trending'
 }
 function cancel(){
  pending?.abort();pending=null;save.disabled=false;more=false
  grid.replaceChildren();grid.hidden=true;grid.scrollTop=0
 }
 function update(){
  cancel()
  const raw=query.value.trim(),id=giphyId(raw)
  preview='';submit.hidden=true;box.replaceChildren();go.hidden=!!id
  sample.parentElement.hidden=!!key&&!id
  go.textContent=!key?'Set up search':raw?'Search':'Trending'
  if(saved.failed&&!key)go.textContent='Retry'
  status.textContent=key?(saved.local?'Using your device key. Open Manage GIPHY key to sync it.':'Search by keyword or paste a GIPHY link.'):saved.failed?'Could not load your saved key. Retry when connected.':'You can also paste a GIPHY link without a key.'
  if(!id){
   if(/^https?:/i.test(raw))status.textContent='Use a full GIPHY GIF page or media link.'
   return
  }
  status.textContent='Loading preview…'
  const img=new Image()
  img.referrerPolicy='no-referrer';img.alt='GIPHY preview'
  img.onload=()=>{if(box.contains(img)){preview=id;submit.hidden=false;status.textContent='Ready to send'}}
  img.onerror=()=>{if(box.contains(img)){box.replaceChildren();status.textContent='Could not load this GIF. Check the link or try another.'}}
  box.append(img);img.src=giphyMedia(id)
 }
 async function share(id){
  if(!id||sending||!active())return
  sending=true;query.disabled=true;status.textContent='Sending…'
  try{await sendLink(giphyPage(id));if(active())modal.close()}
  catch{status.textContent='Could not send. Reopen this chat and try again.'}
  finally{sending=false;query.disabled=false}
 }
 async function load(append=false,verify=false){
  if(sending||pending||!active())return
  if(!key&&saved.failed){
   await saved.read()
   if(!active())return
   key=saved.value;controls();update()
   if(!key)return
  }
  const candidate=verify?entry.value.trim():key
  if(!candidate){setup.open=true;entry.focus();return}
  if(!/^[a-zA-Z0-9_-]{8,128}$/.test(candidate)){status.textContent='Check your API key and try again.';return}
  if(!append){
   const raw=query.value.trim()
   if(!verify&&/^https?:/i.test(raw))return update()
   term=verify?'':raw
   if(term.length>50){status.textContent='Use 50 characters or fewer.';return}
   cancel();offset=0
  }
  const task=pending=new AbortController(),timeout=setTimeout(()=>task.abort(),15000)
  save.disabled=true
  status.textContent=verify?'Checking key…':term?'Searching…':'Loading trending GIFs…'
  try{
   const url=new URL('https://api.giphy.com/v1/gifs/'+(term?'search':'trending'))
   url.search=new URLSearchParams({api_key:candidate,limit:'24',offset:String(offset),rating:'pg-13',...(term?{q:term}:{})})
   const response=await fetch(url,{signal:task.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',redirect:'error'})
   if(!response.ok)throw Error(String(response.status))
   const result=await response.json()
   if(!active()||pending!==task)return
   if(!Array.isArray(result.data))throw Error('response')
   if(verify){
    try{await saved.store(candidate)}catch{status.textContent='Key verified but could not save. Check your connection and retry.';return}
    if(!active())return
    key=candidate;controls();update()
    if(query.value.trim()){update();status.textContent='Key saved. Your search is ready.';return}
   }
   for(const row of result.data){
    if(!/^[a-zA-Z0-9]{5,64}$/.test(row.id))continue
    const src=row.images?.fixed_width_small?.url||row.images?.fixed_width?.url
    if(!/^https:\/\/media[0-9]*\.giphy\.com\//i.test(src||''))continue
    const tile=document.createElement('button'),img=new Image()
    tile.type='button';tile.className='gifTile';img.loading='lazy';img.referrerPolicy='no-referrer'
    img.alt=row.title||'GIF';tile.title='Send '+img.alt
    img.onload=()=>tile.classList.add('loaded')
    img.onerror=()=>{tile.disabled=true;tile.classList.add('failed')}
    tile.onclick=()=>{if(tile.classList.contains('loaded'))share(row.id)}
    img.src=src;tile.append(img);grid.append(tile)
   }
   offset+=result.data.length
   more=result.data.length>0&&offset<Math.min(500,result.pagination?.total_count||0)
   grid.hidden=!grid.childElementCount
   status.textContent=(verify?'Key saved. ':'')+(grid.hidden?'No GIFs found. Try a different search.':(term?'Results':'Trending')+' · Tap to send')
  }catch(e){
   if(!active()||task!==pending)return
   more=false
   if(['401','403'].includes(e.message)){
    if(saved.shared&&!verify){status.textContent='Shared GIF search is unavailable. Try Reactions or paste a GIPHY link.';return}
    setup.style.order='0';setup.open=true
   }
   status.textContent=e.message==='429'?'GIPHY limit reached. Try later or paste a link.':['401','403'].includes(e.message)?'GIPHY rejected the key. Check your API dashboard.':'GIPHY is unavailable. Try again or paste a link.'
  }finally{clearTimeout(timeout);if(pending===task){pending=null;save.disabled=false}}
 }
 grid.onscroll=()=>{if(more&&grid.scrollTop>0&&grid.scrollHeight-grid.scrollTop-grid.clientHeight<130)load(true)}
 go.onclick=()=>load()
 save.onclick=()=>load(false,true)
 entry.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();save.click()}}
 sync.onclick=async()=>{
  if(pending||sending)return
  try{await saved.store(key);controls();update();status.textContent='Key synced to your account.'}
  catch{status.textContent='Could not sync. Your device key is still saved.'}
 }
 get('.gpToggle').onclick=async()=>{
  if(pending||sending||!saved.manager)return
  const toggle=get('.gpToggle')
  toggle.disabled=true
  try{
   const result=await communityAPI('giphyKey',{action:'share',enabled:!saved.sharing})
   saved.sharing=!!result.sharing
   controls()
   status.textContent=saved.sharing?'Sharing enabled for signed-in users.':'Sharing stopped. Rotate the key at GIPHY to revoke previous access.'
  }catch{status.textContent='Could not change sharing. Try again.'}
  finally{toggle.disabled=false}
 }
 get('.gpClear').onclick=async()=>{
  if(sending)return
  cancel()
  try{await saved.store('')}catch{status.textContent='Could not remove key. Check your connection.';return}
  key=saved.value;controls();update();if(key&&!query.value.trim())load()
 }
 sample.onclick=()=>{query.value='https://giphy.com/gifs/football-meme-tasruf-eguKu30iC3sohkV5Sl';update()}
 submit.onclick=()=>share(preview)
 controls();update()
 if(key&&!/^https?:/i.test(query.value.trim()))load()
 return {update(){
  update()
  if(key&&!query.value.trim())load()
 },cancel,search:()=>load()}
}

function gifAccount(){
 const owner=account,storageKey='daybloom.giphy.web.'+owner
 return {value:'',local:false,failed:false,manager:false,sharing:false,shared:false,
  apply(result,local=''){
   const {value}=result
   if(typeof value!=='string')throw Error()
   this.manager=!!result.manager;this.sharing=!!result.sharing
   this.local=!!local&&(!value||!!result.shared)
   this.shared=!!result.shared&&!this.local
   this.value=this.local?local:value
   this.failed=false
  },
  async read(){
   let local=''
   try{local=localStorage.getItem(storageKey)||''}catch{}
   try{
    const result=await communityAPI('giphyKey',{action:'read'})
    this.apply(result,local)
    if(!this.local&&result.value&&result.value===local)try{localStorage.removeItem(storageKey)}catch{}
   }catch{this.value=local;this.local=!!local;this.failed=true}
  },
  async store(value){
   if(account!==owner||signedOut)throw Error()
   this.apply(await communityAPI('giphyKey',{action:value?'save':'remove',value}))
   try{localStorage.removeItem(storageKey)}catch{}
  }
 }
}
function browseGifs(recipient,send,sendLink){
 dialog('GIFs <small class="gifTo">for '+esc(recipient)+'</small>','<div class="gifBrowser"><div class="gifHeader"><div class="gifTabs" role="group" aria-label="GIF source"><button type="button" class="soft" aria-pressed="true">Reactions</button><button type="button" class="outline" aria-pressed="false">GIPHY</button><button type="button" class="link">Upload GIF</button></div><div class="gifSearchLine"><input type="search" enterkeyhint="search" aria-label="Search GIFs" placeholder="Search reactions…" maxlength="2048"><button type="button" class="primary gpGo">Search</button></div></div><div class="gifTopics">'+['Funny','Love','Yes','Wow','Sad','Cat','Dance','Study','Party','Sleep'].map(t=>'<button type="button" class="outline">'+t+'</button>').join('')+'</div><small role="status"></small><div class="gifResults"></div><div class="gifSource"></div></div>')
 const root=$('.gifBrowser'),input=root.querySelector('input'),grid=$('.gifResults'),status=root.querySelector('[role=status]'),tabs=root.querySelectorAll('.gifTabs button')
 let timer,controller,busy=false
 const active=()=>root.isConnected&&modal.open
 const urls=new Set()
 function clearGrid(){grid.onscroll=null;for(const url of urls)URL.revokeObjectURL(url);urls.clear();grid.replaceChildren()}
 function request(){
  if(busy)return
  clearTimeout(timer);controller?.abort()
  const task=controller=new AbortController(),q=input.value.trim().slice(0,60)
  clearGrid()
  $('.gifSource').innerHTML=gifCredit('Noto-1.gif')
  status.textContent='Searching…'
  timer=setTimeout(async()=>{
   try{
    const rows=searchNoto(q)
    if(!active()||task.signal.aborted)return
    status.textContent=rows.length?rows.length+' GIFs available':'No matches. Try GIPHY or a different word.'
    grid.scrollTop=0
    let pos=0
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
       img.src=row.preview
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
   }catch{if(!task.signal.aborted)status.textContent='Could not load reactions.'}
  },80)
 }
 const panel=document.createElement('div'),topics=root.querySelector('.gifTopics'),source=root.querySelector('.gifSource')
 panel.className='giphyPanel';panel.hidden=true;root.append(panel)
 const placeholder=input.placeholder
 const saved=gifAccount(),go=root.querySelector('.gpGo')
 let updatePanel,userChoice=false,loaded=false
 function switchSource(index){
  if(busy||filePosting||input.disabled)return
  modal.scrollTop=0
  const remote=index===1
  updatePanel?.cancel();clearTimeout(timer);controller?.abort();clearGrid()
  if(!remote&&giphyId(input.value))input.value=''
  go.hidden=false;go.disabled=false;go.textContent='Search';go.onclick=request
  input.placeholder=remote?'Search GIPHY…':placeholder
  panel.hidden=!remote
  for(const node of [topics,status,grid,source])node.hidden=remote
  tabs.forEach((t,i)=>{if(i<2){
   t.className=i===index?'soft':'outline'
   t.setAttribute('aria-pressed',String(i===index))
  }})
  if(remote){
   if(loaded)updatePanel=giphyPanel(panel,input,sendLink,saved)
   else{panel.textContent='Loading GIF search…';go.disabled=true}
  }
  else{panel.replaceChildren();request()}
 }
 input.oninput=()=>{
  userChoice=true
  if(!panel.hidden)return updatePanel?.update()
  if(giphyId(input.value))return switchSource(1)
  request()
 }
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(panel.hidden)request();else if(!giphyId(input.value))updatePanel?.search()}}
 for(let i=0;i<2;i++)tabs[i].onclick=()=>{
  if(input.disabled||busy||filePosting)return
  userChoice=true
  if(i===1&&!panel.hidden&&panel.querySelector('.gifResults:not([hidden])')&&!input.value)return
  input.value=''
  switchSource(i)
 }
 tabs[2].onclick=()=>{if(!busy&&!filePosting&&!input.disabled)send(null)}
 for(const chip of root.querySelectorAll('.gifTopics button'))chip.onclick=()=>{if(!busy){userChoice=true;input.value=chip.textContent;request()}}
 modal.addEventListener('close',()=>{panel.replaceChildren();updatePanel?.cancel();clearTimeout(timer);controller?.abort();clearGrid()},{once:true})
 go.onclick=request
 request()
 saved.read().then(()=>{
  loaded=true
  if(!active())return
  if(!panel.hidden||(!userChoice&&saved.value))switchSource(1)
 })
}
