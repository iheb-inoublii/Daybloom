// Reusable phrases for the transfer task, in the same order as deCases.
const dePhrases=`Ich hätte gern …|I’d like …
Und du?|And you?
Einmal nach …, bitte.|One ticket to …, please.
Wie komme ich zu …?|How do I get to …?
Haben Sie das auch in …?|Do you have that in … too?
Passt dir …?|Does … work for you?
Ginge es auch am …?|Would … also work?
Ist … in der Miete enthalten?|Is … included in the rent?
Von welchem Gleis fährt … ab?|Which platform does … leave from?
Ich wiederhole die Nummer.|I’ll repeat the number.
Seit gestern funktioniert … nicht mehr.|Since yesterday … has stopped working.
Kann ich … nachreichen?|Can I submit … later?
Könnten Sie mir … bestätigen?|Could you confirm … for me?
Wäre es denkbar, … zu …?|Would it be possible to …?
Wenn ich Sie richtig verstehe, …|If I understand you correctly, …
Ich bin zuständig für …|I’m responsible for …
Ich habe bereits versucht, … zu …|I’ve already tried to …
Ich brauche …, damit ich … kann.|I need … so that I can …
Mir fehlt noch …|I’m still missing …
Ich hatte erwartet, dass …|I expected that …
Die größte Herausforderung war …|The biggest challenge was …
Ich würde vorschlagen, …|I’d suggest …
Für die Nutzer bedeutet das, dass …|For users this means that …
Um das zu überprüfen, würde ich …|To verify this, I would …
Wir melden uns spätestens um …|We’ll update you by … at the latest.
Das würde sich erst lohnen, wenn …|That would only be worthwhile if …
Je höher …, desto geringer …|The higher …, the lower …
Rückblickend hätten wir … müssen.|In hindsight, we should have …
Meine Schicht beginnt um …|My shift starts at …
Sie können Ihr Gepäck hier lassen.|You can leave your luggage here.
Darf ich Ihnen etwas zu trinken bringen?|May I bring you something to drink?
Bitte achten Sie darauf, dass …|Please make sure that …
Mir ist aufgefallen, dass …|I noticed that …
Ein Beispiel dafür ist …|One example of this is …
Gäbe es Spielraum bei …?|Would there be flexibility on …?
Sie haben die Wahl zwischen … und …|You have a choice between … and …
Unter der Voraussetzung, dass …|Provided that …
Wie schätzen Sie das selbst ein?|How do you see it yourself?`.split('\n').map(s=>s.split('|'))
const deOffset=practiceLines.length
for(const x of deCases)practiceLines.push(x.slice(3,6),x.slice(6,9),[x[3],x[4],x[9]])
const deProgress=i=>find('deTalk_'+i)
function deShelf(){
 const prefs=find('deChoice'),level=prefs.level||'A1',track=prefs.track||'All topics'
 const pool=deCases.map((x,i)=>i).filter(i=>(level==='All levels'||deCases[i][0]===level)&&(track==='All topics'||deCases[i][1]===track))
 const due=pool.filter(i=>deProgress(i).due<=day()).sort((a,b)=>deProgress(a).due.localeCompare(deProgress(b).due))
 const fresh=pool.filter(i=>!deProgress(i).due)
 const next=due[0]??fresh[0]??pool.slice().sort((a,b)=>deProgress(a).due.localeCompare(deProgress(b).due))[0]
 const done=all('deLog').filter(x=>x.date===day()).length
 return pane('Daily speaking', '<div class="dePick">'+select('Level','deLevel',['All levels','A1','A2','B1','B2','C1','C2'],level)+select('Topic','deTrack',['All topics','Daily life','IT jobs','Workplace'],track)+'</div>'+
 '<div class="deNext"><small>'+done+' completed today · '+due.length+' due · '+fresh.length+' new</small><h2>'+esc(deCases[next][2])+'</h2><p>Answer twice, compare with a model, then speak in your own words.</p>'+btn('deRun:'+next,due.length?'Review scenario':fresh.length?'Start practice':'Extra practice','primary')+'</div>'+
 '<details><summary>Browse scenarios · '+pool.length+'</summary>'+pool.map(i=>'<div class="deRow">'+btn('deRun:'+i,esc(deCases[i][2]),'link')+'<small>'+deCases[i][0]+' · '+(deProgress(i).due?(deProgress(i).due<=day()?'Due':'Next '+deProgress(i).due):deCases[i][1])+'</small></div>').join('')+'</details>')
}
document.addEventListener('change',e=>{
 if(!['deTrack','deLevel'].includes(e.target.name))return
 change({id:'deChoice',kind:'deChoice',level:$('[name=deLevel]').value,track:$('[name=deTrack]').value})
})
function deTurn(i){
 const n=i-deOffset,k=Math.floor(n/3),turn=n%3,x=deCases[k]
 return {k,turn,x}
}
function deSetup(s,i){
 const {turn,x,k}=deTurn(i)
 s.daily=i
 const question=modal.querySelector('.interview .question'),buttons=question.nextElementSibling
 const model=document.createElement('details')
 model.className='deModel'
 model.innerHTML='<summary>Show model answer</summary>'
 question.before(model)
 model.append(question,buttons.querySelector('[data-action^="lifeModel:"]'))
 question.querySelector('p').remove()
 model.insertAdjacentHTML('beforebegin','<p class="deGoal">'+esc(turn===2?x[9]:x[5+3*turn])+'</p>')
 if(turn===2){
  const [phrase,translation]=dePhrases[k]
  model.insertAdjacentHTML('beforebegin','<details class="deModel"><summary>Need a phrase?</summary><h3 lang="de">'+esc(phrase)+'</h3><p>'+esc(translation)+'</p>'+btn('dePhrase:'+k,'Hear phrase','soft')+'</details>')
  model.remove()
  const row=modal.querySelector('.interview .row')
  row.innerHTML='<h2>Speak without the script</h2>'
 }
 modal.querySelector('footer button[type=submit]').textContent=turn===2?'Check my response':'Compare with model'
}
function deFeedback(i,said,missing){
 const {turn,k}=deTurn(i)
 const finish=turn===2
 const [phrase,translation]=dePhrases[k]
 const coach=finish?'Did you answer the new task, add a detail and speak without reading?':
 missing.length?'Listen once, then try this part of the model again. Other answers can work too.':'You included all the model words. Try again without reading.'
 if(!finish)modal.querySelector('.deModel').open=true
 $('#heard').innerHTML='<div class="deNext"><p>'+esc(coach)+'</p>'+(finish?'':('<p lang="de">'+practiceLines[i][1].split(/(\s+)/).map(w=>missing.includes(w.toLowerCase().replace(/ß/g,'ss').replace(/[^a-zäöü]/g,''))?'<mark>'+esc(w)+'</mark>':esc(w)).join('')+'</p>'))+'<strong lang="de">'+esc(phrase)+'</strong><p>'+esc(translation)+'</p>'+strip(btn('deRetry:'+i,'Try again','outline'),finish?btn('deHard:'+k,'Needs work','soft')+btn('deGood:'+k,'Confident','primary'):btn('deRetry:'+(i+1),turn?'Free response':'Follow-up','primary'))+'</div>'
 $('#heard').scrollIntoView({block:'nearest'})
}
function deAction(a,id){
 const k=Number(id)
 if(a==='dePhrase')return playLine(dePhrases[k][0].replaceAll('…',''))
 if(a==='deRun')return dialogue(deOffset+k*3)
 if(a==='deRetry')return dialogue(k)
 if(!['deGood','deHard'].includes(a)||interviewSession?.daily!==deOffset+k*3+2)return
 const prev=deProgress(k),good=a==='deGood',today=day()
 const step=good?Math.min(4,prev.date===today&&prev.step?prev.step:(prev.step||0)+1):0
 const date=new Date();date.setDate(date.getDate()+[1,2,4,7,14][step])
 const due=day(date)
 endInterview()
 change({id:'deTalk_'+k,kind:'deTalk',step,due,date:today},{id:'deLog_'+today+'_'+k,kind:'deLog',date:today,scenario:k,good})
 dialog('Practice complete','<h2>'+esc(deCases[k][2])+'</h2><p>Next review · '+due+'</p>'+blank(good?'Next time, switch roles or change one detail.':'Try again tomorrow. Listen once, then answer without looking.')+btn('close','Back to German','primary'))
}
