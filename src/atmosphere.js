const bloomMotion=typeof document!=='undefined'&&document.documentElement&&typeof requestAnimationFrame==='function'?(()=>{
 const module={exports:{}},exports=module.exports
 /*ANIME*/
 return module.exports
})():null
let viewSignature='',photoTheme=null
function sampleScene(url){
 if(!url||url===photoTheme?.url)return
 const token=photoTheme={url}
 const img=new Image()
 img.onload=()=>{
  if(token!==photoTheme)return
  const canvas=document.createElement('canvas');canvas.width=canvas.height=32
  const ctx=canvas.getContext('2d')
  ctx.drawImage(img,0,0,32,32)
  const pixels=ctx.getImageData(0,0,32,32).data
  let x=0,y=0,sum=0
  for(let i=0;i<pixels.length;i+=4){
   const [r,g,b]=pixels.subarray(i,i+3)
   const range=Math.max(r,g,b)-Math.min(r,g,b)
   const angle=Math.atan2(Math.sqrt(3)*(g-b),2*r-g-b)
   const weight=range*pixels[i+3]/255
   x+=Math.cos(angle)*weight;y+=Math.sin(angle)*weight;sum+=weight
  }
  token.hue=sum<5000?212:(Math.atan2(y,x)*180/Math.PI+360)%360
  if(page==='Study rooms'&&roomUrls.cover?.url===url||prefs().wall===url)customize()
 }
 img.src=url
}
function colorScene(root,dark,p){
 const active=page==='Study rooms'&&room
 const url=active?room.cover&&roomUrls.cover?.url:p.wall
 if(url)sampleScene(url)
 else photoTheme=null
 const hue=(url&&photoTheme?.hue!=null)?photoTheme.hue:active?[255,163,27,222,204,16,34,214][room.theme]??255:({Violet:255,Ocean:210,Forest:163,Rose:338}[p.color]??255)
 const set=(name,val)=>root.style.setProperty('--'+name,val)
 set('shift',Math.round(hue-255)+'deg')
 const tone=(s,l)=>'hsl('+Math.round(hue)+' '+s+'% '+l+'%)'
 const sw=kits[p.color]||kits.Violet
 const custom=!!(active||url)
 const bright=hue>=30&&hue<=199
 set('accent',custom?tone(61,bright?26:hue<30||hue<=215||hue>280?38:46):sw[0])
 set('purple',dark?tone(80,81):custom?tone(66,bright?23:hue<30||hue<=215||hue>280?32:39):sw[1])
 set('tint',dark?tone(31,23):custom?tone(63,93):sw[2])
 set('canvas',tone(dark?24:42,dark?9:96))
 set('panel',tone(dark?22:47,dark?14:99))
 set('raised',tone(dark?20:42,dark?19:96))
 set('ink',tone(28,dark?95:15))
 set('muted',tone(15,dark?74:40))
 set('line',tone(dark?17:31,dark?26:88))
 set('wash',tone(58,dark?17:90))
 set('veil',tone(32,10))
 root.classList.toggle('scenic',custom)
 document.querySelector('meta[name=theme-color]')?.setAttribute('content',tone(24,dark?9:96))
}
let landscapeObserver
function moveScene(){
 if(!bloomMotion)return
 const stage=document.querySelector('.stage')
 if(stage&&(soundtrack?.id===3||!room.cover&&[4,7].includes(room.theme))&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const rain=document.createElement('div')
  rain.className=!room.cover&&room.theme===4?'shower winter':'shower';rain.setAttribute('aria-hidden','true')
  for(let i=0;i<42;i++){
   const drop=document.createElement('i')
   drop.style.left=Math.random()*105+'%'
   drop.style.animationDelay=-Math.random()*2+'s'
   drop.style.animationDuration=.85+Math.random()*.85+'s'
   rain.appendChild(drop)
  }
  stage.appendChild(rain)
 }
 if(typeof ResizeObserver==='function'){
  landscapeObserver??=new ResizeObserver(entries=>{
   for(const {target,contentRect:{width,height}} of entries){
    const sun=target.querySelector('circle[r="43"]')
    if(sun&&width&&height){
     const ratio=1160*height/(216*width)
     sun.setAttribute('transform','translate(839 93) scale('+Math.sqrt(ratio)+' '+1/Math.sqrt(ratio)+') translate(-839 -93)')
    }
   }
  })
  landscapeObserver.disconnect()
  document.querySelectorAll('.scenery>svg,.hero>svg').forEach(el=>landscapeObserver.observe(el))
 }
 const key=page+'|'+(page==='Study rooms'&&room?(room.cover?.id||room.theme):'')
 if(key===viewSignature)return
 const same=viewSignature.split('|')[0]===page
 viewSignature=key
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const targets=same?document.querySelectorAll('.stage>.scenery'):document.querySelectorAll('main header,main .hero,main .card,main .roomIntro')
 bloomMotion({targets:Array.from(targets).slice(0,8),opacity:[.55,1],translateY:[same?0:8,0],duration:430,delay:(_,i)=>i*34,easing:'easeOutCubic',complete:anim=>anim.animatables.forEach(({target})=>{target.style.removeProperty('transform');target.style.removeProperty('opacity')})})
}
let roomLevel=.55
document.addEventListener('input',e=>{
 if(e.target.id!=='ambientLevel'||!soundtrack)return
 roomLevel=Number(e.target.value)
 const status=$('#roomTune small');if(status)status.textContent=roomLevel?'Playing here':'Volume is zero'
 soundtrack.master.gain.cancelScheduledValues(soundtrack.ctx.currentTime)
 soundtrack.master.gain.setTargetAtTime(roomLevel*.32,soundtrack.ctx.currentTime,.06)
})
let showerBuffer=null
function softShower(ctx,master){
 const sr=24000,duration=22,buf=showerBuffer||ctx.createBuffer(2,sr*duration,sr)
 if(!showerBuffer){
 const left=buf.getChannelData(0),right=buf.getChannelData(1)
 // Render overlapping droplets onto a circular buffer. Each impact has a
 // soft broadband patter and a short, rising water resonance.
 for(let j=0;j<duration*440;j++){
  const start=Math.floor(Math.random()*buf.length)
  const close=Math.random()<.028,pan=Math.random()
  const decay=(close ? .023:.007)+Math.random()*.018
  const length=Math.floor(decay*sr*5)
  const amp=(close ? .64:.21)*(.28+.72*Math.random())*(.87+.13*Math.cos(start/buf.length*Math.PI*4))
  const pitch=2*Math.PI*(close?420+Math.random()*800:700+Math.random()*2000)/sr
  const l=amp*Math.sqrt(1-pan),r=amp*Math.sqrt(pan)
  let soft=0,base=0
  for(let i=0;i<length;i++){
   const k=(start+i)%buf.length,t=i/(sr*decay)
   soft+=.39*(Math.random()*2-1-soft);base+=.09*(soft-base)
   const hit=(soft-base+Math.sin(i*pitch*(1+.035*t))*(close ? .108:.036)*Math.exp(-t*1.6))*Math.exp(-t)*Math.min(1,i/38)
   left[k]+=l*hit;right[k]+=r*hit
  }
 }
 showerBuffer=buf
 }
 const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
 filter.type='lowpass';filter.frequency.value=3550;filter.Q.value=.45
 src.buffer=buf;src.loop=true;src.connect(filter);filter.connect(master)
 master.gain.setValueAtTime(0,ctx.currentTime)
 master.gain.linearRampToValueAtTime(roomLevel*.32,ctx.currentTime+1.3)
 src.start()
 return src
}
