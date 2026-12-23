let petSerial=0
const petTraits=['Sunbeam chaser','Quiet listener','Trail runner','Curious scout','Bamboo dreamer','Gentle giant','Stargazer','Puddle jumper','Night reader','Cloud keeper','Treetop explorer','Snow surfer']
function grovePet(i,bond=0,look,sharedCraft=0){
 if(!grovePets[i])i=0
 const craft=look==null?groveFriend(i).craft:sharedCraft
 if(look==null)look=Number(groveFriend(i).look)||0
 if(bond<[0,4,12,24][look])look=0
 const [type,,fur]=grovePets[i],id='sprig'+(++petSerial),ink='#362239',white='#fffaee',pink='#ff99a4'
 const shade=['#be592d','#d4a998','#88432f','#bd3430','#bfa9af','#914731','#6451b3','#e76997','#824578','#167e7d','#9d3438','#272747'][i]
 const accent=['#ca5b2f','#ffacac','#753f33','#6c302e','#362c45','#84452e','#624ab1','#fe6b9b','#512f5e','#178982','#74343e','#192942'][i]
 const bird=i===8||i===11,fox=i===3||i===10,cat=i===0||i===6
 const coat=`url(#${id}fur)`,body=`url(#${id}body)`,iris=`url(#${id}eye)`
 const ellipse=(x,y,w,h,c,extra='')=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${c}" ${extra}/>`
 const line=(d,c,w)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
 const path=(d,c,extra='')=>`<path d="${d}" fill="${c}" ${extra}/>`
 const mirror=s=>s+`<g transform="translate(160 0) scale(-1 1)">${s}</g>`
 let ear=''
 if(i===1)ear=ellipse(54,34,14,34,body,'transform="rotate(-13 54 34)"')+ellipse(53,34,8,25,'#ffb8bb','transform="rotate(-13 53 34)"')
 else if(i===7)ear=line('M39 79Q20 69 14 51M40 77L9 74M39 83L16 97','#ce5183',11)+line('M38 77Q20 65 15 50M40 75L9 72M39 82L16 95','#ff83ad',7)
 else if(i===2)ear=path('M57 48Q28 30 18 59C8 88 16 104 31 99Q43 95 50 75Z',accent)+line('M23 70Q28 49 40 51','#b87453',5)
 else if([4,5,10].includes(i))ear=ellipse(42,48,20,20,i===4?accent:body)+ellipse(42,48,12,12,i===4?'#625163':'#9a4d47')+ellipse(42,52,10,7,pink)
 else if(i===9)ear=path('M52 62Q20 31 42 13Q44 32 67 38Z','#ffc957')+line('M40 33L49 26M46 41L57 34','#f89e45',3)
 else if(i!==11)ear=path('M32 75Q21 39 30 26Q36 22 66 44L54 70Z',i===3?accent:body)+path('M39 60L34 35Q45 39 55 51Z',pink)
 const marks=cat?mirror(path('M57 42Q57 55 67 57L66 39Z',accent))+path('M73 38Q80 69 87 38Z',accent):
 i===2?ellipse(56,73,20,25,accent):
 i===4?mirror(ellipse(56,77,18,21,accent,'transform="rotate(22 56 77)"')):
 fox?mirror(path('M81 91Q55 94 32 76Q21 100 59 108L80 108Z',white)+path('M39 65Q43 49 63 58L57 62Z',white)):
 bird?path('M80 62C44 27 19 88 51 104Q80 119 109 104C141 88 116 27 80 62Z',white):
 i===9?mirror(ellipse(42,74,4,5,accent)+ellipse(48,64,3,3,accent)):i===7?mirror(ellipse(65,57,3,3,'#ea7799')):''
 const eyes=mirror(ellipse(58,79,10.8,13.3,'#fff','opacity=".55"')+ellipse(58,78,10.4,12.4,iris)+ellipse(55,73,4,4,'#fff')+ellipse(62,82,2,2,'#fff6d8'))
 const face=bird?path('M72 86Q80 79 88 86Q80 100 72 86Z','#f3a12f'):
 (i===7?line('M68 88Q80 99 92 88',ink,2.4):ellipse(80,94,17,11,white)+path('M74 87Q80 84 86 87Q85 92 80 92Q75 92 74 87Z',i===1?pink:ink)+line('M80 91Q77 98 72 94M80 91Q83 98 88 94',ink,2))
 const tail=bird||i===7?'':i===1?ellipse(120,126,14,14,white):
 `<g class="sprTail">${line('M98 134Q147 145 142 103',shade,fox?29:17)}${line('M98 131Q147 142 142 100',fur,fox?25:14)}${line('M142 108L142 99',white,fox?23:13)}${i===10?line('M123 119L130 140M133 114L151 126',accent,7):''}</g>`
 const wings=i===9?mirror(path('M56 126Q25 123 9 94Q35 93 47 108L44 88Q65 99 56 126',accent)+path('M49 120L18 99L37 103Z','#82e2bb')):''
 const paws=mirror(ellipse(57,139,17,11,i===4?accent:body)+ellipse(56,142,12,7,bird?'#fdad55':white))
 const crown=look===2?path('M41 39L80 20L119 39L80 53Z M55 44V51Q79 63 105 51V44L80 55Z','#302448')+line('M112 39V57','#ffd36d',3):
 look===3?ellipse(80,22,32,8,'none','stroke="#fff6a1" stroke-width="4"'):
 bond>=10?path('M61 42L56 22L71 30L80 15L89 30L104 22L99 42Q80 35 61 42Z','#ffcf4b','stroke="#e9912a" stroke-width="2"')+ellipse(80,30,4,5,'#ff7381'):''
 const neck=look===1?path('M45 99L115 99L107 115L68 116L54 139L42 133L54 113Z','#31c6ad')+line('M53 109Q78 116 105 108','#92f7d8',3):
 bond>=3?path('M48 99H112L107 112Q80 120 53 112Z','#ef486b')+ellipse(80,116,7,7,'#ffc549')+ellipse(78,114,2,2,'#fff8c4'):''
 const charm=craft===1?Array.from({length:6},(_,k)=>ellipse(112,47,5,8,white,'transform="rotate('+60*k+' 112 54)"')).join('')+ellipse(112,54,6,6,'#ffc540'):
 craft===2?mirror(ellipse(58,78,17,17,'none','stroke="#463057" stroke-width="3"'))+line('M75 77Q80 72 85 77','#463057',3):
 craft===3?mirror(path('M80 43Q47 15 56 50Q64 56 80 43',i%2?'#fb639f':'#9d6dfa'))+ellipse(80,43,7,7,'#ffc85e'):''
 const moon=i===6?path('M86 46A10 10 0 1 1 73 43Q72 57 86 46','#ffed95'):''
 return `<svg class="sprPet" viewBox="0 0 160 160" aria-hidden="true"><defs>
 <radialGradient id="${id}fur" cx=".4" cy=".29" r=".75"><stop stop-color="${white}"/><stop offset=".18" stop-color="${fur}"/><stop offset=".7" stop-color="${fur}"/><stop offset="1" stop-color="${shade}"/></radialGradient>
 <linearGradient id="${id}body" x2="0" y2="1"><stop stop-color="${fur}"/><stop offset="1" stop-color="${shade}"/></linearGradient>
 <linearGradient id="${id}eye" x2="0" y2="1"><stop stop-color="#18152d"/><stop offset=".6" stop-color="#382438"/><stop offset="1" stop-color="#865049"/></linearGradient></defs>
 ${ellipse(80,148,51,7,'#321b50','opacity=".19"')}
 <g class="sprBody">${tail}${wings}${look===3?path('M53 95L26 140L63 131L80 142L99 130L137 140L107 95Z','#8160df','stroke="#ffe179" stroke-width="3"'):''}
 ${ellipse(80,116,36,31,body)}${ellipse(80,122,22,21,white)}${paws}
 ${mirror(`<g class="sprPaw">${ellipse(46,118,10,16,i===4?accent:body,'transform="rotate(-20 46 118)"')}${ellipse(49,128,8,6,i===4?accent:white)}</g>`)}${neck}
 <g class="sprHead">${mirror('<g class="sprEar">'+ear+'</g>')}
 ${path('M28 80C28 49 50 36 80 36S132 49 132 80C132 104 109 112 80 112S28 104 28 80Z',coat)}
 ${marks}${moon}${mirror(ellipse(44,91,9,5,'#ff7896','opacity=".53"'))}
 <g class="sprEyes">${eyes}</g><g class="sprSmile">${mirror(line('M48 80Q57 68 67 80',ink,4))}</g>
 ${face}${cat?mirror(line('M38 88L23 85M38 94L23 98','#724051',1.7)):''}${crown}${charm}
 ${bond>=20?path('M121 55L124 62L131 65L124 68L121 76L118 68L111 65L118 62Z','#fff290'):''}</g></g></svg>`
}

