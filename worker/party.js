// All game decisions run here. Only partyView may cross the player boundary.
const partyMin=[4,3,2,2,2,2,2,2]
const pickParty=a=>a[crypto.getRandomValues(new Uint32Array(1))[0]%a.length]
const partyWords='volcano sunflower guitar astronaut pizza dolphin skateboard trophy castle penguin lighthouse tomato camera suitcase bicycle butterfly elephant snowman umbrella rainbow laptop watermelon mountain football sandwich airplane backpack rocket ocean popcorn basketball flamingo pineapple octopus spider dragon robot mermaid violin waterfall turtle mushroom desert monkey glasses candle toothpaste scissors telescope chocolate library watermelon strawberry cactus microphone keyboard'.split(' ')
const partyChoices=['Visit space|Explore the ocean','Never sleep|Never get hungry','See the future|Change the past','Live by the sea|Live in the mountains','Only voice notes|Only emojis','Perfect memory|Speak every language','Be invisible|Fly','Own a café|Own a cinema','Sunrise hikes|Midnight swims','Switch lives with a cat|Switch lives with a bird','No social media|No streaming','Free travel|Free food','Study at sunrise|Study after midnight','Teleport|Pause time','Give up music|Give up movies']
const cleanParty=(s,n=120)=>typeof s==='string'?s.replace(/[\u0000-\u001f]/g,' ').trim().slice(0,n):''
const matchParty=s=>s.normalize('NFKD').toLowerCase().replace(/[\p{M}ـ\s]/gu,'').replace(/ٱ/g,'ا')
function partyNotice(g,text,name=''){
 g.chat.push({name,text})
 g.chat=g.chat.slice(-30)
}
function partyPhase(g,phase,seconds=0){
 g.phase=phase;g.step++;g.until=seconds?Date.now()+seconds*1000:0
 for(const p of g.players)delete p.vote
}
function partyEnd(g,summary){
 partyPhase(g,'end')
 g.summary=summary
 partyNotice(g,summary)
}
function partyScore(g,text){
 const top=Math.max(...g.players.map(p=>p.score))
 partyEnd(g,text+' · '+g.players.filter(p=>p.score===top).map(p=>p.name).join(' & ')+' lead with '+top+' pts')
}
const sketchWords=[...new Set([...partyWords,...`
aardvark alligator alpaca ant anteater antelope armadillo badger bat bear beaver bee beetle bison boar
buffalo bull camel cat caterpillar chameleon cheetah chicken chimpanzee clam cobra cockroach crab
crocodile crow deer dinosaur dog donkey dragonfly duck eagle eel falcon ferret fish fly fox frog giraffe
goat goose gorilla grasshopper hamster hedgehog hippo horse hummingbird hyena iguana jellyfish kangaroo
kitten koala ladybug lamb leopard lion lizard lobster llama mammoth mantis mole moose mosquito moth mouse
narwhal ostrich otter owl ox panda panther parrot peacock pelican pig pigeon pony porcupine puppy rabbit
raccoon rat reindeer rhinoceros rooster scorpion seahorse seal shark sheep shrimp skunk sloth snail snake
squid squirrel starfish stingray swan tiger toucan turkey walrus whale wolf worm zebra apple avocado
banana blueberry cherry coconut grape kiwi lemon lime mango melon orange peach pear plum raspberry fig
olive carrot broccoli cabbage corn cucumber eggplant garlic lettuce onion pea pepper potato pumpkin
radish spinach chili peanut egg bacon bread toast butter cheese muffin pancake waffle croissant cereal
bagel donut cupcake cake pie cookie candy lollipop honey jam hamburger hotdog fries taco burrito
spaghetti pasta noodle soup sushi rice steak meatball salad sausage pretzel pineapple milk coffee
lemonade smoothie milkshake tea soda cocoa marshmallow yogurt baguette curry pudding dumpling cheesecake
omelette ginger raisin airport bakery bank beach bridge building cafe campsite carnival cathedral church
cinema circus classroom clinic clocktower desert farm forest fortress fountain garage garden harbor
hospital hotel house hut igloo island jungle kitchen lake mansion market mosque museum ocean palace park
playground pond pool prison pyramid restaurant river school shop stadium station supermarket temple tent
theater tower tunnel village zoo factory barn cliff cave valley canyon glacier iceberg planet comet
asteroid meteor moon star sun cloud rain snow lightning tornado hurricane storm wind wave puddle
snowflake fire sand rock tree flower rose tulip leaf branch log grass bush palm seed acorn pinecone nest
shell coral pearl spiderweb feather waterfall hill bamboo bonfire campfire ambulance balloon boat bus
canoe car carriage crane ferry helicopter jeep kayak motorcycle parachute sailboat scooter ship sled
submarine taxi tractor train truck van wagon wheelchair yacht skateboard surfboard snowboard
rollercoaster unicycle tricycle spaceship satellite tank engine anchor wheel tire trafficlight helmet
streetlight railroad crosswalk runway propeller steeringwheel accordion banjo cello drum flute harp piano
saxophone trumpet headphones speaker radio television phone tablet computer monitor printer charger
battery cable joystick gamepad drone watch clock alarm compass map key lock mailbox newspaper book
notebook pencil pen eraser ruler stapler crayon marker paintbrush palette easel chalk chalkboard envelope
stamp folder calendar paperclip bookmark calculator globe microscope magnet hammer saw drill nail
screwdriver wrench ladder shovel rake bucket broom mop vacuum toolbox wheelbarrow chain rope brick bolt
flashlight lantern matchstick bomb cannon sword shield bow arrow crown diamond ring necklace bracelet
coin wallet purse money ticket passport flag medal whistle dice chess domino puzzle kite puppet doll
teddy yoyo mask gift ribbon confetti bell bed blanket pillow sofa chair table desk shelf mirror carpet
curtain window door roof stairs chimney fence gate sink shower bathtub toilet towel soap shampoo comb
toothbrush razor perfume lipstick bandaid thermometer syringe stethoscope heart brain skeleton skull bone
tooth eye ear nose mouth tongue hand finger foot arm leg face beard moustache hair smile tears thumb
shirt dress jeans skirt shorts pants jacket sweater coat suit tie scarf hat boots shoe socks glove belt
button zipper apron pajamas sandals swimsuit slippers sunglasses goggles hanger needle thread sewing fork
spoon knife plate bowl cup mug pan pot kettle oven toaster blender fridge microwave stove bottle cork jar
can straw napkin spatula chopsticks teapot grill basket suitcase vase fan lamp mattress remote plug
lightbulb umbrella trashcan archer artist baker barber chef clown cowboy detective doctor farmer
firefighter ghost king knight magician ninja nurse pirate police princess queen sailor scientist singer
teacher vampire witch wizard zombie superhero alien angel fairy giant monster mummy unicorn werewolf yeti
genie ballerina painter judge mechanic dentist diver pilot builder soldier juggler dancer drummer skier
swimmer baseball volleyball tennis badminton bowling golf hockey rugby boxing skiing surfing swimming
running jumping climbing fishing dancing singing sleeping crying laughing reading writing painting
cooking skating juggling diving cycling camping hiking rowing sailing wrestling yoga gardening shopping
flying sneezing waving kicking clapping hugging eating drinking smiling showering racing goal net racket
trampoline slide swing seesaw sandbox maze target binoculars dumbbell stopwatch frisbee boomerang skates
hammock snowball footprint pawprint fingerprint shadow bubble rainbow spiral triangle square circle cube
oval cross questionmark infinity rocket windmill lighthouse scarecrow castle drawbridge chest hourglass
cactus volcano aquarium acorn submarine typewriter walrus spaceship shoelace turnip gazebo
`.trim().split(/\s+/)])].map(w=>({'questionmark':'question mark','trafficlight':'traffic light','steeringwheel':'steering wheel','lightbulb':'light bulb','trashcan':'trash can','hotdog':'hot dog','clocktower':'clock tower','rollercoaster':'roller coaster','bandaid':'bandage','yoyo':'yo-yo'}[w]||w))
function nextSketch(g){
 const seen=new Set(g.sketchHistory??g.used??[])
 const available=sketchWords.filter(w=>!seen.has(w))
 const word=pickParty(available)
 seen.add(word)
 g.sketchHistory=[...seen]
 return word
}
// Private room history survives replays. Only the current public clues cross partyView.
function whitePass(g,talk=1){
 g.talk=talk
 const alive=g.players.flatMap((p,i)=>p.out?[]:[i])
 // A pass has at least three players. Never hand the last clue giver the first turn.
 const eligible=alive.filter(i=>![g.whiteStarter,g.whiteLastTurn].includes(g.players[i].key))
 const fresh=eligible.filter(i=>g.players[i].key!==g.whiteGuesser)
 const start=pickParty(fresh.length?fresh:eligible)
 delete g.whiteGuesser
 g.whiteStarter=g.players[start].key
 const pos=alive.indexOf(start)
 g.whiteOrder=alive.slice(pos).concat(alive.slice(0,pos))
 nextClue(g)
}
function whiteRound(g){
 for(const p of g.players)delete p.out
 const last=g.whiteRoles||[]
 const spy=pickParty(g.players.filter(p=>last.length<2||!last.every(k=>k===p.key)))
 g.whiteRoles=[...last,spy.key].slice(-2)
 for(const p of g.players)p.role=p===spy?'Mr White':'Insider'
 const history=g.whiteWords||[]
 if(history.length>=sketchWords.length)history.splice(0,history.length-20)
 const seen=new Set(history)
 g.word=pickParty(sketchWords.filter(w=>!seen.has(w)))
 g.whiteWords=[...history,g.word]
 g.clues=[]
 delete g.summary
 whitePass(g)
}
function whiteResult(g,won){
 const spy=g.players.find(p=>p.role==='Mr White')
 for(const p of g.players)if((p===spy)===won)p.score++
 g.summary=(won?'Mr White wins':'The insiders win')+' · '+spy.name+' was Mr White · '+g.word
 partyNotice(g,g.summary)
 delete g.turn
 if(g.round<(g.cycles||1))return partyPhase(g,'reveal',12)
 partyScore(g,g.summary)
}
function partyReset(g,game){
 const fresh={game,phase:'lobby',step:g.step+1,chat:[],round:0,removed:g.removed||[],players:g.players.map(({key,name})=>({key,name,score:0}))}
 // Keep drawing history private across replays in the same room.
 fresh.whiteWords=g.whiteWords||[]
 fresh.whiteRoles=g.whiteRoles||[]
 fresh.whiteStarter=g.whiteStarter
 fresh.whiteLastTurn=g.whiteLastTurn
 fresh.whiteGuesser=g.whiteGuesser
 fresh.sketchHistory=g.sketchHistory??(g.game===3?g.used:[])??[]
 for(const k of Object.keys(g))delete g[k]
 Object.assign(g,fresh)
}
function partyRound(g){
 const ps=g.players
 g.round++;g.used??=[]
 const unused=list=>pickParty(list.filter(v=>!g.used.includes(v)))
 for(const p of ps){delete p.answers;delete p.choice}
 switch(g.game){
 case 0:
  if(g.round===1){
   const wolf=pickParty(ps),seer=pickParty(ps.filter(p=>p!==wolf))
   for(const p of ps)p.role=p===wolf?'Wolf':p===seer?'Seer':'Villager'
  }
  partyPhase(g,'night',60);break
 case 1:return whiteRound(g)
 case 2:
  g.deck=[]
  for(let i=0;i<3;i++)for(const suit of ['Rose','Lake','Leaf','Honey'])for(const n of [1,2,3,4,5,6,'Sun','Rain'])g.deck.push(suit+' '+n)
  g.top=pickParty(g.deck);g.deck.splice(g.deck.indexOf(g.top),1);g.turn=0
  for(const p of ps){p.hand=[];for(let i=0;i<5;i++)partyDraw(g,p)}
  partyPhase(g,'cards',50);break
 case 3:
  g.turn=(g.round-1)%ps.length;g.word=nextSketch(g);g.lines=[]
  partyPhase(g,'draw',90);break
 case 4:
  g.letter=unused(Array.from(g.arabic?'ابتثجحخدذرزسشصضطظعغفقكلمنهوي':'ABCDEFGHIJKLMNOPRSTUVW'))
  g.used.push(g.letter)
  partyPhase(g,'table',120);break
 case 5:{
  const a=pickParty([4,5,6,7,8,9,10,11,12]),b=pickParty([3,5,7,8,9,11,12]),c=pickParty([1,3,5,7,10])
  g.question=a+' × '+b+' + '+c;g.word=String(a*b+c);partyPhase(g,'race',25);break
 }
 case 6:{
  g.question=unused(partyChoices);g.used.push(g.question);partyPhase(g,'choice',35);break
 }
 case 7:{
  g.word=unused(partyWords);g.used.push(g.word)
  let a=[...g.word]
  for(let j=a.length-1;j>0;j--){const k=pickParty([...Array(j+1).keys()]);[a[j],a[k]]=[a[k],a[j]]}
  g.question=(a.join('')===g.word?g.word.slice(1)+g.word[0]:a.join('')).toUpperCase()
  partyPhase(g,'race',45);break
 }
 }
}
function partyDraw(g,p){
 if(!g.deck.length)return false
 p.hand.push(g.deck.splice(g.deck.indexOf(pickParty(g.deck)),1)[0])
 return true
}
function partyReveal(g,s){
 g.summary=s;partyNotice(g,s)
 if(g.round>=(g.game===3?g.players.length*(g.cycles||1):5))partyScore(g,'Final scores')
 else partyPhase(g,'reveal',10)
}
function partyVote(g){
 const alive=g.players.filter(p=>!p.out),counts=g.players.map((p,i)=>alive.filter(q=>q.vote===i).length)
 const best=Math.max(...counts),target=g.players[counts.indexOf(best)]
 if(!best||counts.filter(c=>c===best).length>1){
  partyNotice(g,'No majority · vote again')
  partyPhase(g,'vote',60);return
 }
 partyNotice(g,target.name+' was voted out.')
 if(target.role==='Wolf')return partyEnd(g,'The village found the wolf · '+target.name)
 if(target.role==='Mr White'){
  g.whiteGuesser=target.key
  g.turn=g.players.indexOf(target)
  partyPhase(g,'last',30);return
 }
 target.out=true
 if(g.game===1)return alive.length<=3?whiteResult(g,true):whitePass(g)
 if(alive.length<=3)return partyEnd(g,'The wolf wins')
 partyRound(g)
}
function partyNight(g){
 const victim=g.players[g.players.find(p=>p.role==='Wolf').vote]
 if(victim){victim.out=true;partyNotice(g,victim.name+' was taken by the wolf.')}
 else partyNotice(g,'No one was taken tonight.')
 if(g.players.filter(p=>!p.out).length<=2)return partyEnd(g,'The wolf wins')
 partyPhase(g,'vote',100)
}
function nextClue(g){
 g.turn=g.whiteOrder?(g.whiteOrder.shift()??-1):g.players.findIndex((p,i)=>i>g.turn&&!p.out)
 if(g.turn<0&&g.talk<g.talks)return whitePass(g,g.talk+1)
 if(g.turn>=0)g.whiteLastTurn=g.players[g.turn].key
 partyPhase(g,g.turn<0?'vote':'clue',65)
}
function partyChoice(g){
 const a=g.players.filter(p=>p.choice===0).length,b=g.players.filter(p=>p.choice===1).length
 for(const p of g.players)if(p.choice!=null&&(p.choice===0?a:b)>=Math.max(a,b))p.score++
 partyReveal(g,g.question.replace('|',' or ')+' · '+a+' to '+b)
}
function partyTable(g){
 for(const p of g.players){
  p.answers??=Array(7).fill('')
  p.points=p.answers.map((v,i)=>{
   const w=matchParty(v)
   if(g.arabic?!v.trim():!w.startsWith(matchParty(g.letter))||w.length<2)return 0
   return g.players.some(other=>other!==p&&matchParty(other.answers?.[i]||'')===w)?5:10
  })
 }
 partyPhase(g,'review')
}
function partyPass(g){
 const ps=g.players,p=ps[g.turn]
 if(!partyDraw(g,p))return partyScore(g,'Deck emptied')
 partyNotice(g,p.name+' drew a card.')
 g.turn=(g.turn+1)%ps.length;partyPhase(g,'cards',50)
}
function partyExpire(g){
 switch(g.phase){
 case 'cards':return partyPass(g)
 case 'night':return partyNight(g)
 case 'clue':return nextClue(g)
 case 'last':return whiteResult(g,false)
 case 'vote':return partyVote(g)
 case 'table':return partyTable(g)
 case 'choice':return partyChoice(g)
 case 'draw':case 'race':return partyReveal(g,'Time up · '+g.word)
 case 'reveal':return partyRound(g)
 }
}
function partyView(g,key,code,rev){
 const me=g.players.findIndex(p=>p.key===key),p=g.players[me],end=g.phase==='end',table=g.phase==='review'||end
 const {game,phase,step,round,turn,chat,summary,letter,question,arabic,top,lines,until}=g
 return {code,rev,me,game,phase,step,round,turn,cycles:g.cycles,talk:g.talk,talks:g.talks,clues:g.clues,chat,summary,letter,question,arabic,top,lines,until,now:Date.now(),
  role:p.role,hand:p.hand,answers:p.answers,choice:p.choice,vision:p.vision,vote:p.vote,
  word:end||game===1&&p.role==='Insider'||phase==='draw'&&turn===me?g.word:undefined,
  players:g.players.map(x=>({name:x.name,score:x.score,out:x.out,count:x.hand?.length,role:end?x.role:undefined,
   voted:phase==='vote'&&x.vote!=null,choice:phase==='reveal'||end?x.choice:undefined,
   answers:table?x.answers:undefined,points:table?x.points:undefined}))
 }
}
function partyMove(g,me,b){
 const ps=g.players,p=ps[me],a=b.move,n=b.value,phase=g.phase,t=ps[n]
 const text=cleanParty(n),target=Number.isInteger(n)&&t&&t!==p&&!t.out
 if(a==='reset'&&!me){partyReset(g,g.game);return}
 if(a==='chat'&&text&&(!p.out||phase==='end')&&phase!=='night'){
  partyNotice(g,text,p.name);return
 }
 if(phase==='lobby'&&!me){
  if(a==='remove'&&target){
   g.removed.push(t.key);ps.splice(n,1);g.step++
   partyNotice(g,t.name+' was removed by the host.');return
  }
  if(a==='select'&&Number.isInteger(n)&&partyMin[n])return partyReset(g,n)
  if(a==='start'&&ps.length>=partyMin[g.game]){
   if(g.game===3||g.game===1){
    const cycles=b.cycles??1
    if(!Number.isInteger(cycles)||cycles<1||cycles>10)throw Error('Choose 1 to 10 rounds.')
    if(g.game===1){
     const talks=b.talks??1
     if(!Number.isInteger(talks)||talks<1||talks>5)throw Error('Choose 1 to 5 talking rounds.')
     g.talks=talks
    }
    g.cycles=cycles
    if(g.game===3&&(g.sketchHistory?.length||0)+cycles*ps.length>sketchWords.length)g.sketchHistory=[]
   }
   g.arabic=n==='ar';partyRound(g);return
  }
 }
 if(phase==='reveal'&&!me&&a==='next')return partyRound(g)
 if(phase==='review'&&!me){
  if(a==='reject'&&Number.isInteger(n)&&n>=0&&n<ps.length*7){
   const q=ps[Math.floor(n/7)],i=n%7
   if(q.points[i])q.points[i]*=-1
   return
  }
  if(a==='next'){
   for(const q of ps)q.score+=q.points.reduce((s,v)=>s+Math.max(0,v),0)
   return partyReveal(g,'Letter '+g.letter+' scored')
  }
 }
 if(p.out)throw Error('Watch until the next game.')
 if(phase==='night'&&a==='vote'&&target&&p.role!=='Villager'&&p.vote==null){
  p.vote=n
  if(p.role==='Seer')p.vision=t.name+(t.role==='Wolf'?' is the wolf.':' is human.')
  if(ps.every(x=>x.out||x.role==='Villager'||x.vote!=null))partyNight(g)
  return
 }
 if(phase==='vote'&&a==='vote'&&target){
  p.vote=n
  if(ps.every(x=>x.out||x.vote!=null))partyVote(g)
  return
 }
 if(phase==='clue'&&g.turn===me&&(a==='spoken'||(a==='answer'&&text))){
  if(a==='answer'&&p.role==='Insider'&&matchParty(text).includes(matchParty(g.word)))throw Error('Keep the word secret.')
  g.clues??=[]
  g.clues.push({name:p.name,talk:g.talk,text:a==='spoken'?'Spoken clue':text});nextClue(g);return
 }
 if(phase==='last'&&g.turn===me&&a==='answer'&&text){
  return whiteResult(g,matchParty(text)===matchParty(g.word))
 }
 if(phase==='cards'&&me===g.turn){
  if(a==='pass')return partyPass(g)
  if(a==='play'&&Number.isInteger(n)&&p.hand[n]){
   const card=p.hand[n],[color,symbol]=card.split(' ')
   if(color!==g.top.split(' ')[0]&&symbol!==g.top.split(' ')[1])throw Error('Match the color or symbol.')
   g.deck.push(g.top);g.top=card;p.hand.splice(n,1)
   const pair=p.hand.indexOf(card)
   if(pair>=0){g.deck.push(p.hand.splice(pair,1)[0]);partyNotice(g,p.name+' played a matching pair!')}
   if(!p.hand.length){p.score++;return partyEnd(g,p.name+' cleared their hand!')}
   g.turn=symbol==='Sun'?me:(me+1)%ps.length
   if(symbol==='Rain')partyDraw(g,ps[g.turn])
   partyPhase(g,'cards',50);return
  }
 }
 if(phase==='draw'&&g.turn===me){
  if(a==='clear'){g.lines=[];return}
  if(a==='ink'&&Array.isArray(n)&&n.length<=120&&n.length&&n.every(v=>Number.isInteger(v)&&v>=0&&v<180000)){
   if(g.lines.length>=200||JSON.stringify(g.lines).length>42000)throw Error('Canvas full. Clear it to continue.')
   g.lines.push([Number.isInteger(b.color)&&b.color>=0&&b.color<6?b.color:0,n]);return
  }
 }
 if((phase==='race'||phase==='draw'&&me!==g.turn)&&a==='answer'&&text){
  if(matchParty(text)===matchParty(g.word)){
   p.score+=10;if(phase==='draw')ps[g.turn].score+=5
   return partyReveal(g,p.name+' got it · '+g.word)
  }
  if(phase==='draw')partyNotice(g,text,p.name)
  else throw Error('Try again!')
  return
 }
 if(phase==='choice'&&a==='choose'&&(n===0||n===1)){
  p.choice=n
  if(ps.every(q=>q.choice!=null))partyChoice(g)
  return
 }
 if(phase==='table'&&['fill','stop'].includes(a)&&Array.isArray(n)&&n.length===7){
  p.answers=n.map(x=>cleanParty(x,36))
  if(a==='stop'){
   if(g.arabic){
    if(!p.answers.every(Boolean))throw Error('Fill all seven categories before stopping.')
   }else if(!p.answers.every(x=>matchParty(x).length>1&&matchParty(x).startsWith(matchParty(g.letter))))throw Error('Complete every category with the round letter.')
   partyNotice(g,p.name+' finished first.');partyTable(g)
  }
  return
 }
 throw Error('That move is unavailable.')
}
async function partyApi(db,key,b){
 const now=Date.now(),sql=(q,...args)=>db.prepare(q).bind(...args)
 const code=b.move==='create'?randomCode().slice(0,8):cleanParty(b.code,12).toUpperCase()
 const name=cleanParty(b.name,22)
 if(!/^[A-Z2-9]{8}$/.test(code))return fail('Enter the eight-character game code.')
 if(b.move==='create'){
  if(!name||!Number.isInteger(b.game)||!partyMin[b.game])return fail('Choose a game and player name.')
  if(!await allowed(db,'arcade:'+key,20,600000))return fail('Please wait before creating more rooms.',429)
  await sql('DELETE FROM game_rooms WHERE expires<?',now).run()
  const g={players:[{name,key}],step:0}
  partyReset(g,b.game)
  await sql('INSERT INTO game_rooms VALUES(?,?,?,?)',code,now+14400000,1,JSON.stringify(g)).run()
  return json(partyView(g,key,code,1))
 }
 for(let retry=0;retry<6;retry++){
  const row=(await sql('SELECT body,rev FROM game_rooms WHERE code=? AND expires>?',code,now).all()).results[0]
  if(!row)return fail('Game room closed or expired.',404)
  const g=JSON.parse(row.body),me=g.players.findIndex(x=>x.key===key)
  if(me<0&&b.move!=='join')return fail('You are no longer in this game.',403)
  const expired=g.until&&Date.now()>=g.until
  if(b.move==='join'&&me<0){
   if(g.removed?.includes(key))return fail('You have been removed from this room.',403)
   if(g.phase!=='lobby'||!name||g.players.length>=8)return fail('Wait for an open lobby with a free seat.')
   if(g.players.some(p=>p.name.toLowerCase()===name.toLowerCase()))return fail('Choose a different player name.')
   g.players.push({key,name,score:0})
  }else if(b.move==='leave'){
   g.players.splice(me,1)
   if(!g.players.length){
    if((await sql('DELETE FROM game_rooms WHERE code=? AND rev=?',code,row.rev).run()).meta.changes)return json({left:true})
    continue
   }
   if(g.phase!=='lobby')partyReset(g,g.game)
   else g.step++
   partyNotice(g,'A player left. Lobby open.')
  }else if(!me&&b.move==='reset'&&b.step<=g.step&&b.step>=g.step-1){
   // A winning guess may reach the room while the host confirms leaving the round.
   partyReset(g,g.game)
  }else if(expired)partyExpire(g)
  else if(b.move==='poll'||b.move==='join'||b.step!==g.step){
   const view=b.move==='poll'&&b.rev===row.rev?{same:true}:partyView(g,key,code,row.rev)
   if(b.move==='poll'||b.move==='join'){
    const calls=(await sql('SELECT body FROM study_rooms WHERE code=? AND expires>?','GC'+code,now).all()).results[0]
    const media=calls&&JSON.parse(calls.body)
    view.callers=media?.game===code?media.members.filter(m=>m.call&&!m.gone&&now-m.seen<60000&&g.players.some(p=>p.key===m.id)).map(m=>m.alias):[]
   }
   return json(view)
  }else{
   try{partyMove(g,me,b)}catch(e){return fail(e.message)}
  }
  const ok=await sql('UPDATE game_rooms SET body=?,rev=rev+1 WHERE code=? AND rev=?',JSON.stringify(g),code,row.rev).run()
  if(ok.meta.changes)return json(b.move==='leave'?{left:true}:partyView(g,key,code,row.rev+1))
 }
 return fail('Room busy. Try that move again.',409)
}
