const groveThemes=[
 ['Lavender lake','#9784ef','#ffddce','#a991dd','#605ba6','#38396c','#7672ad','#464d88'],
 ['Evergreen','#61bebe','#fff1b7','#86bda7','#378980','#155652','#70b88a','#346e60'],
 ['Golden hour','#f49880','#ffe799','#e89d77','#b66c58','#633d53','#df985e','#96564f'],
 ['Midnight','#15164c','#7565b4','#56529b','#363674','#171a46','#494285','#252954'],
 ['Snowfall','#90b3ce','#f8e9ff','#a6b8d5','#7189ac','#395576','#eaf7ff','#b8d3e6'],
 ['Fireplace','#702443','#ffbd70','#cc6958','#823c46','#3a223a','#a75946','#5a3040'],
 ['Café','#cd9476','#ffebbb','#be926c','#826451','#473640','#ac956b','#675547'],
 ['Rainy window','#516287','#b8d9dc','#809bb5','#506988','#283e5f','#628085','#37526b'],
 ['Cherry valley','#f7a4c7','#ffead5','#d891ae','#985683','#572e5d','#db8db0','#9e5e8a'],
 ['Aurora','#20265c','#52d6c3','#497ab1','#215782','#15274f','#358592','#184c60'],
 ['Honey meadow','#71bddc','#fff0ad','#b4c889','#67975b','#315641','#d5cb56','#86a950'],
 ['Moon garden','#302756','#dc98e3','#ad71bc','#654e99','#30274f','#835ea4','#53346f']
]
const groveCosts=[0,100,200,300,400,500,600,700,800,1000,1500,2000]
const grovePets=[['Cat','Mochi','#f5a459',0],['Rabbit','Clover','#fff1e0',0],['Puppy','Biscuit','#c98759',200],['Fox','Maple','#f67a3e',450],['Panda','Bamboo','#fff7eb',900],['Bear','Honey','#d6935e',1200],['Moon cat','Luna','#aca5fc',1750],['Axolotl','Pip','#ffb3cb',0],['Owl','Chai','#d6a475',100],['Dragon','Fern','#65d5b1',650],['Red panda','Rusty','#ef8751',1400],['Penguin','Pebble','#575f87',300]]
const groveShop=[['Flower beds',8,'Extra blossoms in the foreground'],['Lanterns',12,'Warm lights across the trees'],['Pet cottage',20,'A home beside the lake'],['Butterflies',15,'Visitors among the flowers']]
function groveArt(index,total,items){
 const [label,sky,haze,far,mid,deep,grass,bank]=groveThemes[index],built=i=>items?items.includes(i):!!data['groveBuild'+i]
 const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
 const pine=(x,y,h,color)=>'<path transform="translate('+x+' '+y+') scale('+h/100+')" d="M0 -100L-17 -59L-10 -61L-24 -30L-14 -34L-30 0H30L14 -34L24 -30L10 -61L17 -59Z" fill="'+color+'"/>'
 const night=[3,5,9,11].includes(index)
 return '<svg class="gpSky" viewBox="0 0 1000 300" preserveAspectRatio="xMidYMax slice" role="img" aria-label="'+label+'"><defs><linearGradient id="gpDay" x2="0" y2="1"><stop stop-color="'+sky+'"/><stop offset=".58" stop-color="'+haze+'"/><stop offset="1" stop-color="'+mid+'"/></linearGradient></defs><rect width="1000" height="300" fill="url(#gpDay)"/>'+
 (night?repeat(52,k=>'<circle class="gpStar" cx="'+(k*89%1000)+'" cy="'+(k*k*23%120)+'" r="'+(1+k%2)+'" fill="#fff4cc"/>'):'<path d="M25 92q54-8 104-10q34-50 72-15q46-14 69 14l80 11M599 59l71-7q33-44 66-9q49-11 60 8l92 8" fill="#fff" opacity=".36"/>')+
 '<circle cx="596" cy="88" r="62" fill="#fff7bf" opacity=".18"/><circle cx="596" cy="88" r="40" fill="#fff7ce"/>'+
 '<path d="M0 166L125 80L253 151L399 65L548 160L705 79L932 167L1000 80V210H0Z" fill="'+far+'"/><path d="M399 65L342 99L366 94L379 100L399 86L439 108L425 91L464 106ZM705 79L661 102L690 96L702 106L711 97L749 96Z" fill="#fff" opacity=".55"/>'+
 '<path d="M0 110Q217 94 360 159T760 144T1000 156V189H0Z" fill="'+mid+'"/><path d="M0 263V200L469 184L760 198L1000 169V270Z" fill="'+sky+'" opacity=".48"/>'+
 repeat(10,k=>'<rect x="'+(546+k*37%75)+'" y="'+(192+k*4)+'" width="'+(30+k*23%63)+'" height="2" rx="1" fill="#fffbd6" opacity=".55"/>')+
 repeat(36,k=>pine(k<18?k*25:1000-(k-18)*23,206,25+(k*37%60),mid))+
 '<path d="M0 171 Q270 170 470 213 Q80 208 0 255M1000 125Q804 180 625 210L1000 224" fill="'+deep+'"/>'+
 repeat(22,k=>pine(k<11?k*34:1000-(k-11)*33,222,70+(k*67%108),deep))+
 '<path d="M0 187Q380 248 600 226T1000 186V300H0" fill="'+grass+'"/><path d="M0 240Q350 303 620 262T1000 248V300H0Z" fill="'+bank+'"/>'+
 (built(2)?'<g transform="translate(614 164)"><rect x="-33" y="28" width="66" height="46" rx="5" fill="#ffdda5"/><path d="M-44 34L0 -5L44 34Z" fill="#c75348"/><path d="M-11 74V54a11 11 0 0122 0V74" fill="#6c3e45"/><circle cy="20" r="6" fill="#fff4a8"/></g>':'')+
 (built(1)?'<path d="M285 12Q491 113 727 14" stroke="'+deep+'" fill="none" stroke-width="2"/>'+repeat(13,k=>'<circle cx="'+(300+k*34)+'" cy="'+(22+43*Math.sin(k*Math.PI/12))+'" r="5" fill="#ffec93"/>'):'')+
 repeat(90,k=>'<path d="M'+(k*83%1000)+' '+(240+k*29%64)+'l-4 -8 6 5 4-9 -2 12" fill="'+(k%2?grass:deep)+'" opacity=".6"/>')+
 repeat(Math.min(36,Math.floor(total/40)+1)+(built(0)?18:0),k=>{
 const x=(k%2?1:-1)*(76+(k*59)%321)+500,y=266+(k*19)%37
 return '<g transform="translate('+x+' '+y+')"><path d="M0 0v-22M0 -6l-7 -6M0 -11l7 -6" stroke="'+deep+'" stroke-width="3"/><g fill="'+['#ff829c','#fff5dc','#ffbf48','#cbacff'][k%4]+'">'+repeat(5,m=>'<ellipse transform="translate(0 -23) rotate('+m*72+')" cy="-6" rx="4" ry="6"/>')+'<circle cy="-23" r="4" fill="#ffdb59"/></g></g>'})+
 (built(3)?repeat(6,k=>'<g transform="translate('+(330+k*67)+' '+(137+(k*41)%88)+')"><path class="gpWing" d="M0 0Q-16 -14 -10 1Q-9 10 0 2Q9 10 10 1Q16 -14 0 0" fill="'+(k%2?'#ffcd57':'#ffa8cd')+'"/></g>'):'')+
 (index===4||index===7||index===8?repeat(95,k=>'<path class="gpFall" d="M'+(k*91%1000)+' '+(k*47%320-30)+(index===7?'l-4 14':'l2 2')+'" stroke="'+(index===8?'#ffdfe8':'white')+'" stroke-width="'+(index===7?1:4)+'" stroke-linecap="round" opacity=".66"/>'):'')+'</svg>'
}
const groveBonus=()=>Math.floor(score().total/500)*10
const groveBalance=()=>Math.floor(score().total/5)+groveBonus()-sum(all('spent'),x=>x.cost)
const groveMax=()=>Math.max(0,groveBalance())
const groveFriend=i=>data['grovePet'+i]||{kind:'companion',id:'grovePet'+i,name:grovePets[i][1],bond:0}
const groveCurrent=()=>grovePets[prefs().buddy]?.[3]<=score().total?prefs().buddy:0
function garden(){
 const {total,level,streak}=score(),i=groveCurrent(),p=groveFriend(i),sceneId=groveCosts[prefs().scenery]<=total?prefs().scenery:0
 const tier=(Math.floor(total/500)+1)*500,goals=[[tier,'10 bonus coins'],...groveThemes.map((s,k)=>[groveCosts[k],s[0]]),...grovePets.map(s=>[s[3],s[0]+' companion'])].filter(x=>x[0]>total).sort((a,b)=>a[0]-b[0])
 const next=goals[0][0],prize=goals.filter(x=>x[0]===next).map(x=>x[1]).join(' + ')
 const todayXP=sum(Object.values(data).filter(x=>(x.finished||x.date)===day()),xp)
 const sceneArt='<div class="gpScene">'+groveArt(sceneId,total)+'<span class="gpPill">'+groveThemes[sceneId][0]+'</span><button type="button" class="gpPill sprPat" data-action="grovePat">♡ Pet me</button>'+btn('grovePat',grovePet(i,p.bond),'gpActor','Pet '+p.name)+'</div>'
 const levelCard='<section class="card gpMain">'+title('Level '+level+' · '+total+' XP',btn('groveLedger',icon('trophy',15)+groveMax()+(groveMax()===1?' coin':' coins'),'soft'))+progress(total%100)+'<div class="gpLine"><small>+'+todayXP+' XP today · '+streak+' day streak</small><small>'+(100-total%100)+' XP to level '+(level+1)+'</small></div>'+sceneArt+
 sprControls(i,p)+btn('dbGardens','Friends’ gardens','soft duoOpen')+'</section>'
 const path=pane('Next reward','<div class="gpGoal"><b>'+esc(prize)+'</b><small>'+total+' / '+next+' XP</small>'+progress(total*100/next)+'<small>'+(next-total)+' XP to go</small></div>'+
 '<p>Every 100 XP adds a level. Every 500 XP earns 10 bonus coins, with no final level.</p>'+strip(btn('grovePath','All milestones','soft'),btn('groveLedger','XP breakdown','outline')))
 const shop=pane('Garden upgrades',groveShop.map(([name,cost,desc],k)=>listRow(name,desc,data['groveBuild'+k]?'<b class="gpOwned">Built</b>':btn('groveBuild:'+k,cost+' coins','soft'))).join(''))
 const scenes=pane('Landscapes','<div class="gpSwatches">'+groveThemes.map(([name,sky,haze,far,mid,deep],k)=>btn('moreScene:'+k,'<i style="background:linear-gradient(145deg,'+sky+','+haze+' 55%,'+mid+' 56%,'+deep+')"></i><b>'+name+'</b><small>'+(sceneId===k?'Selected':total>=groveCosts[k]?'Use scene':groveCosts[k]+' XP')+'</small>',sceneId===k?'gpSelected':'')).join('')+'</div>')
 return '<div class="stack"><div class="gpSplit">'+levelCard+'<div class="stack">'+path+season3()+shop+'</div></div>'+btn('dbSpace','Decorate my study room','soft')+dbPetShop()+scenes+
 pane('Streak & badges',strip(tool('Badges','award','Badges'),tool('RestDay','moon',data['rest'+day()]?'Cancel rest day':'Rest today'))+blank('A rest day protects the daily streak without earning XP.'))+
achievements()+pane('Personal rewards',all('prize').map(x=>listRow(x.name,x.cost+' coins',ib('morePrize:'+x.id,'pencil','Edit reward')+btn('moreBuy:'+x.id,'Redeem','soft'))).join('')||blank('Choose a reward you will enjoy, such as a movie night.'),tool('Prize','plus','Add reward'))+
 pane('Redeemed',all('spent').reverse().slice(0,20).map(x=>listRow(x.name,dateLabel(x.date)+' · '+x.cost+' coins')).join('')||blank('Redeemed rewards will appear here.'))+'</div>'
}
function groveReact(message){
 const actor=$('.gpActor')||$('.dayFriend')
 if(actor&&typeof actor.animate==='function'&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
 actor.animate([{transform:'translateY(0)'},{transform:'translateY(-13%) rotate(5deg)'},{transform:'translateY(0)'}],{duration:420})
 actor.classList.remove('happy');void actor.offsetWidth;actor.classList.add('happy');setTimeout(()=>actor.classList.remove('happy'),1300)
 let heart=document.createElement('span');heart.textContent='♥';actor.appendChild(heart);setTimeout(()=>heart.remove(),1500)
 }
 toast(message)
}
function groveAction(a,id){
 const {total}=score(),i=groveCurrent(),p=groveFriend(i),k=+id
 if(['groveMeal','groveSnack','groveBath','grovePlay','groveRest','groveWalk','groveJournal','groveTrail','groveCraft'].includes(a))return sprAction(a,k,i,p)
 if(a==='groveLedger'){
 const categories={questBonus:'Daily quests',focus:'Focus sessions',task:'Completed tasks',review:'Recalled cards',set:'Exercise entries',weight:'Weigh-ins',habitDay:'Habits',detox:'Phone breaks'}
 return dialog('XP & coins',metrics([['Total XP',total],['Earned',Math.floor(total/5)+groveBonus()],['Spent',sum(all('spent'),x=>x.cost)]])+Object.entries(categories).map(([kind,name])=>{const rows=all(kind).filter(x=>xp(x));return listRow(name,rows.length+' × '+(kind==='focus'?20:kind==='task'?10:5)+' XP','<b>'+sum(rows,xp)+' XP</b>')}).join('')+blank('Each 5 XP earns one coin. Level bonuses added '+groveBonus()+' coins. Spending leaves XP intact. Undoing activities reverses earnings and can relock rewards.')+(groveBalance()<0?blank('Earn '+(-groveBalance())+' coins to cover reversed earnings before spending again.'):''))
 }
 if(a==='grovePath'){
 const levels=[...new Set([...groveCosts,...grovePets.map(x=>x[3]),...Array.from({length:5},(_,n)=>500*(n+1)),(Math.floor(total/500)+1)*500])].sort((a,b)=>a-b)
 return dialog('Garden milestones',blank('New levels continue every 100 XP. Bonus coins are paid automatically at every 500 XP.')+levels.map(n=>listRow(n+' XP',[...groveThemes.filter((s,j)=>groveCosts[j]===n).map(x=>x[0]),...grovePets.filter(x=>x[3]===n).map(x=>x[0]),...(n&&n%500===0?['10 coins']:[])].join(' · '),icon(total>=n?'check':'lock',18))).join(''))
 }
 if(a==='grovePick')return dialog('My pets','<div class="gpPets">'+grovePets.map(([type,name,color,cost],j)=>btn('groveAdopt:'+j,grovePet(j,groveFriend(j).bond)+'<b>'+esc(groveFriend(j).name)+'</b><small>'+type+' · '+(cost>total?cost+' XP':j===i?'Active':'Choose')+'</small>',j===i?'gpSelected':'')).join('')+'</div>'+blank('Switch pets anytime. Each keeps its own name, hearts and accessories.'))
 if(a==='groveAdopt'){
 if(grovePets[k][3]>total)return toast((grovePets[k][3]-total)+' more XP to unlock.')
 modal.close();change({...prefs(),buddy:k});return groveReact('Welcome, '+groveFriend(k).name+'!')
 }
 if(a==='groveRename')return dialog('Name your pet',field('Pet name','petName',p.name,'text','required maxlength=24'),v=>change({...groveFriend(i),name:v.petName}))
 if(a==='grovePat')return groveReact(p.name+' is happy to see you!')
 if(a==='groveFeed'){
 const paid=p.fed===day()
 function feed(){
 const current=groveFriend(i)
 if(!paid&&current.fed===day())return
 if(paid&&groveMax()<2){toast('You need 2 coins.');return}
 const fav=Number.isInteger(k)&&k===[2,1,3,0,1,2,0,3,2,3,0,1][i]
 change({...current,bond:current.bond+1,fed:day(),...fav?{favorite:k}:{}},...paid?[{kind:'spent',date:day(),cost:2,id:uid(),name:'Treat for '+current.name}]:[])
 groveReact(fav?current.name+' loves '+sprMeals[k]+'! +1 heart':'Delicious! +1 heart')
 }
 return paid?dialog('Give a treat?',blank(esc(p.name)+' already had a free meal today. Spend 2 coins for one more heart?'),feed,'Feed · 2 coins'):feed()
 }
 if(a==='groveBuild'){
 const [name,cost,desc]=groveShop[k],key='groveBuild'+k
 if(groveMax()<cost)return toast('Earn '+(cost-groveMax())+' more coins.')
 return dialog('Build '+name.toLowerCase()+'?',blank(desc+'. This permanent upgrade costs '+cost+' coins.'),()=>{
 if(data[key]||groveMax()<cost)return
 change({kind:'spent',date:day(),id:key,name,cost});$('.gpScene')?.scrollIntoView?.({block:'center'});toast(name+' added to your garden.')
 },'Build · '+cost+' coins')
 }
}
