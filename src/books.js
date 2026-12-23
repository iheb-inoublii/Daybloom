const bookCatalog=/*CATALOG*/
let bookCache=[],bookOwner='',bookBusy=false,bookError='',bookFilter={q:'',genre:'All genres',shelf:'All books'},reader
const bookPosition=b=>find('read_'+b.id)
const bookList=()=>[...bookCache,...bookCatalog]
const bookMarks=b=>all('bookMark').filter(m=>m.book===b.id).sort((a,b)=>a.num-b.num)
const bookFile=id=>'/api/files/books/'+id
async function bookRefresh(){
 const who=account
 bookBusy=true;bookError=''
 try{
  const result=await communityAPI('bookList')
  if(account===who)bookCache=result
 }catch(e){bookError='Could not load PDFs. '+e.message}
 finally{bookBusy=false;if(page==='Library')render()}
}
function bookLibrary(){
 if(account!==bookOwner){bookOwner=account;bookCache=[];bookFilter={q:'',genre:'All genres',shelf:'All books'};queueMicrotask(bookRefresh)}
 const genres=[...new Set(bookList().map(b=>b.genre))].sort()
 return '<section class="card libHead">'+title('Bookshelf',btn('libUpload','+ Add PDF','primary'))+btn('libDictionary',icon('book-open',16)+'My dictionary','soft')+
 '<details class="contextTip"><summary>'+bookCatalog.length+' free books · About the collection</summary><p>From <a target="_blank" rel="noreferrer" href="https://standardebooks.org/">Standard Ebooks</a> and Wikisource · English, German, French and Arabic. German levels are estimates. Check local copyright. External editions load from GitHub or Wikisource.</p></details>'+
 '<label>Search<input id="libSearch" placeholder="Title or author" value="'+esc(bookFilter.q)+'"></label><details class="filterShelf"'+(bookFilter.lang||bookFilter.genre!=='All genres'||bookFilter.shelf!=='All books'||bookFilter.level&&bookFilter.level!=='All levels'?' open':'')+'><summary>'+icon('list-filter',17)+'Book filters</summary><div class="libFilters">'+select('Language','libLanguage',['All languages',...Object.values(libLanguages)],libLanguages[bookFilter.lang]||'All languages')+select('German level','libLevel',['All levels','A1','A2','B1','B2','C1','C2'],bookFilter.level||'All levels')+select('Genre','libGenre',['All genres',...genres],bookFilter.genre)+select('Shelf','libShelf',['All books','Continue reading','Saved marks','My PDFs','Shared with me','Finished'],bookFilter.shelf)+btn('libRefresh',icon('refresh-cw'),'soft','Refresh PDFs')+'</div></details><small>'+esc(bookError||(bookBusy?'Updating PDFs…':'Your place, notes and highlights are private.'))+'</small></section><div id="libGrid">'+bookCards()+'</div>'
}
function bookCards(){
 const {q,genre,shelf}=bookFilter
 const books=bookList().filter(b=>{
  const p=bookPosition(b)
  return (!bookFilter.level||bookFilter.level==='All levels'||b.level===bookFilter.level)&&(!bookFilter.lang||(b.lang||(b.slug?'en':''))===bookFilter.lang)&&(genre==='All genres'||genre===b.genre)&&[b.title,b.author,b.sender].join(' ').toLowerCase().includes(q.trim().toLowerCase())&&
   (shelf==='All books'||shelf==='Continue reading'&&p.id&&!p.done||shelf==='Saved marks'&&bookMarks(b).length||shelf==='My PDFs'&&b.own||shelf==='Shared with me'&&b.sender||shelf==='Finished'&&p.done)
 }).sort((a,b)=>(bookPosition(b).updated||b.created||0)-(bookPosition(a).updated||a.created||0))
 return books.map(b=>{
  const p=bookPosition(b),hue=[...b.title].reduce((s,c)=>s+c.charCodeAt(0),0)%360
  return '<article class="card libCard">'+btn('libRead:'+b.id,'<span class="libCover" style="--h:'+hue+'"><small>'+esc(b.genre)+' · '+(b.lang||b.slug?(b.lang||'en').toUpperCase():'PDF')+(b.level?' · '+b.level:'')+'</small><strong dir="auto">'+esc(b.title)+'</strong><span>'+esc(b.author||'Personal PDF')+'</span></span>','libOpen')+
   (b.sender?'<small>From '+esc(friendLabel(b.sender))+'</small>':'')+
   (p.id?'<progress max="'+Number(p.total)+'" value="'+Number(p.done?p.total:p.num-1)+'"></progress>':'')+
   '<div>'+btn('libRead:'+b.id,p.done?'Finished · Read again':p.id?'Resume '+Number(p.num)+' / '+Number(p.total):b.wiki||b.story?'Read':b.slug?'Read · '+b.parts.length+' sections':'Open PDF','link')+(b.own?btn('libManage:'+b.id,'Share & manage','soft'):'')+'</div></article>'
 }).join('')||'<p>No books here yet. Try another shelf or genre.</p>'
}
document.addEventListener('input',e=>{
 const k=e.target.id==='libSearch'?'q':({libLevel:'level',libLanguage:'lang',libGenre:'genre',libShelf:'shelf'})[e.target.name]
 if(k&&$('#libGrid')){bookFilter[k]=k==='lang'?libLangKey(e.target.value):e.target.value;if(k==='level'&&bookFilter.level!=='All levels'){bookFilter.lang='de';$('[name=libLanguage]').value='German'}if(k==='lang'&&bookFilter.lang!=='de'){bookFilter.level='All levels';$('[name=libLevel]').value='All levels'}$('#libGrid').innerHTML=bookCards()}
})
async function bookUpload(v,f){
 if(!f||f.size>12*1024*1024)throw Error('Choose a PDF up to 12 MB.')
 const packet=await new Blob([JSON.stringify(v)+'\n',f]).arrayBuffer()
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',packet)),x=>x.toString(16).padStart(2,'0')).join('')
 const r=await personalFetch(bookFile(uid()),{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Daybloom':account,'X-File-Hash':hash},body:packet})
 if(!r.ok)throw Error((await r.json()).error||'Upload failed.')
 bookFilter={q:'',genre:'All genres',shelf:'My PDFs'}
 await bookRefresh();toast('PDF saved privately')
}
async function bookManage(b){
 await refreshSocial()
 const friends=activeFriends().filter(f=>!f.group)
 dialog('Share a PDF','<b>'+esc(b.title)+'</b><p>Only invited friends can open this PDF in Library → Shared with me. Removing access cannot erase copies they already saved.</p><label><input id="libRights" type="checkbox"> I have permission to share this PDF.</label><div id="libShares" data-book="'+b.id+'">'+(friends.map(f=>'<div class="row heading">'+esc(friendLabel(f.label))+btn('libGrant:'+f.thread,b.grants.includes(f.thread)?'Remove access':'Share','soft')+'</div>').join('')||blank('Add a friend first.'))+'</div>'+btn('libDelete:'+b.id,'Delete PDF','outline danger'))
}
async function bookAction(a,id){
 const b=bookList().find(x=>x.id===id)
 if(a==='libReviewVoice'){const c=quiz.queue[0];return libSpeak(c.q,find(recallOwner(c)).libFrom)}
 if(a==='libDictionary')return libDictionary()
 if(a==='libRefresh')return bookRefresh()
 if(a==='libUpload'){
  dialog('Add a private PDF','<label>PDF · up to 12 MB<input id="libFile" type="file" accept="application/pdf,.pdf"></label>'+field('Title','title','','text','required maxlength="120"')+field('Author (optional)','author','','text','maxlength="120"')+field('Genre','genre','Other','text','required maxlength="60"')+blank('Choose an unlocked PDF. You can share it with friends after uploading.'),v=>{
   const f=$('#libFile').files[0],button=modal.querySelector('footer button')
   if(!f){toast('Choose a file');return false}
   button.disabled=true;button.textContent='Uploading…'
   bookUpload(v,f).then(()=>{if(button.isConnected)modal.close()}).catch(e=>{button.disabled=false;button.textContent='Upload';toast(e.message)})
   return false
  },'Upload')
  $('#libFile').onchange=e=>{if(e.target.files[0])modal.querySelector('[name=title]').value=e.target.files[0].name.replace(/\.pdf$/i,'').slice(0,120)}
  return
 }
 if(a==='libManage')return bookManage(b)
 if(a==='libGrant'){
  const x=bookCache.find(x=>x.id===$('#libShares').dataset.book),share=!x.grants.includes(id),permission=$('#libRights').checked
  if(share&&!permission)return toast('Confirm you have permission to share.')
  await communityAPI('bookGrant',{id:x.id,thread:id,share,permission})
  modal.close();await bookRefresh();return toast(share?'Shared in your friend’s library':'Access removed')
 }
 if(a==='libDelete')return dialog('Delete this PDF?',blank(esc(b.title)+' and your notes will be deleted. Friends will lose access.'),()=>{
  communityAPI('bookDelete',{id}).then(()=>{change(remove('read_'+id),...bookMarks(b).map(m=>remove(m.id)));bookFilter.genre='All genres';return bookRefresh()}).catch(e=>toast(e.message))
 },'Delete')
 if(a==='libRead')return bookOpen(b)
 const r=reader
 if(!r)return
 if(['libLookup','libDismiss','libTranslate','libHear','libSaveWord'].includes(a))return libLookupAction(a,r)
 if(a==='libJump'){
  const mark=find(id)
  if($('#libText').value.trim())return toast('Save or clear the note first.')
  await bookPage(r,mark.num)
  if(reader!==r||!r.loaded)return
  const box=$('#libScroll')
  if(mark.area)box.scrollTop=box.scrollHeight*mark.area[1]/100-30
  if(mark.line)box.querySelector('[data-line="'+Number(mark.line)+'"]')?.scrollIntoView({block:'center'})
  if(mark.note)toast(mark.note.slice(0,100))
  return
 }
 if(a==='libGo')return bookPage(r,Number(id||$('#libNum').value))
 if(a==='libColor'){r.color=r.color===id?'':id;bookTools(r);return}
 if(a==='libErase'){change(remove(id));bookDecorate(r)}
 if(a==='libNote'){
  const note=$('#libText').value.trim()
  if(!note)return toast('Write a note first.')
  bookMark(r,{note});$('#libText').value=''
 }
 if(a==='libPin'){
  const pin=bookMarks(r.b).find(m=>m.num===r.num&&m.pin)
  if(pin){change(remove(pin.id));bookDecorate(r)}else bookMark(r,{pin:true})
 }
 if(a==='libDone'){r.done=!r.done;bookSave(r);bookTools(r)}
}
function bookSave(r){
 if(!r.loaded||r.owner!==account)return
 clearTimeout(r.timer);r.timer=null
 change({kind:'reading',id:'read_'+r.b.id,num:r.num,total:r.total,ratio:r.ratio,done:r.done,updated:Date.now()})
}
function bookClose(){
 if(!reader)return
 const r=reader;reader=null;r.download?.abort();r.stop?.abort();r.job?.cancel();r.task?.destroy().catch(()=>{})
 if(r.timer)bookSave(r)
}
async function bookOpen(b){
 bookClose()
 const p=bookPosition(b),r=reader={b,owner:account,done:false,total:b.parts?.length,color:'',ratio:p.done?0:p.ratio||0}
 dialog(esc(b.title),'<div id="libReader"><div id="libTools"></div><div id="libLookup" hidden></div><div id="libScroll" tabindex="0">Loading book…</div><details id="libNotes"><summary>Bookmarks & notes</summary><textarea maxlength="3000" rows="2" placeholder="A private note for this page" id="libText"></textarea>'+btn('libNote','Save note','soft')+'<div id="libSaved"></div></details>'+(b.wiki?'<small><a target="_blank" rel="noreferrer" href="'+libSource(b)+'/wiki/'+encodeURIComponent(b.wiki)+'">'+esc(b.wiki)+' · Wikisource contributors</a> · Reformatted text · <a target="_blank" rel="noreferrer" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></small>':'')+'</div>')
 modal.addEventListener('close',()=>{if(reader===r&&!modal.open)bookClose()},{once:true})
 try{
  if(b.story){r.sections=[b.story.map(textContent=>({textContent,localName:'p'}))];r.total=1}
  else if(b.wiki)await libWiki(r)
  else if(!b.slug){
   const pdf=await import('/pdf.min.mjs?v=2')
   pdf.GlobalWorkerOptions.workerSrc='/pdf.worker.min.mjs?v=2'
   const res=await personalFetch(bookFile(b.id),{headers:{'X-Daybloom':account}})
   if(!res.ok)throw Error('PDF unavailable. Refresh your library.')
   const data=await res.arrayBuffer()
   if(r!==reader)return
   r.pdf=pdf;r.task=pdf.getDocument({data,isEvalSupported:false})
   r.doc=await r.task.promise;r.total=r.doc.numPages
  }
  if(reader===r)await bookPage(r,p.done?1:Math.min(p.num||1,r.total),true)
 }catch(e){if(reader===r)$('#libScroll').textContent=e.message}
}
function bookTools(r){
 const pin=bookMarks(r.b).some(m=>m.num===r.num&&m.pin)
 $('#libTools').innerHTML='<div>'+btn('libGo:'+Math.max(1,r.num-1),'‹','soft','Previous')+'<input type="number" id="libNum" aria-label="Page or section" min="1" max="'+r.total+'" value="'+r.num+'"> / '+r.total+' '+btn('libGo','Go','link')+btn('libGo:'+Math.min(r.total,r.num+1),'›','soft','Next')+btn('libPin',pin?'★ Saved':'☆ Save','link')+(r.num===r.total?btn('libDone',r.done?'Finished ✓':'Finish','soft'):'')+'</div><div>'+['Gold','Mint','Pink'].map(c=>btn('libColor:'+c,'<i class="lib'+c+'"></i>',r.color===c?'primary':'outline',c+' marker')).join('')+btn('libLookup','Word','soft','Look up a word')+'<small>'+(r.color?(r.doc?'Drag over text':'Tap a paragraph')+' · Tap color to stop':'Select a word or pick a marker')+'</small></div>'
 $('#libScroll').classList.toggle('libDraw',!!r.color)
}
async function bookPage(r,num,initial=false){
 if(reader!==r||!Number.isInteger(num)||num<1||num>r.total)return toast('Choose a valid page.')
 const box=$('#libScroll')
 if(!initial&&$('#libText').value.trim())return toast('Save or clear the note before changing pages.')
 r.stop?.abort();r.job?.cancel()
 const stop=r.stop=new AbortController()
 $('#libLookup').hidden=true;r.word='';r.lookup=null
 box.onscroll=null;box.textContent='Loading…';r.loaded=false;r.num=num;r.timer=clearTimeout(r.timer)
 if(!initial)r.ratio=0
 $('#libNotes').open=false;$('#libSaved').innerHTML=''
 bookTools(r)
 try{
  const sheet=document.createElement('div')
  sheet.className='libSheet'
  if(r.doc){
   const p=await r.doc.getPage(num)
   if(stop.signal.aborted)return
   const scale=Math.min(2.5,1800/Math.max(p.view[2],p.view[3],1)),viewport=p.getViewport({scale})
   const canvas=document.createElement('canvas')
   canvas.width=viewport.width;canvas.height=viewport.height;sheet.append(canvas)
   r.job=p.render({canvasContext:canvas.getContext('2d'),viewport})
   await r.job.promise
   bookDraw(sheet,r)
   if(!stop.signal.aborted)libPdfWords(r,p,viewport,sheet,stop)
  }else{
   let lines=r.sections?.[num-1]
   if(!lines){
   const url='https://raw.githubusercontent.com/standardebooks/'+r.b.slug+'/master/src/epub/text/'+r.b.parts[num-1]+'.xhtml'
   const res=await fetch(url,{signal:stop.signal,credentials:'omit'})
   if(!res.ok)throw Error('Section unavailable. Check your connection and press Go to retry.')
   const xml=new DOMParser().parseFromString(await res.text(),'application/xhtml+xml')
   lines=[...xml.querySelectorAll('body h1,body h2,body h3,body h4,body h5,body h6,body p,body li:not(:has(p)),body figcaption')]
   }
   sheet.lang=r.b.lang||'en';sheet.dir=r.b.lang==='ar'?'rtl':'ltr'
   if(!lines.length)throw Error('No readable text in this section. Try the next section.')
   sheet.innerHTML=lines.map((l,i)=>'<p data-line="'+i+'" class="'+(l.localName.startsWith('h')?'libHeading':'')+'">'+esc(l.textContent.trim())+'</p>').join('')
   sheet.onclick=e=>{if(r.color&&e.target.dataset.line)bookMark(r,{line:e.target.dataset.line,color:r.color,quote:e.target.textContent.slice(0,80)})}
  }
  if(stop.signal.aborted)return
  box.replaceChildren(sheet);r.loaded=true;bookDecorate(r)
  box.scrollTop=r.ratio*(box.scrollHeight-box.clientHeight)
  bookSave(r)
  box.onscroll=()=>{r.ratio=box.scrollTop/Math.max(1,box.scrollHeight-box.clientHeight);clearTimeout(r.timer);r.timer=setTimeout(()=>{if(reader===r)bookSave(r)},900)}
 }catch(e){if(!stop.signal.aborted)box.textContent=e.message}
}
function bookDraw(sheet,r){
 sheet.onpointerdown=e=>{
  if(!r.color||!e.isPrimary)return
  const rect=sheet.getBoundingClientRect(),el=document.createElement('i')
  const x=v=>Math.max(0,Math.min(100,100*(v.clientX-rect.left)/rect.width)),y=v=>Math.max(0,Math.min(100,100*(v.clientY-rect.top)/rect.height))
  sheet.setPointerCapture(e.pointerId);sheet.append(el);el.className='libRect lib'+r.color
  let area
  sheet.onpointermove=v=>{
   area=[Math.min(x(v),x(e)),Math.min(y(v),y(e)),Math.abs(x(v)-x(e)),Math.abs(y(v)-y(e))]
   el.style.cssText=bookRect(area)
  }
  sheet.onpointerup=sheet.onpointercancel=v=>{
   el.remove();sheet.onpointermove=sheet.onpointerup=sheet.onpointercancel=null
   if(v.type==='pointerup'&&area&&area[2]>0.3&&area[3]>0.2)bookMark(r,{area,color:r.color})
  }
 }
}
const bookRect=a=>['left','top','width','height'].map((k,i)=>k+':'+Number(a[i])+'%').join(';')
function bookMark(r,info){
 if(!r.loaded)return
 const old=info.line&&bookMarks(r.b).find(m=>m.num===r.num&&m.line===info.line)
 change({kind:'bookMark',id:old?.id||uid(),book:r.b.id,num:r.num,...info});bookDecorate(r)
}
function bookDecorate(r){
 bookTools(r)
 const marks=bookMarks(r.b),sheet=$('.libSheet')
 $('#libNotes summary').textContent='Bookmarks, highlights & notes · '+marks.length
 $('#libSaved').innerHTML=marks.map(m=>'<div>'+btn('libJump:'+m.id,(r.doc?'Page ':'Section ')+Number(m.num),'link')+'<span>'+esc(m.note||m.quote||(m.pin?'Bookmark':m.color+' highlight'))+'</span>'+btn('libErase:'+m.id,'×','outline','Remove mark')+'</div>').join('')
 if(!sheet)return
 sheet.querySelectorAll('.libRect').forEach(n=>n.remove())
 sheet.querySelectorAll('[data-line]').forEach(n=>n.classList.remove('libGold','libMint','libPink'))
 for(const m of marks.filter(m=>m.num===r.num)){
  if(!['Gold','Mint','Pink'].includes(m.color))continue
  if(m.area)sheet.insertAdjacentHTML('beforeend','<i class="libRect lib'+m.color+'" style="'+bookRect(m.area)+'"></i>')
  else sheet.querySelector('[data-line="'+Number(m.line)+'"]')?.classList.add('lib'+m.color)
 }
}
