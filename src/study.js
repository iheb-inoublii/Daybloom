function imageDeck(owner,base,pictures){
 const pics=Array.isArray(pictures)?pictures:all('quizPicture').filter(p=>p.owner===owner.id)
 if(!pics.length)return base
 const merged=base.filter(c=>!pics.some(p=>p.q===c.q))
 for(const p of pics){
 const key='pic_'+p.version,rec=owner.kind==='note'?owner.memory?.[key]:data[key]
 const common={q:p.q,a:p.caption,pic:p.photo,level:rec?.level||0}
 merged.push(owner.kind==='note'?{...common,note:owner.id,key,due:rec?.due||0}:{...common,chapter:owner.id,id:key,miss:!!rec?.miss,due:!rec?.due||rec.due<=day()})
 }
 return merged
}
function quizImg(pic,alt='Answer image'){
 return /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(pic)?'<img class="quizPicture" src="'+esc(pic)+'" alt="'+esc(alt)+'">':''
}
const picAnswer=x=>(x.pic?quizImg(x.pic,x.a||'Answer image'):'')+esc(x.a)
function picMenu(owner){
 const pics=all('quizPicture').filter(p=>p.owner===owner.id)
 dialog('Image answers','<p>'+esc(owner.name)+' · Add two different pictures to unlock image choices. A single picture works as a reveal card.</p>'+btn('studyPicNew:'+owner.id,'+ Image answer','primary')+pics.map(p=>'<div class="picRow">'+quizImg(p.photo,p.caption)+'<b>'+esc(p.q)+'</b>'+ib('studyPicEdit:'+p.id,'pencil','Edit image answer')+ib('studyPicRemove:'+p.id,'trash-2','Remove image answer','danger')+'</div>').join(''))
}
function picForm(owner,p){
 const deck=owner.kind==='note'?cards(owner):studyCards(owner)
 let photo=p?.photo||''
 dialog(p?'Edit image answer':'Add image answer',field('Question','prompt',p?.q||'','text','required maxlength="500" list="picPrompts" placeholder="Choose or type a question"')+
 '<datalist id="picPrompts">'+deck.filter(x=>!x.pic).map(x=>'<option value="'+esc(x.q)+'"></option>').join('')+'</datalist><small>Use an existing question to show a picture in place of its text answer. Removing the picture restores the original.</small>'+
 '<label>Answer image · JPG, PNG or WebP up to 16 MB<input id="picUpload" type="file" accept="image/jpeg,image/png,image/webp"></label><div id="picPreview" role="status">'+quizImg(photo)+'</div>'+field('Caption (optional, shown after answering)','caption',p?.caption||'','text','maxlength="200"')+btn('studyPics:'+owner.id,'Back to images','link'),v=>{
 if(!photo){toast('Choose an image first.');return false}
 if(all('quizPicture').some(x=>x.owner===owner.id&&x.q===v.prompt&&x.id!==p?.id)){toast('Edit the existing image for this question.');return false}
 const reset=p&&(p.q!==v.prompt||p.photo!==photo)
 const row={id:p?.id||uid(),version:reset?uid():p?.version||uid(),kind:'quizPicture',owner:owner.id,q:v.prompt,caption:v.caption,photo}
 change(row,...(reset?picForget(p):[]))
 picMenu(owner);return false
 },'Save image answer')
 const input=$('#picUpload'),preview=$('#picPreview'),save=modal.querySelector('[type=submit]')
 input.onchange=async()=>{
 if(!input.files.length)return
 save.disabled=input.disabled=true
 preview.textContent='Preparing image…'
 try{photo=await resizePhoto(input.files[0],true);preview.innerHTML=quizImg(photo)}
 catch(e){photo='';preview.textContent=e.message}
 finally{save.disabled=input.disabled=false}
 }
}
function picForget(p){
 const key='pic_'+p.version,n=data[p.owner]
 if(n?.kind==='note'){const rid=recallId({note:p.owner,q:p.q,a:p.caption,pic:p.photo,key});if(data[rid])return [remove(rid)]}
 if(n?.memory?.[key]){const memory={...n.memory};delete memory[key];return [{...n,memory}]}
 return data[key]?[remove(key)]:[]
}
function picOptions(c,pool,action){
 const choices=studyShuffle([...new Set(pool.map(x=>x.pic).filter(pic=>pic&&pic!==c.pic))]).slice(0,3)
 if(!choices.length)return ''
 const options=studyShuffle([c.pic,...choices])
 if(action==='studyChoose')studyRun.images=options
 else quiz.images=options
 return '<div class="picChoices">'+options.map((pic,i)=>btn(action+':'+i,quizImg(pic,'Option '+(i+1))+'<span>'+String.fromCharCode(65+i)+'</span>','outline')).join('')+'</div>'
}
let studySubject='',studyChapter='',studyRun
const studyChapters=id=>all('chapter').filter(c=>c.subject===id)
const studyHash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.codePointAt(0),16777619);return (h>>>0).toString(36)}
// Explicit bilingual pairs occupy a whole line, even with punctuation or verbs.
function studyPair(line){
 const split=line.indexOf('=')
 if(split<1)return null
 const q=line.slice(0,split).trim(),a=line.slice(split+1).trim()
 return q&&a?[line,q,a]:null
}
function studyCards(c){
 const cards=[],seen=new Set()
 for(let line of c.source.split(/\n+/).flatMap(s=>studyPair(s)?[s]:s.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ])/))){
  line=line.trim().replace(/^[•*-]\s*/,'')
  const pair=studyPair(line)
  if(!line||(!pair&&line.length>480))continue
  let m=pair||line.match(/^(.{1,110}?)(?:\s*(?:=|:|→)\s*|\s+(?:–|—|-|is|are|ist|sind)\s+)(.{1,350})$/i)
  let q,a
  if(m){q=m[1].trim();a=m[2].trim()}
  else{
   let words=line.match(/\p{L}[\p{L}-]{3,}/gu)||[]
   if(words.length<3||line.length<22)continue
   a=words.sort((x,y)=>y.length-x.length)[0]
   q=line.replaceAll(a,'_____')
  }
  if(!q||!a||seen.has(q))continue
  seen.add(q)
  const id='sm_'+c.id+'_'+studyHash(JSON.stringify([q,a])),mem=data[id]||{}
  cards.push({q,a,id,chapter:c.id,level:mem.level||0,miss:!!mem.miss,due:!mem.due||mem.due<=day()})
  if(cards.length===120)break
 }
 return imageDeck(c,cards).map(recallCard)
}
const studyStats=cards=>{
 let n=cards.filter(x=>x.level>=2).length
 return {pct:cards.length?Math.round(n*100/cards.length):0,n,due:cards.filter(x=>x.due).length,miss:cards.filter(x=>x.miss).length}
}
function studySummary(c){
 const lines=[...new Set(c.source.split(/\n+|(?<=[.!?])\s+/).map(x=>x.trim()).filter(x=>x.length>=15&&x.length<=320))]
 const tokens=s=>s.toLowerCase().match(/\p{L}{5,}/gu)||[],freq=new Map()
 for(const word of tokens(c.source))freq.set(word,(freq.get(word)||0)+1)
 const top=lines.map((text,i)=>{
 const words=[...new Set(tokens(text))]
 const score=words.reduce((n,w)=>n+Math.log(freq.get(w)||1),0)/Math.sqrt(words.length||1)+(/ = |: | is | ist /.test(text)?2:0)
 return {text,i,score}
 }).sort((a,b)=>b.score-a.score).slice(0,5).sort((a,b)=>a.i-b.i)
 return top.length?'<details class="card scLine scSummary"><summary>Chapter highlights</summary><ul>'+top.map(x=>'<li>'+esc(x.text)+'</li>').join('')+'</ul></details>':''
}
function studyCenter(){
 if(!data[studySubject])studySubject=studyChapter=''
 if(!data[studyChapter])studyChapter=''
 const subjects=all('subject'),s=data[studySubject],c=data[studyChapter]
 const chapters=s?studyChapters(s.id):all('chapter'),cards=c?studyCards(c):chapters.flatMap(studyCards),r=studyStats(cards)
 const head=c||s,add=s?btn('studyAdd','+ Chapter','primary'):btn('studySubject','+ Subject','primary')
 const hero='<section class="card scHero">'+(head?btn('studyBack',c?'‹ '+esc(s.name):'‹ All subjects','link'):'<small>STUDY LIBRARY</small>')+
 title(head?esc(head.name):'Your subjects',c?btn('studyEdit:'+c.id,'Edit chapter','soft'):add)+
 (s?strip(c?btn('studyPics:'+c.id,'Image answers','soft'):'',btn('studySubject:'+s.id,s.exam?'Exam · '+esc(fmt(s.exam)):'Set exam date','soft'),btn('studyDelete:'+head.id,'Delete','link')):'')+
 (cards.length?metrics([['Cards',cards.length],['Due now',r.due],['Mastered',r.pct+'%']])+strip(btn('studyDue','Review due · '+r.due,'primary'),btn('studyExam','Practice exam','soft'),btn('studyMiss','Missed · '+r.miss,'outline'),btn('rcGroups','Card groups','soft'))+recallStats(cards):'<p>'+(s?'Add a chapter from your notes, a PDF or PowerPoint slides.':'Create a subject, add your course material and plan your revision around an exam.')+'</p>')+'</section>'
 const tile=x=>{
  let sub=x.kind==='subject',cs=sub?studyChapters(x.id):[x],deck=cs.flatMap(studyCards),v=studyStats(deck)
  return '<button type="button" class="scTile" data-action="studyOpen:'+x.id+'"><small>'+(sub?(x.exam?'Exam · '+esc(fmt(x.exam)):'Self-paced'):v.due+' due')+'</small><strong>'+esc(x.name)+'</strong><span>'+(sub?cs.length+' chapters · ':'')+deck.length+' cards</span>'+progress(v.pct)+'<small>'+v.pct+'% mastered →</small></button>'
 }
 const next=all('task').filter(t=>t.chapter&&!t.done&&chapters.some(k=>k.id===t.chapter)&&(!c||t.chapter===c.id)).sort((a,b)=>a.date.localeCompare(b.date))
 return '<div class="stack">'+hero+(c?studySummary(c)+pane('Flashcards','<p>Get a card right twice in a row to master it. Edit the chapter to correct any card.</p>'+cards.map(x=>'<details class="scLine"><summary>'+esc(x.q)+'</summary><p>'+picAnswer(x)+'</p><small>'+(x.miss?'Missed':x.level>=2?'Mastered':'Learning')+'</small></details>').join(''),btn('studyAll','Study all','soft')):'<div class="scGrid">'+(s?chapters:subjects).map(tile).join('')+'</div>')+
 (next.length?pane('Revision plan',next.slice(0,6).map(t=>listRow(t.name,fmt(t.date)+' · 25 min',btn('studyOpen:'+t.chapter,'Open','link'))).join(''),btn('go:Planner','Planner','link')):'')+'</div>'
}
function studyPlan(s,c,index){
 const old=all('task').filter(t=>t.chapter===c.id&&t.autoRevision),changes=old.filter(t=>!t.done).flatMap(t=>[remove(t.id),...taskAlert({...t,notify:false})])
 if(!s.exam||!s.plan)return changes
 const days=daySpan(day(),s.exam)
 if(days<1)return changes
 const span=Math.min(days,21)
 for(const n of new Set([span-Math.min(index%4,Math.floor(span/4)),Math.ceil(span/2),1])){
  const date=shift(s.exam,-n)
  if(!old.some(t=>t.done&&t.date===date))changes.push({kind:'task',id:uid(),chapter:c.id,autoRevision:true,name:'Review · '+c.name,cat:'Study',date,min:25,deadline:s.exam,time:'',done:false})
 }
 return changes
}
function studyEditor(s,c){
 dialog(c?'Edit chapter':'Add chapter',field('Chapter name','name',c?.name||'','text','required maxlength=80')+
 (!c?'<label>Import PDF or PowerPoint · up to 12 MB<input id="pdfFile" type="file" accept=".pdf,.pptx"></label><small id="scStatus" role="status">Selectable text only. Files stay on this device. Saved text syncs to your account.</small>':'')+
 '<label>Chapter text<textarea required maxlength="35000" rows="7" name="source" placeholder="Neuron = A cell that transmits signals">'+esc(c?.source||'')+'</textarea></label><small>Use one question = answer per line for precise cards. Prose becomes fill-in-the-blank practice. Up to 35,000 characters and 120 cards.</small><div id="scPreview"></div>',v=>{
 const row={kind:'chapter',id:c?.id||uid(),subject:s.id,name:v.name,source:v.source},deck=studyCards(row)
 if(!deck.length||!v.name||v.source.length>35000||JSON.stringify(row).length>58000){toast('Check the chapter length, name and card preview.');return false}
 studyChapter=row.id
 const updates=c?all('task').filter(t=>t.chapter===c.id&&!t.done&&t.autoRevision).map(t=>({...t,name:'Review · '+v.name})):studyPlan(s,row,studyChapters(s.id).length)
 change(row,...updates,...all('studyMemory').filter(m=>m.chapter===row.id&&!deck.some(x=>x.id===m.id)).map(m=>remove(m.id)))
 },'Save chapter')
 const area=modal.querySelector('textarea'),el=$('#pdfFile'),state=$('#scStatus'),save=modal.querySelector('[type=submit]')
 const preview=()=>{
 const deck=studyCards({source:area.value,id:c?.id||'draft'})
 $('#scPreview').innerHTML='<b>'+deck.length+' cards · '+area.value.length+' characters</b>'+deck.slice(0,3).map(x=>listRow(x.q,x.a)).join('')
 }
 area.oninput=preview;preview()
 if(el)el.onchange=async()=>{
 const f=el.files[0];if(!f)return
 if(f.size>12000000||!/\.(pdf|pptx)$/i.test(f.name)){state.textContent='Choose a PDF or PPTX up to 12 MB.';return}
 save.disabled=el.disabled=area.disabled=true
 try{
 state.textContent='Reading…'
 const text=/\.pdf$/i.test(f.name)?await readStudyPdf(f,el,state):await studySlides(f)
 if(!modal.open||el!==$('#pdfFile'))return
 if(!text.trim())throw Error('No selectable text. Try OCR first.')
 if(!el.form.elements.namedItem('name').value)el.form.elements.namedItem('name').value=f.name.replace(/\.[^.]+$/,'').slice(0,80)
 area.value=(area.value+'\n'+text).trim()
 state.textContent=area.value.length>35000?'Too long. Keep one chapter under 35,000 characters before saving.':'Imported. Check your cards below before saving.'
 preview()
 }catch(e){state.textContent=e.message||'Try exporting the slides to a text PDF.'}
 finally{save.disabled=el.disabled=area.disabled=false}
 }
}
async function studySlides(f){
 const b=await f.arrayBuffer(),v=new DataView(b),u=i=>v.getUint16(i,true),w=i=>v.getUint32(i,true),decoder=new TextDecoder(),slides=[]
 let end=b.byteLength-22
 while(end>=0&&w(end)!==0x06054b50)end--
 if(end<0)throw Error('Export these slides to PDF and try again.')
 let off=w(end+16),remaining=16000000
 for(let i=0;i<u(end+10);i++){
 if(w(off)!==0x02014b50)throw Error('Invalid slide archive.')
 const name=decoder.decode(new Uint8Array(b,off+46,u(off+28))),m=name.match(/^ppt\/slides\/slide(\d+)\.xml$/)
 if(m)slides.push({n:+m[1],loc:w(off+42),method:u(off+10),len:w(off+20)})
 off+=46+u(off+28)+u(off+30)+u(off+32)
 }
 let text=''
 for(const {loc,method,len} of slides.sort((a,b)=>a.n-b.n)){
 let stream=f.slice(loc+30+u(loc+26)+u(loc+28),loc+30+u(loc+26)+u(loc+28)+len).stream()
 if(method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))
 const reader=stream.getReader(),chunks=[]
 for(;;){
 const {done,value}=await reader.read()
 if(done)break
 if((remaining-=value.length)<0){await reader.cancel();throw Error('Split this deck into smaller files.')}
 chunks.push(value)
 }
 const xml=new DOMParser().parseFromString(await new Blob(chunks).text(),'application/xml')
 for(const p of xml.getElementsByTagNameNS('*','p'))text+=[...p.getElementsByTagNameNS('*','t')].map(t=>t.textContent).join('')+'\n'
 }
 return text
}
function studyShuffle(a){
 for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
function studyShow(){
 const r=studyRun,base=r.deck[r.i],x=base&&rcFace(base,r)
 rcSilence()
 if(!x){
 quiz={recap:r.errors,reverse:r.reverse}
 dialog('Session complete',metrics([['Correct',r.score],['Missed',r.i-r.score],['Score',Math.round(100*r.score/r.i)+'%']])+recallRecap(r.errors)+btn('close','Done','soft'))
 return
 }
 const heading=(r.exam?'Practice exam':'Flashcards')+' · '+(r.i+1)+' / '+r.deck.length
 let content='<span class="rcExam" hidden></span>'+progress(r.i/r.deck.length)+(r.graded||r.reveal?'':rcDirection(r,x))+'<p>'+esc(data[x.chapter]?.name)+'</p><h3>'+esc(x.q)+'</h3>'+rcListen(x,'q')
 if(r.graded)content+='<b>'+(r.correct?'Correct':'Review again')+'</b><p>'+picAnswer(x)+'</p>'+rcListen(x,'a')+btn('studyNext',r.i+1===r.deck.length?'See results':'Next','primary')
 else if(x.pic&&r.exam&&!r.reveal){
 const options=picOptions(x,r.pool,'studyChoose')
 content+=options||btn('studyReveal','Show image answer','primary')
 }
 else if(!r.exam||x.pic)content+=r.reveal?'<p>'+picAnswer(x)+'</p>'+rcListen(x,'a')+strip(btn('studyWrong','Missed','outline'),btn('studyRight','Got it','primary')):btn('studyReveal','Show answer','primary')
 else{
 const others=studyShuffle([...new Set(r.pool.map(y=>rcFace(y,r)).filter(y=>!y.pic&&y.q.includes('_____')===x.q.includes('_____')&&y.a!==x.a).map(y=>y.a))]).slice(0,3)
 if(!others.length)return dialog(heading,content+field('Your answer','answer'),v=>{studyGrade(v.answer.trim().toLowerCase()===x.a.toLowerCase());return false},'Check')
 r.options=studyShuffle([x.a,...others])
 content+=r.options.map((a,i)=>btn('studyPick:'+i,esc(a),'outline scChoice')).join('')
 }
 dialog(heading,content)
}
function studyGrade(ok){
 const r=studyRun,x=r.deck[r.i]
 if(r.graded||!data[x.chapter])return
 r.correct=ok;r.graded=true;if(ok)r.score++
 recallSave(x,ok?3:1)
 if(!ok)r.errors.push(rcFace(x,r))
 if(r.exam)studyShow()
 else studyAdvance()
}
function studyAdvance(){
 studyRun.i++;studyRun.reveal=studyRun.graded=false;studyShow()
}
async function studyAction(a,id){
 const s=data[studySubject],c=data[studyChapter],item=data[id]
 if(a==='studyPics')return picMenu(item)
 if(a==='studyPicNew')return picForm(item)
 if(a==='studyPicEdit')return picForm(data[item.owner],item)
 if(a==='studyPicRemove')return dialog('Remove image answer?', '<p>'+esc(item.q)+'</p>',()=>{if(data[item.owner]?.kind==='note'&&cards(data[item.owner]).length===1&&!data[item.owner].body.trim()){toast('Add another answer first or delete the note.');return false}change(remove(id),...picForget(item));picMenu(data[item.owner]);return false},'Remove')
 if(a==='studyChoose')return studyGrade(studyRun.images[+id]===studyRun.deck[studyRun.i].pic)
 if(a==='studyQuick')return showCard(quiz.images[+id]===quiz.queue[0].pic?'correct':'wrong')
 if(a==='studyOpen'){
 studyChapter=item.kind==='chapter'?id:''
 studySubject=studyChapter?item.subject:id
 return goto('Study Center')
 }
 if(a==='studyBack'){if(c)studyChapter='';else studySubject='';return render()}
 if(a==='studySubject')return dialog(item?'Edit subject':'New subject',field('Subject name','name',item?.name||'','text','required maxlength=70')+field('Exam date (optional)','exam',item?.exam||'','date','')+check('plan','Plan up to three 25-minute reviews per chapter',item?.plan??true)+'<small>Changing the exam date or planning option replaces pending automatic reviews. Completed tasks stay in your history.</small>',v=>{
 const row={kind:'subject',id:item?.id||uid(),name:v.name,exam:v.exam,plan:!!v.plan}
 studySubject=row.id;studyChapter=''
 change(row,...(item&&(item.exam!==row.exam||item.plan!==row.plan)?studyChapters(row.id).flatMap((k,i)=>studyPlan(row,k,i)):[]))
 })
 if(a==='studyAdd'||a==='studyEdit')return studyEditor(s,item)
 if(a==='studyDelete')return dialog('Delete '+esc(item.name)+'?','<p>This removes the chapter material, card progress and pending automatic reviews. Completed activity stays in your history.</p>',()=>{
 const ids=new Set([id,...(item.kind==='subject'?studyChapters(id).map(k=>k.id):[])])
 studyChapter='';if(!c)studySubject=''
 change(...[...ids].map(remove),...all('quizPicture').filter(p=>ids.has(p.owner)).map(p=>remove(p.id)),...all('studyMemory').filter(m=>ids.has(m.chapter)).map(m=>remove(m.id)),...all('task').filter(t=>t.autoRevision&&ids.has(t.chapter)&&!t.done).flatMap(t=>[remove(t.id),...taskAlert({...t,notify:false})]))
 },'Delete')
 if(a==='studyReveal'){studyRun.reveal=true;return studyShow()}
 if(a==='studyNext')return studyAdvance()
 if(a==='studyPick')return studyGrade(studyRun.options[+id]===rcFace(studyRun.deck[studyRun.i],studyRun).a)
 if(a==='studyRight'||a==='studyWrong')return studyGrade(a==='studyRight')
 const pool=(c?[c]:s?studyChapters(s.id):all('chapter')).flatMap(studyCards),exam=a==='studyExam'
 if(!exam)return recallStart(pool,a==='studyDue'?'due':a==='studyMiss'?'miss':'all')
 const deck=studyShuffle(pool.filter(x=>a==='studyDue'?x.due:a==='studyMiss'?x.miss:true)).slice(0,exam?10:30)
 if(!deck.length)return toast(a==='studyMiss'?'No missed cards to review.':'All caught up for today.')
 studyRun={pool,deck,exam,i:0,score:0,errors:[]}
 studyShow()
}