const sprTrails=[
 ['Willow brook','Meander along the water','🐚 River shell','🪷 Lotus bloom','🪨 Wishing stone','🪶 Heron feather'],
 ['Clover woods','Follow little paw prints','🍄 Velvet mushroom','🍀 Lucky clover','🌰 Oak acorn','🦋 Blue butterfly'],
 ['Starlight hill','Watch the evening sky','⭐ Fallen star','🪐 Tiny planet','🌙 Moon charm','💎 Sky crystal']
]
const sprMeals=['🍓 Strawberry','🥕 Carrot','🫐 Blueberries','🍎 Apple']
const sprFinds=p=>p.finds||[]
const sprStage=p=>p.bond>=24?'Guardian':p.bond>=12?'Explorer':p.bond>=4?'Companion':'Little sprout'
function sprControls(i,p){
 const today=day(),steps=[p.fed,p.played,p.bath,p.walk,p.rested],n=steps.filter(t=>t===today).length
 const state=p.rested===today?'Peaceful':n>=2?'Delighted':n?'Happy':'Curious'
 const care=(a,glyph,name,hint,k)=>btn('grove'+a,`<i>${glyph}</i><span><b>${name}</b><small>${hint}</small></span>`+(steps[k]===today?'<strong aria-label="Done today">✓</strong>':''),'sprTask')
 return `<div class="sprIdentity"><div><h2>${esc(p.name)} ${ib('groveRename','pencil','Rename pet','',16)}</h2><small>${grovePets[i][0]} · ${petTraits[i]}</small></div>${btn('grovePick','My pets','soft')}</div>
 <div class="sprBond"><b>♥ ${p.bond} · ${sprStage(p)}</b><small>${state} · ${n}/5 today</small></div>${progress((p.bond%5)*20)}
 <small class="sprTip">Friendship ${Math.floor(p.bond/5)+1} · ${5-p.bond%5} hearts to the next level</small>
 <div class="sprActions">${care('Meal','🥣','Feed',p.fed===today?'2 coins':'Free meal',0)}${care('Play','✨','Play','Star chase',1)}${care('Bath','🫧','Wash','Pop bubbles',2)}${care('Walk','🧭','Explore','Pick a trail',3)}${care('Rest','☁️','Rest','Breathe',4)}${btn('groveJournal',`<i>📖</i><span><b>Journal</b><small>${sprFinds(p).length}/12 finds</small></span>`,'sprTask')}</div>
 <details class="sprHelp"><summary>How hearts work</summary><p>Each of the five activities gives one free heart per pet each day. Repeat for fun. Extra meals cost two coins and give one more heart. Nothing is lost when you take a break.</p><p>Earn a collar at 3 hearts, a crown at 10 and a star at 20. Discover items on walks for special accessories.</p></details>`
}
function sprStageArt(i,p,kind){
 return `<div class="sprStage ${kind}">${grovePet(i,p.bond)}<div class="sprTokens"></div></div>`
}
function sprWin(i,key,extra={}){
 const p=groveFriend(i),fresh=p[key]!==day(),next={...p,...extra,[key]:day(),bond:p.bond+Number(fresh)}
 if(fresh||Object.keys(extra).length)change(next)
 return fresh?' · +1 heart':''
}
function sprGame(i,bath){
 const p=groveFriend(i),label=bath?'Bubble bath':'Star chase'
 dialog(label,`<p>${bath?'Pop the bubbles to give ':'Collect five stars for '}${esc(p.name)}${bath?' a wash.':'.'} Take your time.</p>`+sprStageArt(i,p,bath?'bath':'play')+'<div class="sprResult" role="status"></div>')
 const stage=modal.querySelector('.sprStage'),layer=stage.querySelector('.sprTokens'),status=modal.querySelector('.sprResult')
 let count=0
 const spots=[[16,28],[78,70],[45,15],[15,76],[84,29]].sort(()=>Math.random()-.5)
 function token(k){
  const b=document.createElement('button')
  b.type='button';b.className='sprToken';b.setAttribute('aria-label',(bath?'Pop bubble ':'Collect star ')+(k+1))
  b.style.left=spots[k][0]+'%';b.style.top=spots[k][1]+'%';b.textContent=bath?'':'★'
  b.onclick=()=>{
   if(!layer.contains(b)||i!==groveCurrent())return
   b.remove();count++
   stage.classList.remove('happy');void stage.offsetWidth;stage.classList.add('happy')
   status.textContent=count+' of 5'
   if(count===5){
    const reward=sprWin(i,bath?'bath':'played')
    status.innerHTML='<b>'+(bath?'Squeaky clean!':'Five stars!')+reward+'</b>'+btn('close','Done','primary')
    stage.classList.add('finished')
   }else if(!bath)token(count)
   modal.querySelector('.sprToken,.sprResult button')?.focus({preventScroll:true})
  }
  layer.append(b)
 }
 status.textContent='0 of 5'
 for(let n=0;n<(bath?5:1);n++)token(n)
}
function sprRest(i){
 const p=groveFriend(i)
 dialog('A quiet moment',sprStageArt(i,p,'rest')+'<div class="sprResult" role="status"></div>'+blank('Follow two gentle breaths or simply sit for a moment.'))
 const status=modal.querySelector('.sprResult')
 let step=0
 function breathe(){
  if(!status.isConnected||!modal.open||i!==groveCurrent())return
  if(step===4){
   status.innerHTML='<b>Rested'+sprWin(i,'rested')+'</b>'+btn('close','Done','primary');return
  }
  status.textContent=(step%2?'Breathe out':'Breathe in')+' · '+(1+Math.floor(step/2))+' / 2'
  step++;setTimeout(breathe,3500)
 }
 breathe()
}
function sprJournal(i){
 const p=groveFriend(i),items=sprFinds(p)
 const collection=sprTrails.map(([title,,...entries],t)=>'<h3>'+title+'</h3><div class="sprCollect">'+entries.map((item,k)=>items.includes(t*4+k)?'<div>'+item+'</div>':'<div class="undiscovered">? · Hidden</div>').join('')+'</div>').join('')
 dialog('Discovery journal',`<b>${esc(p.name)} · ${items.length} / 12</b>${progress(100*items.length/12)}`+
 blank('Pick a trail to find something new. Each trail holds four treasures. You can explore each trail once per day.')+collection+
 '<h3>Trail accessories</h3>'+strip(...['None','Daisy pin','Round glasses','Rainbow bow'].map((name,k)=>btn('groveCraft:'+k,name+(items.length<4*k?' · '+4*k+' finds':''),(p.craft||0)===k?'primary':'soft')))+btn('groveWalk','Explore trails','outline'))
}
function sprAction(a,k,i,p){
 if(a==='groveMeal')return dialog('A snack for '+esc(p.name),sprStageArt(i,p,'snack')+blank(p.fed===day()?'Another treat costs 2 coins. You will be asked to confirm.':'The first meal today is free. Try to find a favorite.')+'<div class="sprActions">'+sprMeals.map((x,j)=>btn('groveSnack:'+j,x+(p.favorite===j?' ♥':''),'soft')).join('')+'</div>')
 if(a==='groveSnack'){
  if(!sprMeals[k])return
  modal.close();return groveAction('groveFeed',String(k))
 }
 if(a==='grovePlay'||a==='groveBath')return sprGame(i,a==='groveBath')
 if(a==='groveRest')return sprRest(i)
 if(a==='groveJournal')return sprJournal(i)
 if(a==='groveCraft'){
  if(!Number.isInteger(k)||k<0||k>3||sprFinds(p).length<4*k)return toast('Collect '+4*k+' discoveries first.')
  modal.close();change({...p,craft:k});return groveReact(k?'New look!':'Accessory removed')
 }
 if(a==='groveWalk')return dialog('Choose a trail',blank('Your first walk today earns a heart. Each route offers one discovery a day until its collection is complete.')+sprTrails.map(([title,desc],j)=>{
  const n=sprFinds(p).filter(v=>Math.floor(v/4)===j).length
  return `<button type="button" class="sprTrail" data-action="groveTrail:${j}"><i>${['🌊','🌿','🌌'][j]}</i><span><b>${title}</b><small>${desc}</small></span><small>${p.routes?.[j]===day()?'Visited · ':''}${n}/4</small></button>`
 }).join('')+btn('groveJournal','Open journal','soft'))
 if(a==='groveTrail'&&sprTrails[k]){
  const found=sprFinds(p),options=[0,1,2,3].map(n=>n+k*4).filter(n=>!found.includes(n))
  const item=p.routes?.[k]===day()?undefined:options[Math.floor(Math.random()*options.length)]
  const reward=sprWin(i,'walk',{finds:item===undefined?found:[...found,item],routes:{...p.routes,[k]:day()}})
  const route=sprTrails[k],detail=item===undefined?(options.length?'Come back tomorrow for a new find.':'All four treasures found here!'):route[2+item%4]
  return dialog(route[0],sprStageArt(i,p,'trail'+k)+`<div class="sprResult" role="status"><b>${detail}${reward}</b></div>`+strip(btn('groveJournal','Open journal','primary'),btn('groveWalk','Other trails','soft')))
 }
}

