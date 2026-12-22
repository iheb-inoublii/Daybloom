let generator
self.onmessage=async({data})=>{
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
