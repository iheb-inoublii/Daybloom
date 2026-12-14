function packageFields(file){
 return new Promise((resolve,reject)=>{
 const worker=new Worker('/anki/read.js')
 const finish=(rows,error)=>{clearTimeout(timer);worker.terminate();if(error)reject(Error(error));else resolve(rows)}
 const timer=setTimeout(()=>finish(null,'Reading took too long. Export a smaller deck.'),25000)
 worker.onmessage=e=>finish(e.data.rows,e.data.error)
 worker.onerror=()=>finish(null,'Could not open this package. Try an Anki text export.')
 worker.postMessage(file)
 })
}
function splitAnki(text,choice){
 const lines=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n'),headers={}
 while(lines.length&&(!lines[0].trim()||lines[0].startsWith('#'))){
 const line=lines.shift(),pos=line.indexOf(':')
 if(pos>0)headers[line.slice(1,pos).toLowerCase().trim()]=line.slice(pos+1).trim()
 }
 const separators={tab:'\t',comma:',',semicolon:';',pipe:'|',space:' ',colon:':'}
 const wanted=choice==='Auto'?headers.separator:choice
 const sep=separators[wanted?.toLowerCase()]||(wanted?.length===1?wanted:null)||['\t',';',',','|'].find(x=>lines[0]?.includes(x))||'\t'
 const body=lines.join('\n')+'\n',rows=[]
 let quoted=false,row=[],field=''
 for(let i=0;i<body.length;i++){
 const c=body[i]
 if(c==='"'&&(quoted||!field)){
 if(quoted&&body[i+1]==='"'){field+='"';i++}else quoted=!quoted
 }else if(!quoted&&(c===sep||c==='\n')){
 row.push(field.trim());field=''
 if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[]}
 }else field+=c
 }
 if(quoted)throw Error('An input field is missing a closing quote.')
 const extra=['tags column','deck column','notetype column','guid column'].map(k=>Number(headers[k])-1)
 return {rows,available:rows[0]?.map((v,i)=>i).filter(i=>!extra.includes(i)),html:headers.html?.toLowerCase()==='true'}
}
function ankiPlain(s,html){
 let v=String(s||'').replace(/\[sound:[^\]]+\]/gi,'')
 if(html){
 v=v.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<br\s*\/?>|<\/(?:p|div|li)>/gi,' ').replace(/<[^>]*>/g,'')
 const el=document.createElement('textarea')
 el.innerHTML=v.replaceAll('<','&lt;')
 v=el.value
 }
 return v.replace(/\s+/g,' ').trim()
}
function ankiPairs(q,a){
 const re=/\{\{c(\d+)::(.*?)(?:::(.*?))?\}\}/gi
 const found=[...q.matchAll(re)]
 if(!found.length)return q&&a?[[q,a]]:[]
 return [...new Set(found.map(x=>x[1]))].map(n=>[q.replace(re,(_,i,value,hint)=>i===n?(hint?'['+hint+']':'_____'):value),found.filter(x=>x[1]===n).map(x=>x[2]).join(' · ')])
}
function ankiImport(){
 dialog('Import Anki cards','<label>Deck or text file · up to 25 MB<input id="ankiFile" type="file" accept=".apkg,.csv,.tsv,.txt"></label><label>Or paste cards<textarea id="ankiPaste" rows="4" placeholder="der Beruf&#9;profession"></textarea></label>'+
 select('Separator','separator',['Auto','Tab','Comma','Semicolon','Pipe','Colon','Space'],'Auto')+
 '<small>Imports text fields and cloze deletions. Packages use the note fields only. Media, card templates, tags and scheduling history are excluded. For mixed note types, export each type separately.</small><div role="status" id="ankiStatus"></div>',v=>{
 const input=$('#ankiFile'),file=input.files[0],state=$('#ankiStatus'),submit=input.form.querySelector('[type=submit]'),paste=$('#ankiPaste').value
 if(file?.size>25000000||paste.length>3000000){toast('Choose a smaller deck.');return false}
 if(!file&&!paste.trim()){toast('Select a file or paste cards.');return false}
 submit.disabled=true;state.textContent='Reading cards locally…'
 ;(async()=>{
 const pkg=/\.apkg$/i.test(file?.name||'')
 const result=pkg?{rows:await packageFields(file),html:true}:splitAnki(file?await file.text():paste,v.separator)
 if(!result.rows.length||result.rows.length>2000)throw Error('Choose a deck with 1 to 2,000 notes.')
 if(modal.open&&input===$('#ankiFile'))ankiPreview(result,file?.name.replace(/\.[^.]+$/,'')||'Imported cards')
 })().catch(e=>{state.textContent=e.message;submit.disabled=false})
 return false
 },'Preview cards')
}
function ankiPreview({rows,html,available},name){
 const fields=Array.from({length:Math.min(100,Math.max(...rows.map(r=>r.length)))},(_,i)=>'Field '+(i+1))
 const existing=new Set(all('note').flatMap(cards).map(c=>JSON.stringify([c.q,c.a])))
 let groups=[]
 dialog('Check imported cards',field('Deck title','name',name.slice(0,75),'text','required maxlength="75"')+category('Study')+group(select('Question','front',fields,fields[available?.[0]??0]),select('Answer','back',[...fields,'Cloze only'],fields[available?.[1]??1]||'Cloze only'))+
 check('skip','Skip first row (column headings)',/^(front|question|term)$/i.test(rows[0][0])&&/^(back|answer|definition)$/i.test(rows[0][1]))+check('html','Convert HTML to plain text',html)+
 '<div id="ankiCheck"></div>'+btn('dayCardsImport','Choose another file','link'),v=>{
 if(!groups.length)return false
 change(...groups.map((body,i)=>({kind:'note',id:uid(),cat:v.cat,name:v.name+(groups.length>1?' · '+(i+1):''),body,imported:true})))
 goto('Notes & quiz');toast('Imported '+groups.length+(groups.length===1?' note':' notes'))
 },'Import cards')
 const form=modal.querySelector('form'),preview=$('#ankiCheck')
 function paint(){
 const v=Object.fromEntries(new FormData(form)),front=fields.indexOf(v.front),back=fields.indexOf(v.back)
 const seen=new Set(existing),pairs=[]
 let duplicates=0,invalid=0
 for(const row of rows.slice(v.skip?1:0)){
 const q=ankiPlain(row[front],v.html),a=ankiPlain(row[back],v.html)
 const list=ankiPairs(q,front===back?'':a)
 if(!list.length)invalid++
 for(const [x,y] of list){
 const key=JSON.stringify([x,y])
 if(!x||!y||x.length+y.length>6999){invalid++;continue}
 if(seen.has(key)){duplicates++;continue}
 seen.add(key);pairs.push([x,y])
 }
 }
 groups=[]
 let body='',n=0
 for(const [q,a] of pairs){
 const line=q+'\t'+a
 if(body.length+line.length>=7000||n===100){groups.push(body);body='';n=0}
 body+=(n?'\n':'')+line;n++
 }
 if(body)groups.push(body)
 const tooMany=pairs.length>2000||groups.join('').length>1200000
 preview.innerHTML='<b>'+pairs.length+' cards · '+duplicates+' duplicates · '+invalid+' skipped</b><p>'+(tooMany?'Split into smaller exports.':invalid?'Check field choices. Missing text and oversized cards are skipped.':'Each line is saved as a question and a tab-separated answer.')+'</p>'+pairs.slice(0,4).map(([q,a])=>listRow(q.slice(0,240),a.slice(0,240))).join('')
 form.querySelector('[type=submit]').disabled=!groups.length||tooMany
 if(tooMany)groups=[]
 }
 form.onchange=paint;paint()
}
