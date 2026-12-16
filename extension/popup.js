const box=document.querySelector('textarea'),auto=document.querySelector('#auto'),notice=document.querySelector('p')
async function load(initial){
 const s=await chrome.storage.local.get(null)
 if(initial){box.value=(s.domains||[]).join('\n');auto.checked=s.auto!==false}
 notice.textContent=(s.status||'Ready')+(s.until>Date.now()?' · until '+new Date(s.until).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'')
}
load(true)
chrome.storage.onChanged.addListener(()=>load(false))
for(const button of document.querySelectorAll('button'))button.onclick=async()=>{
 const domains=box.value.toLowerCase().split(/\s+/).filter(Boolean)
 const result=await chrome.runtime.sendMessage({type:button.id,domains,auto:auto.checked})
 if(result?.startsWith('Error'))notice.textContent=result
 else {await load(false);if(button.id==='save')notice.textContent='Saved · '+notice.textContent}
}
