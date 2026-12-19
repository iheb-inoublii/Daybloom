function morningImage(item){
 const urls=Array.from(item.matchAll(/<(?:media:thumbnail|media:content|enclosure)\b[^>]*?\burl=["']([^"']+)["']/gi),m=>m[1].replace(/&amp;/g,'&'))
 return urls.filter(u=>/^https:\/\/(?:ichef\.bbci\.co\.uk|i\.guim\.co\.uk|cdn\.arstechnica\.net|blogger\.googleusercontent\.com)\//.test(u)&&u.length<2000).at(-1)||''
}
const morningRegions=new Map()
async function morningCountry(code){
 const old=morningRegions.get(code)
 if(old&&Date.now()-old.at<900000)return old.rows
 try{
  const name=new Intl.DisplayNames('en',{type:'region',fallback:'none'}).of(code)
  if(!name)return []
  const url='https://news.google.com/rss/search?q='+encodeURIComponent('"'+name+'" when:3d')+'&hl=en-US&gl=US&ceid=US:en'
  const r=await fetch(url,{signal:AbortSignal.timeout(6500)})
  if(!r.ok)return old?.rows||[]
  const rows=(await r.text()).split(/<item[ >]/i).slice(1,16).flatMap(s=>{
   const f=t=>(s.match(new RegExp('<'+t+'(?: [^>]*)?>([^<]*)</'+t+'>','i'))?.[1]||'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").trim()
   const link=f('link'),at=Date.parse(f('pubDate')),source=f('source')||'Google News',title=f('title').split(' - '+source)[0]
   return /^https:\/\/news\.google\.com\/rss\/articles\//.test(link)&&at&&title?[{link,at,title,source,topic:name,region:code}]:[]
  })
  morningRegions.set(code,{at:Date.now(),rows})
  if(morningRegions.size>40)morningRegions.delete(morningRegions.keys().next().value)
  return rows
 }catch{return old?.rows||[]}
}
async function morningFeeds(req){
 const b=req.method==='POST'?await req.json().catch(()=>null):null
 const codes=Array.isArray(b?.regions)?[...new Set(b.regions.filter(x=>typeof x==='string'&&/^[A-Z]{2}$/.test(x)))].slice(0,4):[]
 const [main,...local]=await Promise.all([hubFeeds().then(r=>r.json()),...codes.map(morningCountry)])
 const seen=new Set()
 const articles=[...main.articles,...local.flat()].filter(x=>{
  const id=x.title.toLowerCase().replace(/\W/g,'')||x.link
  if(seen.has(id))return false
  seen.add(id);return true
 }).sort((a,b)=>b.at-a.at)
 return json({articles,time:main.time||(articles.length?Date.now():0)})
}
