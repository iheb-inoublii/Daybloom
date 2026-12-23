let generator
self.onmessage=async({data})=>{
 if(data.listen)return whisperGerman(data.samples)
 try{
  if(!generator){
   const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js')
   env.allowLocalModels=false
   env.backends.onnx.wasm.numThreads=1
   generator=await pipeline('text-generation','onnx-community/Qwen3-0.6B-ONNX',{device:'webgpu',dtype:'q4f16',progress_callback:p=>{if(p.status==='progress'&&p.total>10000000)self.postMessage({progress:Math.round(p.progress)})}})
  }
  const output=await generator(data,{max_new_tokens:105,do_sample:false})
  const reply=output[0].generated_text.at(-1).content.replace(/<think>[\s\S]*?<\/think>/g,'').trim()
  if(!reply||reply.includes('<think>'))throw Error()
  self.postMessage({reply:reply.slice(0,420)})
 }catch{self.postMessage({failed:true})}
}
let transcriber
async function whisperGerman(samples){
 try{
  if(!transcriber){
   const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js')
   env.allowLocalModels=false
   env.backends.onnx.wasm.numThreads=1
   env.backends.onnx.wasm.wasmPaths='https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/'
   const sizes=new Map()
   transcriber=await pipeline('automatic-speech-recognition','Xenova/whisper-base',{
    revision:'64da57285918e20ea79ea5c88eed7197933abaa8',device:'wasm',dtype:'q8',
    progress_callback:p=>{
     if(p.status!=='progress')return
     sizes.set(p.file,p.loaded||0)
     self.postMessage({progress:Math.min(99,Math.floor([...sizes.values()].reduce((a,b)=>a+b,0)/800000))})
    }
   })
  }
  if(!samples)return self.postMessage({ready:true})
  const result=await transcriber(samples,{language:'german',task:'transcribe',do_sample:false,max_new_tokens:96})
  const text=result.text.trim().replace(/\s+/g,' ')
  self.postMessage({text:/^(?:\[.*\]|\(.*\)|[. …]+)$/.test(text)?'':text})
 }catch{self.postMessage({error:'German speech model unavailable'})}
}
