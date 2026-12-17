function connect(){
 const root=document.documentElement
 function report(state){
  if(state)root.dataset.blockerStatus=state
 }
 function update(){
  if(!chrome.runtime?.id||!root.dataset.focusClock)return
  const [until,revision]=root.dataset.focusClock.split(',').map(Number)
  chrome.runtime.sendMessage({type:'timer',until,revision}).then(report).catch(()=>report('Reload to reconnect'))
 }
 new MutationObserver(update).observe(root,{attributes:true,attributeFilter:['data-focus-clock']})
 chrome.storage.onChanged.addListener((changes,area)=>{
  if(area==='local'&&changes.status)report(changes.status.newValue)
 })
 window.addEventListener('pageshow',update)
 update()
}
if(document.documentElement)connect()
else document.addEventListener('DOMContentLoaded',connect,{once:true})
