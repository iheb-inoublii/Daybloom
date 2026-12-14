// Compatibility for PDF.js in browsers without the newer collection and byte helpers.
{
 const add=(target,name,value)=>{
  if(typeof target[name]!=='function')Object.defineProperty(target,name,{value,writable:true,configurable:true})
 }
 add(Uint8Array.prototype,'toHex',function(){return Array.from(this,b=>b.toString(16).padStart(2,'0')).join('')})
 add(Uint8Array,'fromBase64',s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)))
 add(Uint8Array.prototype,'toBase64',function(){
  let str=''
  for(let i=0;i<this.length;i+=8192)str+=String.fromCharCode(...this.subarray(i,i+8192))
  return btoa(str)
 })
 for(const type of [Map,WeakMap]){
  add(type.prototype,'getOrInsert',function(k,v){if(!this.has(k))this.set(k,v);return this.get(k)})
  add(type.prototype,'getOrInsertComputed',function(k,fn){if(!this.has(k))this.set(k,fn(k));return this.get(k)})
 }
 add(Math,'sumPrecise',values=>Array.from(values).reduce((a,b)=>a+b,0))
}
