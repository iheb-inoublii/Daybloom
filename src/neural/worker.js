// Piper medium voices, local inference. No text leaves the worker.
const assets={"voice":"https://huggingface.co/rhasspy/piper-voices/resolve/main/de/de_DE/thorsten/medium/de_DE-thorsten-medium.onnx","simd":"https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/ort-wasm-simd.wasm","ph":"https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.wasm","data":"https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.data"}
const hashes={voice:'/ScOs9Hr+R12P4oPlJsbG+vf766hjDqvhXfdNFNuBk8=',ph:'t3fNEHqR0rzGoepG8sJqZip0BzlP6EWJGYrqqD3XqdY=',simd:'9TO18heQVj11VsYRw4NaxlhI7jJtomiarFTtfZzIxqQ=',data:'KfECXrI6W1wZLNFKbvvORQlAL/JlQFBy7m99Ggm3j4w='}
// Use a single model per worker to limit memory on phones. Pin the
// phoneme table and 22.05 kHz models to the classic Piper release.
const language=new URLSearchParams(location.search).get('voice')
const base='https://huggingface.co/rhasspy/piper-voices/resolve/375a0fe641dea077c2a47b4e9a056d6da521eed3/'
if(language==='fr'){
 assets.voice=base+'fr/fr_FR/siwis/medium/fr_FR-siwis-medium.onnx'
 hashes.voice='ZB0asJfaK4ESjAdoEO2wUrOF3syL4zgYFIAqZKc7r5k='
}else if(language==='en'){
 assets.voice=base+'en/en_US/ljspeech/medium/en_US-ljspeech-medium.onnx'
 hashes.voice='b1KnUeI0mr56dnNesJ3Bh1KYx36iNC/9L+95/4G4fyI='
}
let loaded=0,engine,pending,working=false
async function asset(id){
 const cache=await self.caches?.open('daybloom-de-1').catch(()=>null)
 const url=assets[id],saved=await cache?.match(url)
 let bytes
 if(saved){bytes=await saved.arrayBuffer();loaded+=bytes.byteLength}
 else{
 const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer'})
 if(!response.ok)throw Error('Voice download unavailable')
 const reader=response.body.getReader(),pieces=[]
 let previous=-1
 while(true){
 const {done,value}=await reader.read()
 if(done)break
 loaded+=value.length;pieces.push(value)
 const progress=Math.min(99,Math.floor(loaded/(id==='asr'||self.location?.search==='?practice=1'?1325166:924536)))
 if(previous!==progress){previous=progress;self.postMessage({progress})}
 }
 bytes=await new Blob(pieces).arrayBuffer()
 }
 const digest=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))))
 if(digest!==hashes[id]){await cache?.delete(url);throw Error('Voice data changed')}
 if(!saved&&cache)await cache.put(url,new Response(bytes)).catch(()=>{})
 return bytes
}
async function load(){
 const [model,wasm,ph,data]=await Promise.all(['voice','simd','ph','data'].map(asset))
 self.postMessage({progress:100})
 ort.env.wasm.numThreads=1;ort.env.wasm.simd=true;ort.env.wasm.proxy=false
 const path=URL.createObjectURL(new Blob([wasm],{type:'application/wasm'}))
 ort.env.wasm.wasmPaths={'ort-wasm-simd.wasm':path}
 try{
 const session=await ort.InferenceSession.create(model,{executionProviders:['wasm'],enableCpuMemArena:false})
 return {session,ph,data}
 }finally{URL.revokeObjectURL(path)}
}
async function pronounce({session,ph,data},text,slow){
 const ids=[]
 const module=await createPiperPhonemize({wasmBinary:new Uint8Array(ph),getPreloadedPackage:()=>data,print:line=>{if(line.startsWith('{'))ids.push(...JSON.parse(line).phoneme_ids)}})
 module.callMain(['-l',language==='fr'?'fr':language==='en'?'en-us':'de','--input',JSON.stringify([{text}]),'--espeak_data','/espeak-ng-data'])
 if(!ids.length)throw Error('No phonemes')
 const german=language==='de'
 const result=await session.run({input:new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[1,ids.length]),input_lengths:new ort.Tensor('int64',BigInt64Array.of(BigInt(ids.length)),[1]),scales:new ort.Tensor('float32',Float32Array.of(german ? .5 : .667, slow ? 1.17 : german ? 1.05 : 1, german ? .333 : .8),[3])})
 return result.output.data
}
// German CTC model by Oliver Guhr, MIT. ONNX int8 export by Rafaelmstori.
// https://huggingface.co/Rafaelmstori/wav2vec2-base-german-cv9-onnx
assets.asr='https://huggingface.co/Rafaelmstori/wav2vec2-base-german-cv9-onnx/resolve/23ac47b38595eaeb208415b66c0788bbaaa529c9/model_quantized.onnx'
hashes.asr='W7s62pIzsXHF/MQLk6CkqvbXoM7NqpwcgL6FY3HZGVE='
let practiceEngine
async function openPractice(){
 const [model,wasm]=await Promise.all(['asr','simd'].map(asset))
 ort.env.wasm.numThreads=1;ort.env.wasm.simd=true;ort.env.wasm.proxy=false
 const path=URL.createObjectURL(new Blob([wasm],{type:'application/wasm'}))
 ort.env.wasm.wasmPaths={'ort-wasm-simd.wasm':path}
 try{return await ort.InferenceSession.create(model,{executionProviders:['wasm'],enableCpuMemArena:false})}
 finally{URL.revokeObjectURL(path)}
}
async function transcribe(samples){
 const n=samples.length
 if(n<4000||n>192000)return ''
 let mean=0,power=0
 for(const x of samples){mean+=x;power+=x*x}
 mean/=n
 const rms=Math.sqrt(Math.max(0,power/n-mean*mean))
 if(rms<.0005)return ''
 for(let i=0;i<n;i++)samples[i]=(samples[i]-mean)/rms
 const out=await practiceEngine.run({input_values:new ort.Tensor('float32',samples,[1,n])})
 const logits=out.logits||Object.values(out)[0],width=logits.dims[2],labels=' abcdefghijklmnopqrstuvwxyzßäöü'
 let prev=-1,text=''
 for(let i=0;i<logits.data.length;i+=width){
  let k=0
  for(let j=1;j<width;j++)if(logits.data[i+j]>logits.data[i+k])k=j
  if(k!==prev&&k<labels.length)text+=labels[k]
  prev=k
 }
 return text.trim().replace(/ +/g,' ')
}
async function practiceMessage({samples}){
 try{
  practiceEngine??=await openPractice()
  if(!samples)self.postMessage({ready:true})
  else self.postMessage({text:await transcribe(samples)})
 }catch(e){self.postMessage({error:String(e.message||e).slice(0,200)})}
}
self.onmessage=async({data})=>{
 if(data.listen)return practiceMessage(data)
 pending=data
 if(working)return
 working=true
 try{
 engine??=await load()
 while(pending){
 const {ticket,word,slow}=pending;pending=null
 const samples=await pronounce(engine,word,slow)
 if(!pending)self.postMessage({ticket,samples},[samples.buffer])
 }
 }catch(e){self.postMessage({error:String(e.message||e).slice(0,200)})}
 finally{working=false}
}

