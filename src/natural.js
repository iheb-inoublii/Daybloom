const thorsten={name:'Thorsten · Natural',voiceURI:'daybloom:thorsten',lang:'de-DE',localService:true}
// Give existing and new accounts the same default, with separate overrides on shared devices.
const voicePreference=()=> 'daybloom.germanVoice.v2.'+account
function preferredGerman(voices){
 const key=localStorage[voicePreference()]
 return key===builtinGerman.voiceURI?builtinGerman:voices.find(v=>voiceKey(v)===key)||thorsten
}
const readingModels={en:'LJ Speech',fr:'SIWIS',de:'Thorsten'}
let activeModel
const readingRetryAt={}
const readingAvailable=lang=>['fr','en'].includes(lang)&&localStorage['readingVoice.'+lang]!=='device'
function readingDetails(lang){
 const code=memoLanguages[lang].slice(0,2)
 if(!['en','fr'].includes(code))return ''
 const model=readingModels[code]
 const path=code==='fr'?'fr/fr_FR/siwis':'en/en_US/ljspeech'
 const credit='<a target="_blank" rel="noopener noreferrer" href="https://huggingface.co/rhasspy/piper-voices/blob/375a0fe641dea077c2a47b4e9a056d6da521eed3/'+path+'/medium/MODEL_CARD">Piper · '+model+'</a>'+(code==='fr'?' · <a target="_blank" rel="noopener noreferrer" href="https://creativecommons.org/licenses/by/4.0/">SIWIS dataset · CC BY 4.0</a>':'')
 return '<details><summary>Voice · '+model+' or device</summary><label>Playback<select id="readingVoice"><option value="natural">'+model+' · '+(code==='fr'?'France':'United States')+'</option><option value="device" '+(!readingAvailable(code)?'selected':'')+'>Device voice</option></select></label><small>The neural voice runs here. First play downloads up to 93 MB from Hugging Face and jsDelivr. Cached files can be reused. Device voices may use online services.<br>'+credit+'</small></details>'
}
document.addEventListener('change',e=>{
 if(e.target.id!=='readingVoice'||!memoSession)return
 const code=memoLanguages[memoSession.x.lang].slice(0,2)
 localStorage['readingVoice.'+code]=e.target.value
 delete readingRetryAt[code]
 if(memoSession.loop){clearTimeout(memoSession.loop.timer);memoSession.loop=null;speechTicket++;stopGerman()}
 memoStatus('Voice saved · Tap play to listen')
})
let neuralWorker,neuralIdle,neuralWait,neuralProgress=-1
function voiceStatus(message){
 const box=modal.open?$('#voiceState')||$('#wordHint')||$('#lwStatus'):$('#lwStatus')||$('#voiceProgress')
 if(box)box.textContent=message
 else if(message)toast(message)
}
function releaseVoice(){
 clearTimeout(neuralWait);clearTimeout(neuralIdle)
 neuralWorker?.terminate();neuralWorker=null;neuralProgress=-1
}
function naturalSpeak(word,ticket,lang='de',device){
 const name=readingModels[lang]
 if(device&&readingRetryAt[lang]>Date.now()){voiceStatus('Using device voice');return device()}
 if(activeModel!==lang){releaseVoice();activeModel=lang}
 sound()
 const rate=lang==='de'?Number(modal.open&&modal.querySelector('[name=pace]')?.value||localStorage.voicePace||1):1
 const fallback=()=>{
 if(ticket!==speechTicket)return
 releaseVoice()
 if(device){readingRetryAt[lang]=Date.now()+60000;voiceStatus(name+' unavailable · Using device voice');return device()}
 voiceStatus('Thorsten is unavailable. Playing the lightweight German voice.')
 builtInSpeak(word,ticket)
 }
 try{
 if(!localTimer||word.length>200)return fallback()
 if(!neuralWorker){
 neuralWorker=new Worker('/thorsten-1.js?v=2&voice='+lang)
 voiceStatus('Preparing '+name+'…')
 }
 clearTimeout(neuralIdle)
 neuralWait=setTimeout(fallback,180000)
 neuralWorker.onerror=fallback
 neuralWorker.onmessage=async({data})=>{
 if(ticket!==speechTicket)return
 if(data.error)return fallback()
 if(data.progress!=null){
 if(neuralProgress!==data.progress&&(data.progress%10===0||$('#voiceState')||$('#lwStatus')))voiceStatus(data.progress===100?'Starting voice…':'Loading '+name+' · '+data.progress+'%')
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
 speechSource=source;source.start();voiceStatus(name+' · Ready')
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

