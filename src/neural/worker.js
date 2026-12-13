// Piper de_DE-thorsten-medium, local inference. No text leaves the worker.
const assets={"voice":"https://huggingface.co/rhasspy/piper-voices/resolve/main/de/de_DE/thorsten/medium/de_DE-thorsten-medium.onnx","simd":"https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/ort-wasm-simd.wasm","ph":"https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.wasm","data":"https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize.data"}
const hashes={voice:'/ScOs9Hr+R12P4oPlJsbG+vf766hjDqvhXfdNFNuBk8=',ph:'t3fNEHqR0rzGoepG8sJqZip0BzlP6EWJGYrqqD3XqdY=',simd:'9TO18heQVj11VsYRw4NaxlhI7jJtomiarFTtfZzIxqQ=',data:'KfECXrI6W1wZLNFKbvvORQlAL/JlQFBy7m99Ggm3j4w='}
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
 while(true){
 const {done,value}=await reader.read()
 if(done)break
 loaded+=value.length;pieces.push(value)
 self.postMessage({progress:Math.min(99,Math.floor(loaded/924536))})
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
 module.callMain(['-l','de','--input',JSON.stringify([{text}]),'--espeak_data','/espeak-ng-data'])
 if(!ids.length)throw Error('No phonemes')
 const result=await session.run({input:new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[1,ids.length]),input_lengths:new ort.Tensor('int64',BigInt64Array.of(BigInt(ids.length)),[1]),scales:new ort.Tensor('float32',Float32Array.of(.5,slow?1.17:1.05,.333),[3])})
 return result.output.data
}
self.onmessage=async({data})=>{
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

