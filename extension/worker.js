const site='https://daybloom-study-2v7k.ihebihebiheb.chatgpt.site'
const defaults={domains:['instagram.com','youtube.com','tiktok.com','reddit.com'],auto:true,focus:0,manual:0,skip:0,revision:0}
let queue=Promise.resolve()
function enqueue(msg){
 const result=queue.then(()=>apply(msg))
 queue=result.catch(()=>{})
 return result
}
async function apply(msg){
 const s=await chrome.storage.local.get(defaults)
 const now=Date.now()
 if(msg.type==='timer'){
  if(!Number.isSafeInteger(msg.until)||msg.until<0||msg.until>now+26*60000||
     !Number.isSafeInteger(msg.revision)||msg.revision<s.revision||msg.revision>now+60000)return (await chrome.storage.local.get('status')).status
  if(msg.until!==s.focus||msg.revision!==s.revision){
   if(s.auto&&(msg.until||s.focus))s.manual=0
   s.skip=0
  }
  s.focus=msg.until
  s.revision=msg.revision
 }
 if(msg.type==='save'||msg.type==='manual'){
  const domains=[...new Set(msg.domains)]
  if(!domains.length||domains.some(d=>!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(d)||new URL(site).hostname.endsWith('.'+d)||new URL(site).hostname===d))throw Error('Use domains like youtube.com. Keep Daybloom accessible.')
  s.domains=domains
  s.auto=msg.auto
  s.skip=0
  if(msg.type==='manual')s.manual=now+1500000
 }
 if(msg.type==='stop'){s.manual=0;s.skip=s.focus}
 const active=s.auto&&s.focus>now&&s.skip!==s.focus
 const until=active?s.focus:s.manual>now?s.manual:0
 const status=active?'Blocking during focus':until?'Manual block active':s.skip>now?'Skipped this session':s.auto?'Auto-block ready':'Auto-block off'
 if(until)await chrome.alarms.create('finish',{when:until})
 const rule={id:1,priority:1,action:{type:'block'},condition:{requestDomains:s.domains,resourceTypes:['main_frame']}}
 await chrome.declarativeNetRequest.updateSessionRules({removeRuleIds:[1],addRules:until?[rule]:[]})
 await chrome.storage.local.set({...s,status,until})
 if(!until)await chrome.alarms.clear('finish')
 return status
}
chrome.runtime.onMessage.addListener((msg,sender,respond)=>{
 if(msg.type==='timer'?(sender.origin!==site||sender.frameId!==0):sender.url!==chrome.runtime.getURL('popup.html'))return
 enqueue(msg).then(respond).catch(e=>respond('Error · '+e.message))
 return true
})
chrome.alarms.onAlarm.addListener(a=>{if(a.name==='finish')enqueue({})})
chrome.runtime.onStartup.addListener(()=>enqueue({}))
chrome.runtime.onInstalled.addListener(()=>enqueue({}))