document.addEventListener('pointermove',event=>{
 const actor=event.target.closest?.('.gpActor')
 if(!actor||event.pointerType!=='mouse')return
 const box=actor.getBoundingClientRect()
 actor.style.setProperty('--gaze-x',((event.clientX-box.left)/box.width-.5)*5+'px')
 actor.style.setProperty('--gaze-y',((event.clientY-box.top)/box.height-.5)*4+'px')
})
document.addEventListener('pointerout',event=>{
 const actor=event.target.closest?.('.gpActor')
 if(actor&&!actor.contains(event.relatedTarget)){
  actor.style.removeProperty('--gaze-x')
  actor.style.removeProperty('--gaze-y')
 }
})
const duoGames=['Play catch','Dance','Nuzzle','Picnic']
const duoOwner=r=>r.label.startsWith('#')&&r.name?r.name:friendLabel(r.label)
async function duoLoad(){
 if(file){toast('Sign in online to visit friends.');return}
 try{return await communityAPI('gardens')}catch{toast('Could not load gardens. Please try again.')}
}
async function duoList(){
 const rows=await duoLoad()
 if(!rows)return
 const sharing=prefs().shareGarden
 dialog('Friends’ gardens',`<div class="duoPrivacy"><span>${sharing?'Your garden is open to friends':'Your garden is private'}</span>${btn('dbPrivacy','Sharing settings','soft')}</div>
 <p>Bring your active pet to a friend’s garden. Visits are free and leave both pets’ progress untouched.</p>
 <div class="duoList">${rows.map((r,j)=>`<div class="duoRow">${grovePet(r.garden.i,r.garden.bond,r.garden.look||0,r.garden.craft)}<div><b>${esc(duoOwner(r))}</b><small>${esc(grovePets[r.garden.i][0])} · ${esc(groveThemes[r.garden.scene][0])}</small></div><button type="button" class="primary" data-visit="${j}">Visit</button>
 ${Number.isInteger(r.replay)&&sharing?`<button type="button" class="soft" data-watch="${j}">♥ Replay · ${duoGames[r.replay]}</button>`:''}</div>`).join('')||blank('No open gardens yet. Ask a friend to open Garden, choose Friends’ gardens and enable visits in Sharing settings.')}</div>`)
 modal.scrollTop=0
 modal.querySelector('.duoList').onclick=e=>{
  const b=e.target.closest('button')
  if(b)duoVisit(rows[b.dataset.visit??b.dataset.watch].label,b.hasAttribute('data-watch'))
 }
}
async function duoVisit(label,watch=false){
 const rows=await duoLoad()
 if(!rows)return
 const r=rows.find(x=>x.label===label)
 if(!r||watch&&(!Number.isInteger(r.replay)||!prefs().shareGarden))return toast('This visit is no longer available.')
 const g=r.garden,i=groveCurrent(),p=groveFriend(i),scene=watch?dbShare(prefs()).garden:g
 const mine=grovePet(i,p.bond),other=grovePet(g.i,g.bond,g.look||0,g.craft)
 const who=esc(duoOwner(r)),host=grovePets[g.i][0]
 dialog(watch?'Playdate replay':who+'’s garden',`<div class="duoBox">
 <div class="gpScene duoField">${groveArt(scene.scene,scene.total,scene.build).replaceAll('gpDay','duoDay')}
 <span class="gpPill">${groveThemes[scene.scene][0]}</span>
 <button type="button" class="duoPet" aria-label="Pet ${esc(p.name)}">${mine}</button>
 <button type="button" class="duoPet" aria-label="Pet your friend’s ${host}">${other}</button>
 <i aria-hidden="true"></i></div>
 <div class="duoNames"><b>${esc(p.name)} · You</b><b>${who} · ${host}</b></div>
 <div class="duoStatus" role="status">Tap either pet or pick a game together.</div>
 <div class="duoGames">${duoGames.map((name,j)=>`<button type="button" class="outline" data-game="${j}">${['🎾','🎵','💞','🍓'][j]} ${name}</button>`).join('')}</div>
 <div class="duoShare"></div></div>
 ${listRow(g.title,g.total+' XP · '+g.bond+' hearts')}${btn('dbGardens','All gardens','soft')}`)
 modal.scrollTop=0
 const box=modal.querySelector('.duoBox'),field=box.querySelector('.duoField'),status=box.querySelector('.duoStatus'),share=box.querySelector('.duoShare'),pets=box.querySelectorAll('.duoPet')
 let timer,passes=0,game=-1
 function play(k,replay=false){
  clearTimeout(timer)
  field.className='gpScene duoField'
  pets.forEach(pet=>pet.classList.remove('happy'))
  void field.offsetWidth
  if(k===0)passes=game===0?passes+1:1
  game=k
  field.classList.add('duo'+k)
  field.querySelector('i').textContent=['🎾','🎶','💗','🍓'][k]
  pets.forEach(pet=>pet.classList.toggle('happy',k!==0))
  status.textContent=(replay?'Replay · ':'')+['Catch! '+passes+(passes===1?' pass':' passes')+' · Tap a pet to throw again.','A little victory dance together!','Two happy pets, one big hug.','Sharing a strawberry picnic!'][k]
  timer=setTimeout(()=>{pets.forEach(pet=>pet.classList.remove('happy'))},2400)
  share.innerHTML=replay?'':prefs().shareGarden?'<button type="button" class="primary">Share replay</button><small>Replaces your last replay for this friend. Available for 7 days while both gardens show these pets.</small>':'<small>Only you can see this playdate. Open your garden in Sharing settings to share replays.</small>'
  const send=share.querySelector('button')
  if(send)send.onclick=async()=>{
   send.disabled=true
   try{await communityAPI('playdate',{game:k,visitor:i,host:g.i,label});send.textContent='Replay shared ✓'}
   catch(err){send.disabled=false;toast(err.message)}
  }
 }
 box.querySelectorAll('[data-game]').forEach((b,k)=>b.onclick=()=>play(k))
 pets.forEach((pet,j)=>pet.onclick=()=>{
  if(game===0)return play(0)
  clearTimeout(timer)
  pets.forEach(el=>el.classList.remove('happy'))
  void pet.offsetWidth
  pet.classList.add('happy')
  status.textContent=(j?duoOwner(r)+'’s '+host:p.name)+' waves back!'
  timer=setTimeout(()=>pet.classList.remove('happy'),1700)
 })
 if(watch)play(r.replay,true)
}
