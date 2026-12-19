// Standalone questions stay out of automatic quiz generation.
let revDone=false,revQuery=''
const revisionList=()=>all('revisionNote').sort((a,b)=>b.updated-a.updated)
function revisionToday(){
 const list=revisionList().filter(n=>!n.done)
 return list.length?'<div class="amToday">'+btn('go:Revision notes','<small>Revision notes · '+list.length+' to revisit</small><strong>'+esc(list[0].name.slice(0,70))+'</strong>','link')+'</div>':''
}
function revisionShortcut(){
 return strip(btn('reviseNew','+ Question for later','soft'),btn('go:Revision notes','Revision notes','link'))
}
function revisionInline(){
 return '<details class="revInline"><summary>Save a question for later</summary><label>What’s unclear?<textarea dir="auto" id="revQuick" rows="3" maxlength="3000" placeholder="Why is the verb at the end?"></textarea></label><small>Saved under Learn · Revision notes with the passage title and current practice sentence when available.</small>'+btn('reviseQuick','Save question','soft')+'</details>'
}
function revisionHome(){
 const list=revisionList(),count=list.filter(n=>!n.done).length
 return '<section class="card">'+title('Questions to revisit',btn('reviseNew','+ New note','primary'))+
 '<p>Save what’s unclear. Add an explanation in your own words when it clicks.</p>'+
 strip(btn('reviseOpen','To revise · '+count,!revDone?'primary':'outline'),btn('reviseDone','Understood · '+(list.length-count),revDone?'primary':'outline'))+
 '<input type="search" aria-label="Search revision notes" placeholder="Search questions, topics or explanations" id="revSearch" value="'+esc(revQuery)+'"></section><div id="revResults">'+revisionResults()+'</div>'
}
function revisionResults(){
 const list=revisionList().filter(n=>!!n.done===revDone&&[n.name,n.topic,n.answer,n.quote].join(' ').toLowerCase().includes(revQuery.trim().toLowerCase()))
 return list.map(n=>'<section class="card revCard"><small>'+esc(n.topic||'General')+' · '+new Date(n.updated).toLocaleDateString()+'</small><h3 dir="auto">'+esc(n.name)+'</h3>'+
 (n.quote?'<blockquote dir="auto">'+esc(n.quote)+'</blockquote>':'')+
 (n.answer?'<details><summary>My explanation</summary><p dir="auto">'+esc(n.answer)+'</p></details>':'')+
 strip(btn('reviseEdit:'+n.id,n.answer?'Edit':'Edit or explain','soft'),btn('reviseToggle:'+n.id,n.done?'Reopen':'Mark understood','outline'),find(n.passage).kind==='memoPassage'?btn('reviseRead:'+n.id,'Open passage','link'):'')+'</section>').join('')||
 empty('notebook-pen',revQuery?'No matches in this list.':revDone?'Questions you mark understood will appear here.':'Nothing to revise. Use New note to save a question.')
}
document.addEventListener('input',e=>{
 if(e.target.id==='revSearch'){revQuery=e.target.value;$('#revResults').innerHTML=revisionResults()}
 if(e.target.id==='revQuick'&&memoSession){
  const s=memoSession
  if(!e.target.value.trim())s.revQuote=null
  else if(s.revQuote==null)s.revQuote=s.stage===1||s.single?s.parts[s.part]:''
 }
})
function revisionForm(n){
 dialog(n?'Edit revision note':'New revision note',
 field('Topic (optional)','topic',n?.topic||'','text','dir="auto" maxlength="160" placeholder="German grammar, networking…"')+
 '<label>What’s unclear?<textarea rows="4" name="question" dir="auto" required maxlength="3000" placeholder="Write the question or idea you want to revisit">'+esc(n?.name)+'</textarea></label>'+
 (n?.quote?'<blockquote dir="auto">'+esc(n.quote)+'</blockquote>':'')+
 '<label>My explanation (optional)<textarea rows="4" name="answer" dir="auto" maxlength="6000" placeholder="Come back to this after studying">'+esc(n?.answer)+'</textarea></label>',v=>{
 if(n&&find(n.id).updated!==n.updated){toast('This note changed. Reopen it before saving.');return false}
 revQuery='';if(!n)revDone=false
 change({...n,kind:'revisionNote',id:n?.id||uid(),name:v.question,answer:v.answer,topic:v.topic,updated:Date.now()})
 toast('Saved to Revision notes')
 },'Save note',n?.id)
}
function revisionAction(a,id){
 if(a==='reviseNew')return revisionForm()
 if(a==='reviseOpen'||a==='reviseDone'){revDone=a==='reviseDone';revQuery='';render();return}
 if(a==='reviseQuick'){
  const el=$('#revQuick'),s=memoSession,name=el?.value.trim()
  if(!name||!s){el?.focus();return toast('Write a question first')}
  change({kind:'revisionNote',id:uid(),name,topic:s.x.title,quote:s.revQuote||'',passage:s.x.id,updated:Date.now()})
  el.value='';s.revQuote=null;el.closest('details').open=false
  return toast('Saved to Revision notes')
 }
 const n=find(id)
 if(n.kind!=='revisionNote')return
 if(a==='reviseEdit')return revisionForm(n)
 if(a==='reviseToggle'){change({...n,done:!n.done,updated:Date.now()});return toast(n.done?'Moved to To revise':'Moved to Understood')}
 if(a==='reviseRead'){
  const x=find(n.passage)
  if(x.kind!=='memoPassage')return toast('Passage unavailable')
  const index=n.quote?memoParts(x).indexOf(n.quote):-1
  memoOpen(x,index<0?0:1)
  if(index>=0){memoSession.part=index;memoDraw(memoSession)}
 }
}
