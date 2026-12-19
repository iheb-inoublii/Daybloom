const builtinGerman={name:'Daybloom German',voiceURI:'daybloom:de',lang:'de-DE',localService:true}
let speechWorker,speechSource,speechTimeout
function stopGerman(){
 clearTimeout(speechTimeout)
 if(typeof naturalSpeak==='function'){clearTimeout(neuralWait);if(neuralWorker)neuralIdle=setTimeout(releaseVoice,180000)}
 if(speechSource){try{speechSource.stop()}catch{}speechSource=null}
 window.speechSynthesis?.cancel()
}
function builtInSpeak(word,ticket){
 if(ticket!==speechTicket)return
 sound()
 const failed=()=>{
 if(ticket!==speechTicket)return
 clearTimeout(speechTimeout)
 speechWorker?.terminate();speechWorker=null
 if(typeof memoVoiceEnd==='function')memoVoiceEnd(ticket,true)
 toast('Could not play audio. Check your connection and tap Play again.')
 }
 try{
 if(!localTimer)return failed()
 if(!speechWorker){
 speechWorker=new Worker('/german-v1.js')
 voiceStatus('Loading German voice…')
 }
 speechWorker.onerror=failed
 speechWorker.onmessage=async({data})=>{
 if(data.ticket!==speechTicket||data.ticket!==ticket)return
 clearTimeout(speechTimeout)
 if(data.error)return failed()
 try{
 const buffer=await localTimer.decodeAudioData(data.wav)
 if(ticket!==speechTicket)return
 if(localTimer.state==='suspended')await localTimer.resume()
 if(ticket!==speechTicket)return
 const source=localTimer.createBufferSource()
 source.buffer=buffer;source.connect(localTimer.destination)
 source.onended=()=>{if(speechSource===source)speechSource=null;source.disconnect();if(typeof memoVoiceEnd==="function")memoVoiceEnd(ticket)}
 speechSource=source;source.start();if($('#voiceState'))voiceStatus('Daybloom German · Ready')
 }catch{failed()}
 }
 speechTimeout=setTimeout(failed,25000)
 speechWorker.postMessage({ticket,word:String(word).slice(0,500).replaceAll('[[','')})
 }catch{failed()}
}
function speakWord(word,chosen){
 const ticket=++speechTicket
 stopGerman()
 const voice=chosen||preferredGerman(germanVoices())
 if(voice===thorsten)return naturalSpeak(word,ticket)
 if(voice===builtinGerman)return builtInSpeak(word,ticket)
 try{
 const u=new SpeechSynthesisUtterance(word)
 u.onend=()=>{if(typeof memoVoiceEnd==='function')memoVoiceEnd(ticket)}
 u.voice=voice;u.lang=voice.lang.replace('_','-');u.rate=.83
 u.onerror=e=>{if(!['interrupted','canceled'].includes(e.error))builtInSpeak(word,ticket)}
 if($('#voiceState'))voiceStatus(voice.name+' · Ready')
 window.speechSynthesis.speak(u)
 }catch{builtInSpeak(word,ticket)}
}

