const tcLevels=['A1','A2','B1','B2','C1','C2']
const tcIssues=['articles','cases','verbs','order','prepositions','vocabulary','spelling','other']
const tcPaths=[
 ['Was hast du heute schon gemacht?','Was hat dir dabei gefallen?','Was möchtest du morgen anders machen?'],
 ['Welche Unterlagen haben Sie dabei?','Wann sind Sie eingezogen?','Wie lautet Ihre neue Adresse?'],
 ['Was war Ihre eigene Aufgabe dabei?','Wie haben Sie die Lösung getestet?','Was würden Sie heute anders machen?'],
 ['Was blockiert dich gerade?','Wer kann dir helfen?','Wann können wir das Ergebnis prüfen?'],
 ['Wie lange dauert die Lieferung noch?','Kann ich die Bestellung stornieren?','Können Sie mir das schriftlich bestätigen?'],
 ['Welche Erfahrung bringen Sie mit?','Nennen Sie bitte ein konkretes Beispiel.','Was haben Sie daraus gelernt?'],
 ['Warum ist das für dich wichtig?','Kannst du ein Beispiel nennen?','Was möchtest du noch darüber wissen?'],
 ['Seit wann haben Sie Beschwerden?','Haben Sie schon etwas dagegen genommen?','Wann haben Sie Zeit für einen Termin?'],
 ['Welche Größe brauchen Sie?','Möchten Sie es anprobieren?','Wie möchten Sie bezahlen?'],
 ['Wann möchten Sie einziehen?','Wie viele Personen ziehen ein?','Welche Fragen haben Sie zur Wohnung?'],
 ['Wann möchten Sie fahren?','Brauchen Sie eine Rückfahrkarte?','Möchten Sie einen Sitzplatz reservieren?'],
 ['Wie haben Sie darauf reagiert?','Wie hat das Team reagiert?','Welche Lösung schlagen Sie vor?'],
 ['Wen informieren Sie zuerst?','Wie dokumentieren Sie den Vorfall?','Wie prüfen Sie die Wirksamkeit der Maßnahmen?']
]
function tcSetup(){
 if(!tutorValid())tutorAuth=null
 dialog('German AI tutor',`<section id="tcSetup">${group(select('Starting level','tcLevel',tcLevels,find('deChoice').level||'A2'),select('Scenario','tcTopic',Object.keys(tutorTopics)))}
 <div class="tcCoach"><b id="deRoute">Checking free practice options…</b><p>Speak or type. Automatic mode sends your last three exchanges to Cloudflare when available. Dictation may use your browser’s speech provider. Avoid private details.</p>
 ${btn('tcHybrid','Start conversation','primary')}</div>
 ${check('tcAdapt','Adjust difficulty as I practice',true)}
 ${check('tcCards','Save mistakes and corrections as private flashcards',true)}
 <small>Practice totals and error types sync with your account. AI can make mistakes. Text feedback cannot assess your accent.</small>
 <details><summary>Device options & privacy</summary>
 <p>Automatic mode falls back to ready browser AI or guided practice. Guided mode uses prepared questions and a small set of grammar rules. It works without an AI account.</p>
 ${btn('tcGuided','Guided only','soft')}
 <div id="tcNative"></div>
 ${globalThis.navigator?.gpu?'<p>Optional Qwen3 download from Hugging Face and jsDelivr. About 570 MB plus runtime files, fast GPU and free memory required. Replies stay on this device. Coaching uses basic rules.</p>'+check('tcGPU','Allow Qwen3 download as a fallback this session',false)+btn('tcQwen','Try Qwen3 on device','outline'):''}
 </details>${tcProgress()}
 <details><summary>Optional OpenRouter audio</summary><p>For approximate sound feedback, connect your own free account. Sending a clip shares it and recent turns with OpenRouter and its provider.</p>${tutorValid()?strip(btn('tcOnline','Start with audio feedback','soft'),btn('tcForget','Disconnect','link')):btn('tcConnect','Connect OpenRouter','outline')}</details></section>`)
 const el=$('#deRoute'),native=$('#tcNative')
 if(file)el.textContent='Device practice'
 else communityAPI('germanStatus').then(x=>el.textContent=x.ready?'Gemma 4 · shared free allowance':'Cloud setup pending · device or guided practice').catch(()=>el.textContent='Cloud offline · device or guided practice')
 tcNativeReady().then(ok=>{if(ok)native.innerHTML=btn('tcLocal','Browser AI only','outline')})
 modal.scrollTop=0
}
async function tcNativeReady(){
 try{return await window.LanguageModel?.availability({expectedOutputs:[{type:'text',languages:['de']}]})==='available'}catch{return false}
}
function tcProgress(){
 const days=lastDays(7),stats=all('deSpeech').filter(d=>days.includes(d.date)),count=k=>sum(stats,d=>d[k]||0)
 const patterns=tcIssues.map(k=>[k,count(k)]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1])
 const high=Math.max(1,...stats.map(d=>d.turns))
 return `<details class="tcStats"><summary>Last 7 days · ${count('spoken')} spoken · ${count('turns')} attempts</summary>
 <div class="tcBars">${days.map(d=>{const n=find('deSpeech'+d).turns||0;return `<div>${n}<i style="height:${Math.max(3,46*n/high)}px"></i>${d.slice(-2)}</div>`}).join('')}</div>
 <p>${count('matches')} model answers matched · ${count('cards')} cards created</p><b>What to review</b>
 ${patterns.length?patterns.map(([k,n])=>listRow(k,n+' corrections')).join(''):blank('No error patterns recorded yet.')}</details>`
}
function tcSave(spoken,issue='',pair=null,matched=false){
 const id='deSpeech'+day(),d={kind:'deSpeech',date:day(),id,...find(id)},inc=k=>d[k]=(d[k]||0)+1
 inc('turns');if(spoken)inc('spoken');if(matched)inc('matches')
 if(tcIssues.includes(issue))inc(issue)
 if(pair){
  const [a,b]=pair.map(x=>x.replace(/\s+/g,' ').replace(/[{}]/g,'').trim())
  const line='Korrigiere · '+a+'\t'+b
  const decks=all('note').filter(n=>n.coachDeck)
  if(a&&b&&a!==b&&!decks.some(n=>n.body.split('\n').includes(line))){
   const note=decks.find(n=>n.body.length<5900&&n.body.split('\n').length<36)||{id:uid(),kind:'note',name:'German · Speaking corrections '+(decks.length+1),cat:'German',coachDeck:true}
   inc('cards');change(d,{...note,body:(note.body?note.body+'\n':'')+line});return true
  }
 }
 change(d);return false
}
const tcNorm=x=>x.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
function tcRules(t,text){
 const path=tcPaths[Object.keys(tutorTopics).indexOf(t.topic)]||tcPaths[0]
 const rules=[
 [/\bich bist\b/i,'ich bin','verbs','Use bin with ich.'],
 [/\bich habe gegangen\b/i,'ich bin gegangen','verbs','Gehen takes sein in the perfect tense.'],
 [/\bich gehen\b/i,'ich gehe','verbs','The first-person form of gehen is gehe.'],
 [/\bich arbeiten\b/i,'ich arbeite','verbs','Use arbeite after ich.'],
 [/\bich habe ein Hund\b/i,'ich habe einen Hund','cases','A masculine direct object takes einen.'],
 [/\bmit meine(m?) Freunde(?:n)?\b/i,'mit meinen Freunden','cases','Mit takes the dative. Use meinen Freunden for the plural.'],
 [/\bich bin (\d+) Jahre$/i,'ich bin $1 Jahre alt','vocabulary','Add alt when giving your age.'],
 [/\bheute ich (gehe|arbeite|lerne|habe|bin)\b/i,'heute $1 ich','order','Keep the conjugated verb in second position after heute.']
 ]
 const rule=rules.find(([re])=>re.test(text))
 let correction=rule?text.replace(rule[0],rule[1]):''
 if(correction)correction=correction[0].toUpperCase()+correction.slice(1)
 const reply=/(noch einmal|nicht verstanden|wiederholen)/i.test(text)?t.turns.at(-1).content:path[t.step++%path.length]
 const natural=correction?'':(/ich will\b/i.test(text)?text.replace(/ich will\b/i,'Ich möchte'):'')
 return {reply,correction,issue:rule?.[2]||'none',grammar:rule?.[3]||'No matching rule. This is not a full grammar check.',natural,why:!correction&&natural?'Möchte softens a request.':'',pronunciation:'Listen to the question, then repeat it in short phrases. Stress the important nouns and verbs.'}
}
function tcQwenReply(t,history,text){
 return new Promise((resolve,reject)=>{
  const w=t.worker??=new Worker('/de-local.js',{type:'module'})
  const stop=()=>{clearTimeout(timer);w.terminate();t.worker=null;reject(Error())}
  const timer=setTimeout(stop,150000)
  t.stopWorker=stop
  w.onerror=stop
  w.onmessage=e=>{
   if(e.data.progress!=null){if(!t.closed)t.status.textContent='Downloading Qwen3 · '+e.data.progress+'%';return}
   if(!e.data.reply)return stop()
   clearTimeout(timer);t.stopWorker=null;resolve(e.data.reply)
  }
  w.postMessage([{role:'system',content:`German ${t.level} conversation. Scenario ${t.topic}. Reply only in German in one short sentence and ask a relevant question. /no_think`},...history.slice(-3),{role:'user',content:text+' /no_think'}])
 })
}
async function tcHybridReply(t,text,history,signal){
 let reason=''
 if(t.mode==='tcHybrid'&&!file){
  try{
   const r=await communityAPI('germanTurn',{topic:t.topic,level:t.level,target:(t.target||'').slice(0,450),turns:[...history.slice(-5).map(x=>x.content.slice(0,800)),text]})
   tcSetQuota(t,r.quota)
   if(r.coach){t.route='Gemma 4';return r.coach}
   reason=({setup:'Cloud setup pending',limit:'Free limit reached',config:'Cloud configuration needs attention'})[r.fallback]||'Cloud busy'
  }catch{reason='Cloud unavailable'}
 }
 if(t.closed)throw Error()
 const fallback=tcRules(t,text)
 if(['tcLocal','tcHybrid'].includes(t.mode)&&await tcNativeReady()){
  try{
   t.model=await LanguageModel.create({signal,expectedOutputs:[{type:'text',languages:['de']}]})
   const result=await t.model.prompt(tutorPrompt(t,false)+'\nConversation: '+JSON.stringify([...history.slice(-3),{role:'user',content:text}]),{signal})
   const c=JSON.parse(result.slice(result.indexOf('{'),result.lastIndexOf('}')+1))
   if(['reply','correction','grammar','natural','pronunciation'].every(k=>typeof c[k]==='string'&&c[k].trim())){
    t.route=reason?reason+' · Browser AI':'Browser AI';return {...c,why:typeof c.why==='string'?c.why:''}
   }
  }catch{}finally{t.model?.destroy();t.model=null}
 }
 if(!t.closed&&t.gpu){
  try{
   t.status.textContent='Opening Qwen3 on this device…'
   fallback.reply=await tcQwenReply(t,history,text)
   t.route=(reason?reason+' · ':'')+'Qwen3 · basic rules';return fallback
  }catch{reason='Device model unavailable';t.gpu=false}
 }
 t.route=(reason?reason+' · ':'')+'Guided practice'
 return fallback
}
