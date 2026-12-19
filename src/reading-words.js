const libLanguages={en:'English',de:'German',fr:'French',ar:'Arabic'}
const libLangKey=name=>Object.keys(libLanguages).find(k=>libLanguages[k]===name)
const libSource=b=>'https://'+b.lang+'.wikisource.org'
async function libWiki(r){
 const b=r.b
 r.download=new AbortController()
 const res=await fetch(libSource(b)+'/w/api.php?action=parse&origin=*&redirects=1&format=json&prop=text&page='+encodeURIComponent(b.wiki),{credentials:'omit',signal:r.download.signal})
 if(!res.ok)throw Error('Wikisource unavailable. Try reopening this book.')
 const html=(await res.json()).parse?.text?.['*']
 if(!html)throw Error('This edition is unavailable.')
 // Parse in a detached template so external resources and scripts never run.
 const template=document.createElement('template')
 template.innerHTML=html
 const doc=template.content
 doc.querySelectorAll('script,style,table,nav,.reference,.references,.noprint,.mw-editsection,.pagenum,.ws-noexport,.navigation,.headertemplate,.prp-pagebreak').forEach(n=>n.remove())
 doc.querySelectorAll('br').forEach(n=>n.replaceWith('\n'))
 const sections=[]
 let size=0
 for(const el of doc.querySelectorAll('p,h2,h3,h4')){
  let text=el.textContent.replace(/\s+/g,' ').trim()
  if(!text||/^(Pour les autres éditions|<.*ليلة|<.*ودمنة)/.test(text))continue
  while(text){
   const cut=text.length>1800?Math.max(900,text.lastIndexOf(' ',1800)):text.length
   const line=text.slice(0,cut)
   if(!sections.length||size+line.length>5100){sections.push([]);size=0}
   sections.at(-1).push({textContent:line,localName:el.localName})
   size+=line.length;text=text.slice(cut).trim()
  }
 }
 if(!sections.length)throw Error('No readable text in this edition.')
 r.sections=sections;r.total=sections.length
}
async function libPdfWords(r,p,viewport,sheet,stop){
 try{
  const layer=document.createElement('div')
  layer.className='libPdfWords'
  const text=new r.pdf.TextLayer({textContentSource:p.streamTextContent(),container:layer,viewport})
  await text.render()
  if(stop.signal.aborted)return
  sheet.append(layer)
  const resize=new ResizeObserver(()=>layer.style.setProperty('--reading-scale',sheet.clientWidth/viewport.width*viewport.scale))
  resize.observe(sheet)
  stop.signal.addEventListener('abort',()=>resize.disconnect(),{once:true})
 }catch{/* Image-only and malformed text layers still support manual lookup. */}
}
const libClean=s=>s.replace(/\s+/g,' ').trim()
const libSelected=()=>{
 const sel=window.getSelection()
 if(!reader||reader.color||!sel?.rangeCount||sel.isCollapsed||!$('#libScroll')?.contains(sel.getRangeAt(0).commonAncestorContainer))return ''
 const text=libClean(sel.toString()).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu,'')
 return text.length<=100?text:''
}
function libSentence(word){
 const sel=window.getSelection()
 if(!word||!sel?.rangeCount)return ''
 const range=sel.getRangeAt(0),start=range.startContainer
 const parent=(start.parentElement?.closest('.libPdfWords,p')||$('#libScroll'))
 if(!parent?.contains(start))return ''
 const before=range.cloneRange()
 before.selectNodeContents(parent);before.setEnd(start,range.startOffset)
 let text=parent.textContent,index=before.toString().length
 if(parent.classList.contains('libPdfWords')){
  const spans=[...parent.querySelectorAll('span[role=presentation]')]
  const at=spans.findIndex(n=>n.contains(start))
  if(at>=0){index=spans.slice(0,at).reduce((n,s)=>n+s.textContent.length+1,range.startOffset);text=spans.map(s=>s.textContent).join(' ')}
 }
 const pieces=typeof Intl.Segmenter==='function'?new Intl.Segmenter(reader.b.lang||reader.from||'en',{granularity:'sentence'}).segment(text):text.matchAll(/[^.!?؟]+[.!?؟]*/gu)
 for(const x of pieces){
  const line=x.segment||x[0]
  if(index>=x.index&&index<x.index+line.length){
   const offset=Math.max(0,index-x.index-230)
   return libClean(line.slice(offset,offset+560))
  }
 }
 return ''
}
function libQuote(c){
 const ex=find(c.note).examples?.find(x=>x.word===c.q)
 return ex?'<blockquote dir="auto" class="lwQuote">'+esc(ex.sentence)+'<small>'+esc(ex.source)+'</small></blockquote>':''
}
let libSelectTimer
document.addEventListener('selectionchange',()=>{
 clearTimeout(libSelectTimer)
 libSelectTimer=setTimeout(()=>{const word=libSelected();if(word&&(word!==reader.word||reader.context!==libSentence(word)))libWordBox(reader,word)},240)
})
function libWordBox(r,word){
 const el=$('#libLookup')
 if(!el)return
 r.word=word;r.context=libSentence(word)
 const from=r.from||r.b.lang||(/[\u0600-\u06ff]/.test(word)?'ar':'en')
 const to=r.to&&r.to!==from?r.to:from==='en'?'de':'en'
 const langs=Object.values(libLanguages)
 el.innerHTML='<div class="lwBar"><input id="lwWord" aria-label="Selected word" dir="auto" maxlength="100" placeholder="Type a word" value="'+esc(word)+'">'+btn('libHear',icon('volume-2',17),'soft','Hear pronunciation')+btn('libDismiss','×','outline','Close word tools')+'</div><div class="lwBar">'+select('From','lwFrom',langs,libLanguages[from])+select('To','lwTo',langs,libLanguages[to])+btn('libTranslate','Translate','soft')+'</div><div class="lwBar"><input id="lwMeaning" dir="auto" maxlength="180" aria-label="Translation" placeholder="Enter or edit translation">'+btn('libSaveWord','+ Dictionary','primary')+'</div><small role="status" id="lwStatus">Translate shares this word with Wiktionary or MyMemory. You can also type a meaning.</small>'
 if(r.context)el.insertAdjacentHTML('beforeend','<details><summary>Save with sentence</summary><p dir="auto">'+esc(r.context)+'</p></details>')
 el.hidden=false
 const invalidate=()=>{r.lookup=null;$('#lwMeaning').value='';$('#lwStatus').textContent='Translate with Wiktionary or MyMemory, or type a meaning.'}
 $('#lwWord').oninput=invalidate
 for(const key of ['lwFrom','lwTo'])el.querySelector('[name="'+key+'"]').onchange=e=>{
  invalidate()
  const source=el.querySelector('[name=lwFrom]'),target=el.querySelector('[name=lwTo]')
  if(source.value===target.value){
   const other=e.target===source?target:source
   other.value=other.value==='English'?'German':'English'
  }
  r.from=libLangKey(source.value);r.to=libLangKey(target.value)
 }
 $('#lwMeaning').oninput=()=>r.lookup=null
 if(!word)$('#lwWord').focus()
}
function libSpeak(word,lang){
 if(lang==='de')return speakWord(word)
 const ticket=++speechTicket;stopGerman()
 if(readingAvailable(lang))return naturalSpeak(word,ticket,lang,device)
 device()
 function device(){
 const synth=window.speechSynthesis
 const fail=()=>toast('Install a '+libLanguages[lang]+' speech voice on this device and try again.')
 if(!synth||!window.SpeechSynthesisUtterance)return fail()
 const voice=synth.getVoices().find(v=>v.lang.toLowerCase().split(/[-_]/)[0]===lang)
 if(!voice&&synth.getVoices().length)return fail()
 const u=new SpeechSynthesisUtterance(word)
 if(voice)u.voice=voice
 u.lang=voice?.lang||({en:'en-US',fr:'fr-FR',ar:'ar-SA'})[lang];u.rate=.85
 u.onerror=e=>{if(!['interrupted','canceled'].includes(e.error))fail()}
 synth.speak(u)
 }
}
const libVocabulary=()=>all('note').filter(n=>n.libFrom).flatMap(n=>cards(n).map(c=>({...c,lang:n.libFrom,target:n.libTo})))
async function libDefinition(word,lang,follow=true){
 const res=await fetch('https://en.wiktionary.org/api/rest_v1/page/definition/'+encodeURIComponent(word),{credentials:'omit',signal:AbortSignal.timeout(4900)})
 if(!res.ok)return
 const entries=(await res.json())[lang]||[]
 for(const entry of entries){
  for(const item of entry.definitions||[]){
   const html=document.createElement('template')
   html.innerHTML=item.definition
   const root=html.content.querySelector('.form-of-definition-link a')?.getAttribute('title')
   if(root&&follow&&root!==word)return libDefinition(root,lang,false)
   const meaning=libClean(html.content.textContent)
   if(meaning&&meaning.length<160&&!html.content.querySelector('.form-of-definition'))return {meaning,word}
  }
 }
}
async function libLookupAction(a,r){
 if(a==='libDismiss'){r.word='';$('#libLookup').hidden=true;window.getSelection()?.removeAllRanges();return}
 if(a==='libLookup')return libWordBox(r,libSelected())
 const word=libClean($('#lwWord').value),from=libLangKey($('[name=lwFrom]').value),to=libLangKey($('[name=lwTo]').value)
 const meaning=$('#lwMeaning'),status=$('#lwStatus')
 if(!word)return status.textContent='Select or enter a word.'
 if(a==='libHear')return libSpeak(word,from)
 if(from===to)return status.textContent='Choose two different languages.'
 const existing=libVocabulary().find(c=>c.lang===from&&c.target===to&&c.q.toLowerCase()===word.toLowerCase())
 if(existing){meaning.value=existing.a;status.textContent='Already saved in your dictionary.';return}
 if(a==='libTranslate'){
  const token=r.lookup={}
  status.textContent='Translating…'
  try{
   if(to==='en'&&/^[\p{L}\p{M}'’-]+$/u.test(word)){
    const def=await libDefinition(word,from).catch(()=>null)
    if(r.lookup!==token||!status.isConnected)return
    if(def){
     meaning.value=def.meaning
     status.innerHTML='<a target="_blank" rel="noreferrer" href="https://en.wiktionary.org/wiki/'+encodeURIComponent(def.word)+'">'+esc(def.word)+' · Wiktionary contributors</a> · <a target="_blank" rel="noreferrer" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>'
     return
    }
   }
   const res=await fetch('https://api.mymemory.translated.net/get?'+new URLSearchParams({q:word,langpair:from+'|'+to}),{credentials:'omit',signal:AbortSignal.timeout(12000)})
   const result=await res.json()
   if(r.lookup!==token||!status.isConnected)return
   if(!res.ok||Number(result.responseStatus)!==200||result.quotaFinished||!result.responseData?.translatedText)throw Error()
   const decoder=document.createElement('textarea')
   const norm=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'')
   const plausible=s=>norm(s)&&norm(s)!==norm(word)&&s.trim().split(/\s+/).length<=word.split(' ').length*3+1&&!/https?:\/\//i.test(s)
   const matches=(result.matches||[]).filter(m=>norm(m.segment)===norm(word)&&plausible(m.translation))
   const choice=matches.find(m=>m['created-by']==='MT!')||matches[0]
   const value=choice?.translation||result.responseData.translatedText
   if(!plausible(value))throw Error()
   decoder.innerHTML=value.replaceAll('<','&lt;')
   meaning.value=libClean(decoder.value).slice(0,180)
   status.textContent='MyMemory · Check the meaning before saving.'
  }catch{if(r.lookup===token)status.textContent='Translation unavailable. Type the meaning or try again later.'}
  return
 }
 const answer=libClean(meaning.value)
 if(!answer)return status.textContent='Translate first or enter your own meaning.'
 if([word,answer].some(x=>/\{\{c\d+::/i.test(x)))return status.textContent='Use plain text for this word.'
 const decks=all('note').filter(n=>n.libFrom===from&&n.libTo===to)
 const deck=decks.find(n=>JSON.stringify(n).length<56500&&n.body.length<6300&&cards(n).length<35)||{id:uid(),kind:'note',libFrom:from,libTo:to,cat:from==='de'?'German':'Study',name:'Dictionary · '+libLanguages[from]+' → '+libLanguages[to]+' · '+(decks.length+1),body:''}
 const examples=(deck.examples||[]).filter(x=>x.word!==word)
 if(r.context)examples.push({word,sentence:r.context,source:r.b.title+' · '+(r.doc?'Page ':'Section ')+r.num})
 change({...deck,examples,body:(deck.body?deck.body+'\n':'')+word+'\t'+answer})
 status.textContent='Saved · Review in Library → My dictionary or Notes & quiz.'
}
function libDictionary(){
 dialog('My dictionary','<div class="lwBar">'+select('Language','lwLang',['All languages',...Object.values(libLanguages)],'All languages')+'<input type="search" id="lwSearch" placeholder="Search dictionary" aria-label="Search dictionary"></div><div id="lwEntries"></div>')
 const paint=()=>{
  const q=$('#lwSearch').value.toLowerCase(),l=libLangKey($('[name=lwLang]').value)
  const list=libVocabulary().filter(c=>(!l||l===c.lang)&&(c.q+' '+c.a).toLowerCase().includes(q))
  const due=list.filter(c=>c.when<=Date.now())
  $('#lwEntries').innerHTML=list.length?'<div class="lwBar">'+btn('libDue','Review due · '+due.length,'primary')+btn('libAll','Practice all · '+list.length,'soft')+'</div>'+list.map((c,i)=>'<div class="lwBar lwItem"><div><b dir="auto">'+esc(c.q)+'</b><p dir="auto">'+esc(c.a)+'</p>'+libQuote(c)+'<small>'+libLanguages[c.lang]+' → '+libLanguages[c.target]+'</small></div>'+btn('libSay:'+i,icon('volume-2'),'soft','Hear pronunciation')+ib('note:'+c.note,'pencil','Edit deck')+'</div>').join(''):blank('Select a word in a book, then save its translation here.')
  $('#lwEntries').onclick=e=>{
   const [action,index]=(e.target.closest('button')?.dataset.action||'').split(':')
   if(action==='libSay')libSpeak(list[index].q,list[index].lang)
   if(action==='libDue'||action==='libAll')recallStart(list,action==='libDue'?'due':'all')
  }
 }
 $('#lwSearch').oninput=paint;$('[name=lwLang]').onchange=paint;paint()
}
