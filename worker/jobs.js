// Shared, public job listings only. Preferences and tracked applications stay in personal records.
const jobBoards=[
 ['Arbeitnow','https://www.arbeitnow.com/api/job-board-api','www.arbeitnow.com'],
 ['Arbeitnow','https://www.arbeitnow.com/api/job-board-api?page=2','www.arbeitnow.com'],
 ['GitLab','https://boards-api.greenhouse.io/v1/boards/gitlab/jobs','job-boards.greenhouse.io'],
 ['Canonical','https://boards-api.greenhouse.io/v1/boards/canonical/jobs','job-boards.greenhouse.io'],
 ['Stripe','https://boards-api.greenhouse.io/v1/boards/stripe/jobs','stripe.com']
]
let jobsMemo,jobsLoading
function jobText(s,n=140){
 return String(s||'').replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g,' ').trim().slice(0,n)
}
async function fetchBoard([source,url,host]){
 const r=await fetch(url,{headers:{Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(8500),cf:{cacheEverything:true,cacheTtl:1800}})
 if(!r.ok)throw Error('Feed unavailable')
 const body=await r.json(),jobs=body.data||body.jobs
 if(!Array.isArray(jobs))throw Error('Invalid listings')
 return jobs.slice(0,1200).flatMap(x=>{
  let link
  try{link=new URL(x.absolute_url||x.url)}catch{return []}
  if(link.protocol!=='https:'||link.hostname!==host||link.username||link.password||!x.title)return []
  const location=jobText(x.location?.name||x.location)
  const types=[...(x.tags||[]),...(x.job_types||[])].slice(0,10).map(t=>jobText(t,50)).join(' · ')
  const name=jobText(x.title),company=jobText(x.company_name||source)
  const remote=!!x.remote||/\b(remote|home.based|work from home)\b/i.test(name+' '+location)
  const hybrid=/hybrid/i.test(name+' '+location+' '+types)
  const posted=x.created_at?Number(x.created_at)*1000:Date.parse(x.first_published||x.updated_at)
  return [{name,company,location,types,source,remote,hybrid,posted:posted||0,url:link.href}]
 })
}
async function jobFeed(){
 if(jobsMemo&&Date.now()-jobsMemo.checked<1800000)return jobsMemo
 if(!jobsLoading)jobsLoading=Promise.allSettled(jobBoards.map(fetchBoard)).then(results=>{
  const unique=new Map(),failed=[]
  results.forEach((result,i)=>{
   if(result.status==='rejected'){failed.push(jobBoards[i][0]);return}
   for(const job of result.value)unique.set(job.url,job)
  })
  if(!unique.size){
   if(jobsMemo)return {...jobsMemo,stale:true}
   return {jobs:[],failed,checked:0}
  }
  return jobsMemo={checked:Date.now(),failed:[...new Set(failed)],jobs:[...unique.values()].sort((a,b)=>b.posted-a.posted)}
 }).finally(()=>{jobsLoading=null})
 return jobsLoading
}
