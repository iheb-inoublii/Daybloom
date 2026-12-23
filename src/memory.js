const memoLanguages={German:'de-DE',English:'en-US',French:'fr-FR',Arabic:'ar-SA',Spanish:'es-ES',Italian:'it-IT',Portuguese:'pt-PT',Dutch:'nl-NL',Turkish:'tr-TR',Polish:'pl-PL',Russian:'ru-RU'}
const memoLevels=['Read & listen','Sentence practice','Fill the gaps','First letters','Rebuild','Write','Speak','Presentation']
const memoDelays=[600000,86400000,259200000,604800000,1209600000,2592000000]
const memoWord=/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[’'][\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*/gu
const memoWords=text=>text.normalize('NFC').match(memoWord)||[]
const memoShuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function memoParts(x){
 const lang=memoLanguages[x.lang]
 const sentences=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter(lang,{granularity:'sentence'}).segment(x.text),p=>p.segment):x.text.split(/(?<=[.!?؟])\s+|\n+/)
 const chunks=[]
 for(const sentence of sentences){
  let s=sentence.trim()
  while(s.length>185||memoWords(s).length>24){
   const cap=Math.min(180,Array.from(s.matchAll(memoWord))[22]?.index||180)
   let cut=s.lastIndexOf(' ',cap)
   if(cut<1)break
   const clause=Math.max(s.lastIndexOf(',',cut),s.lastIndexOf('؛',cut),s.lastIndexOf(';',cut))
   if(clause>cut*.5)cut=clause+1
   chunks.push(s.slice(0,cut));s=s.slice(cut).trim()
  }
  if(s)chunks.push(s)
 }
 return chunks.filter(t=>memoWords(t).length)
}
function memoNorm(s,x){
 let t=s.normalize('NFC').toLocaleLowerCase(memoLanguages[x.lang]).replaceAll('’',"'")
 if(x.mode!=='Flexible')return t
 if(x.lang==='German')t=t.replaceAll('ä','ae').replaceAll('ö','oe').replaceAll('ü','ue').replaceAll('ß','ss')
 return t.normalize('NFD').replace(/[\p{M}ـ']/gu,'')
}
function memoDiff(expected,heard,x){
 const groups=(x.alternatives||'').split('\n').map(s=>memoWords(s).map(w=>memoNorm(w,x)))
 const norm=w=>{const t=memoNorm(w,x);return x.mode==='Flexible'?(groups.find(g=>g.includes(t))?.[0]||t):t}
 const a=expected.map(norm),b=heard.map(norm),n=a.length,m=b.length
 const d=Array.from({length:n+1},()=>new Uint16Array(m+1))
 for(let i=0;i<=n;i++)d[i][0]=i
 for(let j=0;j<=m;j++)d[0][j]=j
 for(let i=1;i<=n;i++)for(let j=1;j<=m;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+Number(a[i-1]!==b[j-1]))
 let i=n,j=m,rows=[]
 while(i||j){
  const same=i&&j&&a[i-1]===b[j-1]
  if(i&&j&&d[i][j]===d[i-1][j-1]+Number(!same))rows.push({type:same?'ok':'wrong',index:--i,want:expected[i],got:heard[--j]})
  else if(i&&d[i][j]===d[i-1][j]+1)rows.push({type:'missing',index:--i,want:expected[i]})
  else rows.push({type:'extra',got:heard[--j]})
 }
 return {rows:rows.reverse(),score:Math.max(0,Math.floor(100*(1-d[n][m]/Math.max(n,m,1))))}
}
let memoSession=null,memoFilter='All languages',memoAlarmCheck=0
const memoAll=()=>all('memoPassage').sort((a,b)=>(a.next||Infinity)-(b.next||Infinity)||(b.updated||0)-(a.updated||0))
const memoDue=x=>x.next&&x.next<=Date.now()
const memoWhen=x=>!x.next?'Start learning':memoDue(x)?'Review due':'Next · '+new Date(x.next).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})
function memoToday(){
 const list=memoAll().filter(memoDue)
 return list.length?'<div class="amToday">'+btn('memoDue','<small>Memorization Studio · '+list.length+' due</small><strong>'+esc(list[0].title)+' · Review now →</strong>','link')+'</div>':''
}
function memoReminder(){
 if(Date.now()<memoAlarmCheck)return
 memoAlarmCheck=Date.now()+15000
 const list=memoAll().filter(memoDue)
 const fresh=list.filter(x=>x.alert!==false&&!alerted.has(x.id+':'+x.next))
 if(!fresh.length)return
 fresh.forEach(x=>alerted.add(x.id+':'+x.next))
 if(fresh.some(x=>Date.now()-x.next<60000))notify('Paragraph review · '+fresh[0].title,'reminders',Math.max(...fresh.map(x=>x.next)))
 else if(page==='My day'||page==='Memorization Studio')render()
}
function memoHome(){
 const allTexts=memoAll(),list=allTexts.filter(x=>memoFilter==='All languages'||memoFilter===x.lang),due=allTexts.filter(memoDue)
 return '<section class="card mmHero"><small>LANGUAGE PRACTICE</small><h2>Learn a paragraph by heart</h2><p>Listen one sentence at a time, fade the hints, then recite it from memory.</p>'+
 strip(btn('memoNew','+ New passage','primary'),btn('memoPdf','Import PDF','outline'),btn('memoExample','Try a German example','soft'),btn('go:Revision notes','Revision notes','link'))+'</section>'+
 (due.length?memoToday():'')+
 (allTexts.length?'<div class="mmFilter">'+select('Language','memoFilter',['All languages',...new Set(allTexts.map(x=>x.lang))],memoFilter)+'<small>'+list.length+' passages · '+list.filter(x=>x.step>=6).length+' mastered</small></div>':'')+
 '<div class="hubGrid">'+list.map(x=>pane(esc(x.title),'<small>'+x.lang+' · '+memoWords(x.text).length+' words · '+memoWhen(x)+'</small><p class="mmExcerpt" dir="auto">'+esc(x.text)+'</p>'+hubTrack(Math.max(0,x.step||0),6)+'<p>'+((x.step??-1)<0?'First recall pending':x.step>=6?'Mastered · Maintenance':x.step+' of 6 spaced reviews')+'</p>'+
 strip(btn((memoDue(x)?'memoReview:':'memoOpen:')+x.id,memoDue(x)?'Review':'Practice','primary'),btn('memoStats:'+x.id,'Progress','soft'),btn('memoEdit:'+x.id,'Edit','link')))).join('')+'</div>'
}
document.addEventListener('change',e=>{if(e.target.name==='memoFilter'){memoFilter=e.target.value;render()}})
function memoForm(x,seed={}){
 const t=x||seed
 dialog(x?'Edit passage':'New passage',field('Title','title',(t.title||'').slice(0,90),'text','required maxlength="90"')+group(select('Language','lang',Object.keys(memoLanguages),t.lang||'German'),select('Scoring','mode',['Exact','Flexible'],t.mode||'Exact'))+
 '<label>Passage<textarea lang="'+memoLanguages[t.lang||'German']+'" dir="auto" name="text" rows="7" required placeholder="Paste the paragraph you want to learn…">'+esc(t.text)+'</textarea></label><small id="mmCount"></small>'+
 '<details><summary>How scoring works</summary><p>Exact checks words in order, including accents. Both modes ignore capitalization and punctuation. Flexible also accepts unaccented spellings, German ae, oe, ue and ss, and the alternatives you list. It does not judge meaning.</p><label>Equivalent words · one group per line<textarea name="alternatives" maxlength="800" placeholder="Auto = Wagen"></textarea></label></details>'+
 check('alerts','Remind me when a review is due',t.alert!==false)+'<small>Reviews appear on Today. For reminders while closed, use the calendar option in Progress.</small>'+(x?'<small>Changing the passage, language or scoring resets this passage’s progress.</small>'+btn('memoDelete:'+x.id,'Delete passage','danger'):''),
 v=>{
 const text=v.text.normalize('NFC'),words=memoWords(text)
 if(!words.length||words.length>450||text.length>5000||words.some(w=>w.length>150)){toast('Choose 1–450 words, up to 5,000 characters, with spaces between words.');return false}
 const same=x&&text===x.text&&v.lang===x.lang&&v.mode===x.mode&&v.alternatives===x.alternatives
 const item={...(same?x:{step:-1,history:[],weak:{},next:0,stage:0}),id:x?.id||uid(),kind:'memoPassage',text,title:v.title,mode:v.mode,alternatives:v.alternatives,lang:v.lang,alert:!!v.alerts,updated:Date.now()}
 memoFilter='All languages';change(item);memoOpen(item,item.stage||0);return false
 },x?'Save changes':'Start practice')
 const input=modal.querySelector('[name=text]')
 modal.querySelector('[name=alternatives]').value=t.alternatives||''
 modal.querySelector('[name=lang]').onchange=e=>input.lang=memoLanguages[e.target.value]
 input.oninput=()=>$('#mmCount').textContent=memoWords(input.value).length+' / 450 words · '+input.value.length+' / 5,000 characters'
 input.oninput()
}
function memoWeak(x){
 const words=memoWords(x.text)
 return Object.keys(x.weak).filter(i=>x.weak[i]>0&&words[i]).sort((a,b)=>x.weak[b]-x.weak[a]).slice(0,8).map(i=>words[i])
}
function memoStats(x){
 const chart=rows=>rows.length?'<div class="mmChart">'+rows.slice(-10).map(r=>'<div title="'+esc(new Date(r.at).toLocaleString())+'"><small>'+r.score+'%</small><i style="height:'+r.score+'px"></i><small>'+fmt(day(new Date(r.at)),{month:'numeric',day:'numeric'})+'</small></div>').join('')+'</div>':'<p>Complete a session to see scores here.</p>'
 const weak=memoWeak(x)
 const schedule='<div class="mmSchedule">'+['10 min','1 day','3 days','7 days','14 days','30 days'].map((t,i)=>'<span class="'+(x.step>i?'mmPassed':x.step===i?'mmCurrent':'')+'">'+(x.step>i?'✓ ':'')+t+'</span>').join('')+'</div>'
 dialog('Progress · '+esc(x.title),'<b>'+memoWhen(x)+'</b>'+hubTrack(Math.max(x.step,0),6)+schedule+(x.next>Date.now()?btn('memoCalendar:'+x.id,'Add next review to calendar','soft'):'')+'<p>After your first unaided recall, review after 10 minutes, then 1, 3, 7, 14 and 30 days. Early practice keeps your current due date. A missed recall returns in 10 minutes.</p><h3>Practice accuracy</h3>'+chart(x.history)+'<h3>Retention · due recalls without hints</h3>'+chart(x.history.filter(r=>r.review))+
 '<h3>Words to revisit</h3><p dir="auto">'+(weak.length?esc(weak.join(' · ')):'No weak words yet.')+'</p>'+strip(weak.length?btn('memoWeak:'+x.id,'Practice weak words','soft'):'',btn('memoOpen:'+x.id,'Practice','primary'),btn('memoEdit:'+x.id,'Review settings','link')))
}
function memoExit(){
 const s=memoSession
 if(!s)return
 memoSession=null
 memoQuiet(s)
 clearInterval(s.clock);clearTimeout(s.autoStop)
 if(s.url)URL.revokeObjectURL(s.url)
}
modal.addEventListener('close',()=>{if(!modal.open)memoExit()})
function memoQuiet(s){
 if(s.rec){const r=s.rec;s.rec=null;try{r.abort()}catch{}}
 clearTimeout(s.autoStop)
 if(s.capture){s.capture.getTracks().forEach(t=>t.stop());s.capture=null}
 if(s.loop){clearTimeout(s.loop.timer);s.loop=null;speechTicket++;stopGerman()}
 if(interviewSession?.memo)endInterview()
}
function memoOpen(x,stage=0,weakOnly=false){
 if(!x?.text)return
 const parts=memoParts(x),words=memoWords(x.text)
 const s={x,stage,parts,words,part:0,gap:20,weakOnly,hints:false,typed:'',picked:[],order:[],seconds:120}
 if(parts.length<2&&words.length>1){
  const half=Math.ceil(words.length/2)
  s.tiles=[words.slice(0,half).join(' '),words.slice(half).join(' ')]
 }else s.tiles=parts
 s.order=memoShuffle(s.tiles.map((_,i)=>i))
 if(s.order.every((v,i)=>v===i))s.order.reverse()
 dialog(esc(x.title),'<div id="mmPractice"><div class="mmNav">'+select('Practice','memoStage',memoLevels,memoLevels[stage])+btn('memoStats:'+x.id,'Progress','link')+'</div><div id="mmBody"></div>'+revisionInline()+'</div>')
 memoSession=s
 modal.querySelector('[name=memoStage]').onchange=e=>memoOpen(find(x.id),e.target.selectedIndex)
 memoDraw(s)
}
function memoMask(s,mode){
 let i=-1
 return s.x.text.split(new RegExp('('+memoWord.source+')','gu')).map((w,j)=>{
 if(j%2===0)return esc(w)
 i++
 if(mode==='gaps'&&s.hidden.includes(i))return '<input class="mmGap" aria-label="Missing word '+(i+1)+'" id="mmGap'+i+'" lang="'+memoLanguages[s.x.lang]+'" style="width:'+Math.min(18,Math.max(5,w.length+2))+'ch" autocomplete="off" spellcheck="false">'
 if(mode==='initials')return '<span class="mmLetter">'+esc(Array.from(w)[0])+'·'.repeat(Math.min(w.length-1,12))+'</span>'
 return s.x.weak[i]?'<mark>'+esc(w)+'</mark>':esc(w)
 }).join('')
}
function memoDraw(s){
 const {x,stage,parts,part,words}=s,dir=x.lang==='Arabic'?'rtl':'ltr'
 const label='<small>'+x.lang+' · '+x.mode+' · '+words.length+' words</small>'
 const box=body=>'<div class="mmText" lang="'+memoLanguages[x.lang]+'" dir="'+dir+'">'+body+'</div>'
 const next=btn('memoNext','Continue →','primary')
 let body=''
 if(stage<=1){
 const sentence=stage===1
 body=(sentence?'<p>Sentence '+(part+1)+' / '+parts.length+' · Listen, look away and repeat it aloud.</p>'+box(esc(parts[part])):box(memoMask(s,'read')))+
 strip(btn('memoPlay',icon('volume-2',17)+(sentence?'Listen':'Read aloud'),'soft'),sentence?btn('memoLoop','Loop','outline'):'',sentence?btn('memoShadow','Shadow','outline'):'',btn('memoStop','Stop','link'))+
 readingDetails(x.lang)+'<p id="voiceState" role="status">'+(x.lang==='German'?'German voice · Thorsten may download about 93 MB on first use.':readingAvailable(memoLanguages[x.lang].slice(0,2))?readingModels[memoLanguages[x.lang].slice(0,2)]+' · First play may download 93 MB.':'Uses an available '+x.lang+' voice on your device.')+'</p>'+
 (sentence?'<details><summary>My meaning or translation</summary><textarea id="mmMeaning" maxlength="350" rows="3" dir="auto" placeholder="Explain this sentence in your own words…">'+esc(x.meanings?.[part])+'</textarea>'+btn('memoMeaning','Save note','soft')+'</details><small>Shadow plays the sentence, leaves time for you to repeat it, then plays it again.</small>'+strip(part?btn('memoBack','Previous','outline'):'',part+1<parts.length?btn('memoForward','Next sentence','primary'):next,btn('memoSplit','Practice this sentence','soft')):next)
 }else if(stage===2){
 const ranked=memoShuffle(words.map((_,i)=>i)).sort((a,b)=>(x.weak[b]||0)-(x.weak[a]||0))
 s.hidden=(s.weakOnly?ranked.filter(i=>x.weak[i]):ranked.slice(0,Math.max(1,Math.round(words.length*s.gap/100)))).sort((a,b)=>a-b)
 body=(s.weakOnly?'<p>Fill the words you missed previously.</p>':strip(...[20,40,60,80].map(n=>btn('memoGap:'+n,n+'%',n===s.gap?'primary':'outline'))))+
 box(memoMask(s,'gaps'))+strip(btn('memoCheck','Check gaps','primary'),btn('memoGap:'+s.gap,'Shuffle','link'))
 }else if(stage===4){
 body='<p>Tap the pieces in order. Tap a chosen piece to return it.</p><div class="mmTiles" dir="'+dir+'">'+(s.picked.map((n,i)=>btn('memoUndo:'+i,(i+1)+'. '+esc(s.tiles[n]),'soft')).join('')||'<small>Start here</small>')+'</div><div class="mmTiles" dir="'+dir+'">'+s.order.filter(n=>!s.picked.includes(n)).map(n=>btn('memoPick:'+n,esc(s.tiles[n]),'outline')).join('')+'</div>'+strip(btn('memoCheck','Check order','primary'),btn('memoReset','Reset','link'))
 }else{
 const speak=stage===6||stage===7
 body=(stage===3?box(memoMask(s,'initials')):s.single?'<p>Recall sentence '+(s.part+1)+' without looking.</p>':'<p>Recall the whole passage without hints. Aim for '+(x.mode==='Exact'?'100%':'90%')+' to advance your next review.</p>')+
 (stage===7?'<div class="mmTimer">'+select('Time limit','memoLimit',['1 minute','2 minutes','3 minutes','5 minutes','10 minutes'],'2 minutes')+'<strong id="mmClock">02:00</strong>'+btn('memoTimer','Start','primary')+'</div>':'')+
 (stage!==3?'<div id="mmHint"></div>'+btn('memoHint','First-letter hint','link'):'')+
 (speak?strip(btn('memoMic','Dictate','soft'),x.lang==='German'?btn('memoLocal','On-device German','outline'):'',btn('memoRecord','Record & replay','outline'))+'<small>Browser dictation may send speech to its provider. '+(x.lang==='German'?'On-device German uses a free model (~133 MB on first use). ':'')+'Recordings stay on this device until you leave the exercise.</small><p id="voiceState" role="status"></p><div id="mmReplay"></div>':'')+
 '<label>'+(speak?'Transcript · correct recognition errors':'Your answer')+'<textarea id="mmAnswer" dir="'+dir+'" lang="'+memoLanguages[x.lang]+'" maxlength="6500" spellcheck="false" rows="5" placeholder="'+(speak?'Dictate or use keyboard dictation…':'Write from memory…')+'"></textarea></label>'+btn('memoCheck','Compare words','primary')
 }
 $('#mmBody').innerHTML=label+body
}
function memoCheck(s){
 const {x,stage,words}=s
 let result
 if(stage===2){
 const rows=s.hidden.map(i=>{
 const got=$('#mmGap'+i).value.trim(),want=words[i]
 return {index:i,got,want,type:!got?'missing':memoDiff([want],memoWords(got),x).score===100?'ok':'wrong'}
 })
 result={rows,score:Math.floor(100*rows.filter(r=>r.type==='ok').length/rows.length)}
 }else if(stage===4){
 if(s.picked.length!==s.tiles.length)return toast('Place every piece first.')
 result=memoDiff(words,memoWords(s.picked.map(i=>s.tiles[i]).join(' ')),x)
 }else{
 const heard=memoWords($('#mmAnswer').value)
 if(!heard.length)return toast('Enter your answer or use dictation first.')
 const target=s.single?memoWords(s.parts[s.part]):words
 result=memoDiff(target,heard.slice(0,1000),x)
 if(s.single)for(const r of result.rows)r.index+=memoWords(s.parts.slice(0,s.part).join(' ')).length
 }
 memoQuiet(s);clearInterval(s.clock)
 const {rows,score}=result
 if(!data[x.id]||data[x.id].text!==x.text||data[x.id].updated!==x.updated){modal.close();return toast('This passage changed. Open the latest version to practice.')}
 const independent=stage>=5&&!s.hints&&!s.single
 const passed=score>=(x.mode==='Exact'?100:90)
 const before=workBefore(),now=Date.now(),due=memoDue(x)
 const update={...x,weak:{...x.weak},updated:now,stage:s.single?1:stage}
 for(const r of rows){
 if(r.type==='extra')continue
 const n=(update.weak[r.index]||0)+(r.type==='ok'?-1:2)
 if(n>0)update.weak[r.index]=n
 else delete update.weak[r.index]
 }
 if(independent&&(!x.next||due)){
 update.step=passed?Math.min(6,x.step+1):Math.max(-1,x.step-1)
 update.next=now+(passed?memoDelays[Math.min(5,update.step)]:memoDelays[0])
 }
 update.history=[...x.history,{score,at:now,stage,review:!!(independent&&due),independent}].slice(-80)
 const prize='mp_'+x.id+'_'+day()+'_'+stage
 const award=passed&&!s.hints&&!data[prize]
 change(update,...award?[{kind:'memoReward',id:prize,date:day()}]:[])
 s.x=update
 const errors=rows.filter(r=>r.type!=='ok')
 const detail=rows.map(r=>r.type==='ok'?esc(r.want):'<span class="mmError">'+(r.got?'<del>'+esc(r.got)+'</del> ':'')+(r.want?'<ins>'+esc(r.want)+'</ins>':'')+'</span>').join(' ')
 $('#mmBody').innerHTML='<div class="mmResult"><h2>'+score+'% · '+(passed?'Well done':'Keep practicing')+'</h2>'+hubTrack(score,100)+'<p>'+['missing','wrong','extra'].map(t=>errors.filter(r=>r.type===t).length+' '+t).join(' · ')+'</p></div>'+
 (errors.length?'<small>Crossed out = your words · Underlined = corrections</small>':'')+'<div class="mmText" dir="auto">'+detail+'</div>'+
 '<p>'+(independent?(update.step>=6?'Mastered · ':'')+memoWhen(update):'Guided practice · Complete a full recall without hints to advance.')+'</p>'+
 strip(btn('memoRetry','Try again','soft'),memoWeak(update).length?btn('memoWeak:'+x.id,'Weak words','soft'):'',s.single?btn('memoReturn','Back to sentence','primary'):stage===2&&s.gap<80&&!s.weakOnly?btn('memoGap:'+(s.gap+20),'Hide '+(s.gap+20)+'%','primary'):stage<6?btn('memoNext','Continue →','primary'):btn('memoStats:'+x.id,'View progress','primary'))
 modal.scrollTop=0
 if(award)cheerForWork(before,'Practice complete')
}
function memoStatus(text){
 const box=$('#voiceState')
 if(box)box.textContent=text
}
function memoVoiceEnd(ticket,failed=false){
 if(typeof tcCallEnded==='function')tcCallEnded(ticket,failed)
 const s=memoSession,l=s?.loop
 if(!l||l.ticket!==ticket||ticket!==speechTicket)return
 if(failed){s.loop=null;memoStatus('Audio unavailable. Check your voice settings.');return}
 if(l.mode==='all'&&++l.index>=s.parts.length||l.mode==='one'){
  s.loop=null;memoStatus('Finished');return
 }
 const pause=l.mode==='shadow'?Math.min(18000,1400+memoWords(s.parts[l.index]).length*500):l.mode==='loop'?800:220
 if(l.mode==='shadow')memoStatus('Your turn · Repeat aloud')
 l.timer=setTimeout(()=>{if(s.loop===l&&memoSession===s&&speechTicket===ticket)memoSay(s)},pause)
}
function memoSay(s){
 const l=s.loop,text=s.parts[l.index],lang=memoLanguages[s.x.lang]
 memoStatus('Listening · '+(l.index+1)+' / '+s.parts.length)
 if(s.x.lang==='German'){l.ticket=speechTicket+1;speakWord(text);return}
 const ticket=l.ticket=++speechTicket
 stopGerman()
 const code=lang.slice(0,2)
 if(readingAvailable(code))return naturalSpeak(text,ticket,code,device)
 device()
 function device(){
 try{
  const voices=speechSynthesis.getVoices(),voice=voices.find(v=>v.lang===lang)||voices.find(v=>v.lang.toLowerCase().split(/[-_]/)[0]===lang.split('-')[0])
  if(voices.length&&!voice)throw Error()
  const u=new SpeechSynthesisUtterance(text)
  u.lang=lang;if(voice)u.voice=voice
  u.rate=.88;u.onend=()=>memoVoiceEnd(ticket);u.onerror=()=>memoVoiceEnd(ticket,true)
  speechSynthesis.speak(u)
 }catch{s.loop=null;memoStatus('Install a '+s.x.lang+' speech voice on this device to listen.')}
 }
}
function memoAppend(text){
 const el=$('#mmAnswer')
 if(el)el.value=(el.value.trim()+' '+text).trim().slice(0,6500)
}
function memoMic(s,local){
 if(s.rec){s.rec.stop();return}
 if(interviewSession?.memo){
  if(interviewSession.finish)return interviewSession.finish()
  if(interviewSession.cancel){endInterview();memoStatus('Stopped');return}
  endInterview()
 }
 if(s.capture)return toast('Stop the recording first.')
 if(local){
  const button=$('[data-action="memoLocal"]')
  const session=interviewSession={button,input:$('#mmAnswer'),memo:value=>{memoAppend(value);memoStatus('Added. Tap again to continue.')},info:$('#voiceState'),help:{},local:{},device:true}
  startLocal(session);return
 }
 const Rec=window.SpeechRecognition||window.webkitSpeechRecognition
 const button=$('[data-action="memoMic"]')
 const unavailable='Dictation unavailable. Try your keyboard microphone or record and replay.'
 if(!Rec)return memoStatus(unavailable)
 try{
  const r=s.rec=new Rec()
  r.lang=memoLanguages[s.x.lang];r.continuous=true;r.interimResults=false
  const stop=msg=>{if(s.rec===r){s.rec=null;button.textContent='Dictate';memoStatus(msg)}}
  r.onstart=()=>{if(s.rec===r){button.textContent='Stop dictation';memoStatus('Listening in '+s.x.lang+'…')}}
  r.onresult=e=>{
   if(s.rec!==r)return
   for(let i=e.resultIndex||0;i<e.results.length;i++)if(e.results[i].isFinal!==false)memoAppend(e.results[i][0].transcript)
  }
  r.onerror=e=>stop(e.error==='not-allowed'?'Allow your microphone or type instead.':unavailable)
  r.onend=()=>stop('Dictation finished. Check the transcript before comparing.')
  r.start()
 }catch{s.rec=null;memoStatus(unavailable)}
}
async function memoRecord(s){
 if(s.rec||interviewSession?.cancel)return toast('Stop dictation first.')
 if(s.recorder?.state==='recording'){s.recorder.stop();return}
 const button=$('[data-action="memoRecord"]')
 button.disabled=true
 let stream
 try{
  stream=await navigator.mediaDevices.getUserMedia({audio:true})
  if(memoSession!==s||!button.isConnected){stream.getTracks().forEach(t=>t.stop());return}
  s.capture=stream
  const recorder=s.recorder=new MediaRecorder(stream),chunks=[]
  recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
  recorder.onstop=()=>{
   clearTimeout(s.autoStop);stream.getTracks().forEach(t=>t.stop());s.capture=null
   if(memoSession!==s||!button.isConnected)return
   if(s.url)URL.revokeObjectURL(s.url)
   s.url=URL.createObjectURL(new Blob(chunks,{type:recorder.mimeType}))
   $('#mmReplay').innerHTML='<audio controls></audio>'
   $('#mmReplay audio').src=s.url;button.textContent='Record again'
   memoStatus('Replay and type what you said to compare words.')
  }
  recorder.start();button.textContent='Stop recording';memoStatus('Recording locally…')
  s.autoStop=setTimeout(()=>{if(recorder.state==='recording')recorder.stop()},600000)
 }catch{stream?.getTracks().forEach(t=>t.stop());s.capture=null;if(memoSession===s)memoStatus('Recording unavailable. Check microphone permissions.')}
 finally{button.disabled=false}
}
function memoTimer(s){
 clearInterval(s.clock)
 const input=modal.querySelector('[name=memoLimit]'),end=Date.now()+parseInt(input.value)*60000
 const b=$('[data-action="memoTimer"]')
 b.textContent='Restart';s.timed=true
 const tick=()=>{
  const seconds=Math.max(0,Math.ceil((end-Date.now())/1000))
  const el=$('#mmClock')
  if(!el||s!==memoSession){clearInterval(s.clock);return}
  el.textContent=pad(Math.floor(seconds/60))+':'+pad(seconds%60)
  if(!seconds){
   clearInterval(s.clock);s.rec?.stop()
   if(s.recorder?.state==='recording')s.recorder.stop()
   if(interviewSession?.memo)endInterview()
   chime('other');memoStatus('Time is up. Check your transcript.')
  }
 }
 tick();s.clock=setInterval(tick,400)
}
function memoAction(a,id){
 const x=find(id),s=memoSession
 if(a==='memoCalendar'&&x.next)return ics({name:'Recall · '+x.title,when:x.next,id:x.id+'-'+x.next})
 if(a==='memoNew')return memoForm()
 if(a==='memoPdf')return pdfNote(true)
 if(a==='memoExample')return memoForm(null,{title:'Im Vorstellungsgespräch',text:'Ich interessiere mich für Softwareentwicklung und künstliche Intelligenz. In meinem letzten Projekt habe ich eine Webanwendung entwickelt. Besonders gern arbeite ich im Team, weil ich dabei viel von anderen lernen kann.'})
 if(a==='memoEdit')return memoForm(x)
 if(a==='memoDelete')return dialog('Delete this passage?',blank(esc(x.title)+' and its review history will be removed.'),()=>{memoFilter='All languages';change(remove(id))},'Delete')
 if(a==='memoOpen')return memoOpen(x,x.stage||0)
 if(a==='memoWeak')return memoOpen(x,2,true)
 if(a==='memoStats')return memoStats(x)
 if(a==='memoReview')return memoOpen(x,5)
 if(a==='memoDue'){const due=memoAll().find(memoDue);if(due)memoOpen(due,5);return}
 if(!s)return
 if(a==='memoMeaning'){
 const meanings={...s.x.meanings,[s.part]:$('#mmMeaning').value.trim()}
 if(JSON.stringify(meanings).length>12000)return toast('Shorten your sentence notes before saving.')
 s.x={...s.x,meanings};change(s.x);return toast('Sentence note saved')
 }
 if(a==='memoNext')return memoOpen(s.x,s.stage+1)
 if(a==='memoRetry'){
  if(s.single){memoOpen(s.x,5);memoSession.single=true;memoSession.part=s.part;return memoDraw(memoSession)}
  memoOpen(s.x,s.stage,s.weakOnly&&memoWeak(s.x).length>0)
  memoSession.gap=s.gap;return memoDraw(memoSession)
 }
 if(a==='memoReturn'||a==='memoSplit'){
  memoOpen(s.x,a==='memoReturn'?1:5)
  memoSession.single=a==='memoSplit';memoSession.part=s.part;return memoDraw(memoSession)
 }
 if(a==='memoCheck')return memoCheck(s)
 if(a==='memoTimer')return memoTimer(s)
 if(a==='memoRecord')return memoRecord(s)
 if(a==='memoMic'||a==='memoLocal')return memoMic(s,a==='memoLocal')
 if(a==='memoHint'){
  s.hints=true
  $('#mmHint').innerHTML='<div class="mmText" dir="auto">'+(s.single?esc(memoWords(s.parts[s.part]).map(w=>w[0]+'…').join(' ')):memoMask(s,'initials'))+'</div>';return
 }
 if(a==='memoStop'){memoQuiet(s);return memoStatus('Stopped')}
 if(['memoPlay','memoLoop','memoShadow'].includes(a)){
  memoQuiet(s)
  s.loop={mode:a==='memoLoop'?'loop':a==='memoShadow'?'shadow':s.stage?'one':'all',index:s.part}
  return memoSay(s)
 }
 if(a==='memoForward'||a==='memoBack'){memoQuiet(s);s.part+=a==='memoForward'?1:-1}
 if(a==='memoGap'){s.gap=+id}
 if(a==='memoPick')s.picked.push(+id)
 if(a==='memoUndo')s.picked.splice(+id,1)
 if(a==='memoReset')s.picked=[]
 memoDraw(s)
}
