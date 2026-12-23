const tcTracks=[
 ['Job interview',[
 ['Erzählen Sie mir etwas über sich.','Ich habe Informatik studiert und entwickle Webanwendungen.','I studied computer science and develop web applications.','Give your background, one strength and a link to this role.'],
 ['Warum möchten Sie bei uns arbeiten?','Ich möchte meine Erfahrung in Ihr internationales Team einbringen.','I would like to bring my experience to your international team.','Mention a specific product or team.'],
 ['Was sind Ihre Stärken?','Ich lerne schnell und arbeite gerne im Team.','I learn quickly and enjoy teamwork.','Support your strength with one example.'],
 ['Wann können Sie anfangen?','Ich kann nächsten Monat anfangen.','I can start next month.','Give a concrete date if you know it.'],
 ['Haben Sie noch Fragen?','Wie sieht ein typischer Arbeitstag aus?','What does a typical workday look like?','Ask about the team, onboarding or expectations.']]],
 ['IT interview',[
 ['Welches Projekt haben Sie zuletzt umgesetzt?','Ich habe eine App entwickelt, die Lernzeiten erfasst.','I built an app that tracks study time.','Describe your contribution and the impact.'],
 ['Wie gehen Sie bei der Fehlersuche vor?','Ich stelle den Fehler nach und prüfe die Protokolle.','I reproduce the bug and check the logs.','Explain the steps in order.'],
 ['Wie stellen Sie die Codequalität sicher?','Wir nutzen automatisierte Tests und prüfen Änderungen gemeinsam.','We use automated tests and review changes together.','Give one example of a bug a test caught.'],
 ['Wie haben Sie die Leistung verbessert?','Durch einen Index konnten wir die Antwortzeit halbieren.','An index helped us halve response times.','Include a measurement and how you got it.'],
 ['Wie erklären Sie technische Probleme im Team?','Ich erkläre zuerst die Auswirkungen und schlage dann eine Lösung vor.','I explain the impact first and then propose a solution.','Use plain language.']]],
 ['Cybersecurity interview',[
 ['Warum interessiert Sie IT-Sicherheit?','Ich möchte Risiken erkennen und Menschen vor Datenverlust schützen.','I want to spot risks and protect people from data loss.','Connect a personal experience to your motivation.'],
 ['Wie bewerten Sie eine Warnmeldung?','Ich prüfe die Quelle und den möglichen Schaden.','I check the source and potential damage.','Explain how you prioritize urgent issues.'],
 ['Wie melden Sie einen Vorfall?','Ich informiere das zuständige Team und dokumentiere die Fakten.','I notify the responsible team and document the facts.','Distinguish observations from assumptions.'],
 ['Wie schützen Sie vertrauliche Daten?','Wir vergeben nur die Zugriffsrechte, die wirklich nötig sind.','We grant only the access rights that are necessary.','Include a workplace example.'],
 ['Was geschieht nach einem Vorfall?','Wir besprechen die Ursachen und überprüfen unsere Maßnahmen.','We review causes and check our measures.','Describe a lesson learned.']]],
 ['Customer service',[
 ['Wie begrüßen Sie einen Kunden?','Guten Tag, wie kann ich Ihnen helfen?','Hello, how can I help you?','Use the formal Sie.'],
 ['Wie reagieren Sie auf eine Beschwerde?','Ich höre zu und frage nach den Einzelheiten.','I listen and ask for details.','Acknowledge the problem first.'],
 ['Was sagen Sie bei einer Verspätung?','Es tut mir leid, dass Sie warten mussten.','I am sorry you had to wait.','Add the next step.'],
 ['Wie lösen Sie ein Problem im Team?','Ich frage eine Kollegin, ob sie mich unterstützen kann.','I ask a colleague if she can support me.','Describe the outcome too.'],
 ['Wie beenden Sie ein Gespräch?','Kann ich sonst noch etwas für Sie tun?','Can I do anything else for you?','Check whether the issue is resolved.']]]
]
let tcMock=null
function tcChoose(){
 tcMock=null
 dialog('German interview',blank('Choose a five-question rehearsal. Speak in your own words or repeat the model. For personal feedback, continue in the tutor.')+tcTracks.map(([label,rows],j)=>btn('tcTrack:'+j,esc(label)+' · 5 questions','outline tcTrack')).join('')+tcProgress())
 modal.scrollTop=0
}
function tcQuestion(k){
 const m=tcMock,[label,rows]=tcTracks[m.index]
 const [q,a,en,hint]=rows[k]
 m.k=k
 dialog(esc(label)+' · '+(k+1)+' / 5',progress((k+1)*20)+`<div class="interview"><h2 lang="de">${esc(q)}</h2>
 ${strip(btn('tcAsk','Hear question','soft'),btn('lifeMic:0','Practice aloud','outline'))}
 <p>${esc(hint)}</p>
 <details class="tcCoach"><summary>Show model answer</summary><p lang="de">${esc(a)}</p><p>${esc(en)}</p>${btn('tcExample','Hear answer','soft')}</details>
 <div id="voiceState" role="status"></div>
 <details id="practiceOptions"><summary>Microphone & privacy</summary><p>Browser dictation may send audio to its provider. Local dictation downloads about 133 MB.</p>${btn('lifeLocal','Use on-device German','soft')}</details>
 <label>Your answer<textarea name="spoken" rows="3" maxlength="800" lang="de">${esc(m.answers[k]||'')}</textarea></label>
 <div id="heard" role="status"></div>
 ${strip(k?btn('tcBack','Previous','link'):btn('tcChoose','Change track','link'),btn('tcNext',k===4?'Finish interview':'Next question','soft'),btn('tcContinue','Discuss with tutor','link'))}</div>`,v=>{
  if(!v.spoken.trim()){$('#heard').textContent='Speak or type an answer first.';return false}
  m.answers[k]=v.spoken
  const expected=tcNorm(a).split(' '),said=tcNorm(v.spoken).split(' ')
  const same=tcNorm(a)===tcNorm(v.spoken),missing=expected.filter(x=>{const j=said.indexOf(x);if(j<0)return true;said.splice(j,1);return false})
  m.checked[k]=same
  $('#heard').textContent=same?'Model matched. Now say it in your own words.':!missing.length&&!said.length?'The words match, but the order differs from the model.':`Your answer may also work. For exact repetition, compare ${missing.length?'these missing words · '+missing.join(', '):'the extra words · '+said.join(', ')}.`
  modal.querySelector('.tcCoach').open=true
  if(m.last[k]!==v.spoken){tcSave(!!interviewSession.dictated,'',null,same);m.last[k]=v.spoken}
  return false
 },'Compare with model')
 const s=interviewSession={button:modal.querySelector('[data-action^="lifeMic:"]'),input:modal.querySelector('[name=spoken]'),info:$('#voiceState'),help:$('#practiceOptions'),local:modal.querySelector('[data-action="lifeLocal"]')}
 s.device=devicePractice||!(window.SpeechRecognition||window.webkitSpeechRecognition)
 if(s.device&&!localReady)s.help.open=true
 s.input.oninput=()=>{delete m.last[k];delete m.checked[k];s.dictated=false;$('#heard').textContent=''}
 speechNotice(s,'Word comparison only. Dictation may use your browser provider.')
 dePCSetup(s)
 modal.scrollTop=0
}
function tcInterviewAction(a,id){
 if(a==='tcChoose')return tcChoose()
 if(a==='tcTrack'){tcMock={owner:account,index:+id,k:0,answers:{},checked:{},last:{}};return tcQuestion(0)}
 const m=tcMock
 if(!m||m.owner!==account)return
 const k=m.k,[label,rows]=tcTracks[m.index]
 if(a==='tcReview')return tcQuestion(+id)
 if(a==='tcAsk'||a==='tcExample')return playLine(rows[k][a==='tcAsk'?0:1])
 m.answers[k]=interviewSession.input.value.trim()
 if(a==='tcContinue'){
  const draft=m.answers[k],q=rows[k][0]
  tcSetup();$('[name=tcTopic]').value=label
  $('#tcSetup').prepend(Object.assign(document.createElement('small'),{textContent:'Your answer will open as a draft. Review it before sending.'}))
  $('#tcSetup').tcDraft={q,draft,label}
  tcMock=null;return
 }
 if(a==='tcBack'||k<4)return tcQuestion(k+(a==='tcBack'?-1:1))
 dialog('Interview review',`<p>${Object.values(m.answers).filter(Boolean).length} / 5 answered · ${Object.values(m.checked).filter(Boolean).length} exact model matches</p>`+blank('A different answer can be correct. Revisit any question or start another track.')+rows.map(([q],j)=>listRow(q,m.answers[j]||'Skipped',btn('tcReview:'+j,'Retry','soft'))).join('')+btn('tcChoose','New interview','primary'))
 modal.scrollTop=0
}
