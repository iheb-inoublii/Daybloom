const thorsten={name:'Thorsten · Natural',voiceURI:'daybloom:thorsten',lang:'de-DE',localService:true}
// Give existing and new accounts the same default, with separate overrides on shared devices.
const voicePreference=()=> 'daybloom.germanVoice.v2.'+account
function preferredGerman(voices){
 const key=localStorage[voicePreference()]
 return key===builtinGerman.voiceURI?builtinGerman:voices.find(v=>voiceKey(v)===key)||thorsten
}
let neuralWorker,neuralIdle,neuralWait,neuralProgress=-1
function voiceStatus(message){
 const box=modal.open?$('#voiceState')||$('#wordHint'):$('#voiceProgress')
 if(box)box.textContent=message
 else if(message)toast(message)
}
function releaseVoice(){
 clearTimeout(neuralWait);clearTimeout(neuralIdle)
 neuralWorker?.terminate();neuralWorker=null;neuralProgress=-1
}
function naturalSpeak(word,ticket){
 sound()
 const rate=Number(modal.open&&modal.querySelector('[name=pace]')?.value||localStorage.voicePace||1)
 const fallback=()=>{
 if(ticket!==speechTicket)return
 releaseVoice()
 voiceStatus('Thorsten is unavailable. Playing the lightweight German voice.')
 builtInSpeak(word,ticket)
 }
 try{
 if(!localTimer||word.length>200)return fallback()
 if(!neuralWorker){
 neuralWorker=new Worker('/thorsten-1.js')
 voiceStatus('Preparing Thorsten…')
 }
 clearTimeout(neuralIdle)
 neuralWait=setTimeout(fallback,180000)
 neuralWorker.onerror=fallback
 neuralWorker.onmessage=async({data})=>{
 if(ticket!==speechTicket)return
 if(data.error)return fallback()
 if(data.progress!=null){
 if(neuralProgress!==data.progress)voiceStatus(data.progress===100?'Starting voice…':'Loading Thorsten · '+data.progress+'%')
 neuralProgress=data.progress;return
 }
 if(data.ticket!==ticket)return
 clearTimeout(neuralWait)
 neuralIdle=setTimeout(releaseVoice,180000)
 try{
 const buffer=localTimer.createBuffer(1,data.samples.length,22050)
 buffer.copyToChannel(data.samples,0)
 if(localTimer.state==='suspended')await localTimer.resume()
 if(ticket!==speechTicket)return
 const source=localTimer.createBufferSource()
 source.buffer=buffer
 source.connect(localTimer.destination)
 source.onended=()=>{if(speechSource===source)speechSource=null;source.disconnect();if(typeof memoVoiceEnd==="function")memoVoiceEnd(ticket)}
 speechSource=source;source.start();voiceStatus('Thorsten · Ready')
 }catch{fallback()}
 }
 neuralWorker.postMessage({ticket,slow:rate===.9,word:word.trim().normalize('NFC').replaceAll('[[','')})
 }catch{fallback()}
}
function chooseGerman(){
 voiceChoices=[thorsten,...germanVoices(),builtinGerman]
 const current=voiceKey(preferredGerman(voiceChoices))
 const choices=voiceChoices.map((v,i)=>'<option value="'+i+'" '+(voiceKey(v)===current?'selected':'')+'>'+esc(v.name+' · '+v.lang)+'</option>').join('')
 const controls='<label>Pronunciation<select name="voice">'+choices+'</select></label><div id="naturalDetails"><label>Thorsten speed<select name="pace"><option value="1">Normal</option><option value="0.9" '+(localStorage.voicePace==='0.9'?'selected':'')+'>Slow · 90%</option></select></label><p>Thorsten reads on this device. The first use downloads about 93 MB from Hugging Face and jsDelivr. Your browser can reuse the files while cached. Your words stay on this device.</p></div>'
 dialog('German voice',controls+strip(tool('PreviewVoice','volume-2','Play sample'))+'<small id="voiceState" role="status"></small><p>For a smaller download, select Daybloom German.</p><small><a target="_blank" rel="noopener noreferrer" href="https://huggingface.co/rhasspy/piper-voices/blob/main/de/de_DE/thorsten/medium/MODEL_CARD">Piper · Thorsten</a> · <a href="/german-v1.js" download>meSpeak source & license</a></small>',v=>{
 localStorage[voicePreference()]=voiceKey(voiceChoices[+v.voice]);localStorage.voicePace=v.pace
 toast('German voice saved on this device')
 },'Use voice')
 const picker=modal.querySelector('[name=voice]')
 const update=()=>{$('#naturalDetails').hidden=picker.value!=='0';$('#voiceState').textContent=''}
 picker.onchange=()=>{speechTicket++;stopGerman();update()}
 update()
}

