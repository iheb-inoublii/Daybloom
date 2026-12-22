let mixBus=null
function sharedSpace(r){
 const hands=r.members.filter(m=>m.hand||m.reaction).map(m=>esc(m.alias)+' '+(m.hand?'✋':'')+esc(m.reaction)).join(' · ')
 const rows=r.shared||[]
 return '<section class="card gap">'+title('Room workspace',btn('lifeHand',selfMember()?.hand?'Lower hand':'✋ Raise hand','soft'))+
 strip(...['👏','💡','❤️','👍','🎉'].map((emoji,i)=>btn('lifeReact:'+i,emoji,'outline')),btn('lifeShared:task','+ Task','soft'),btn('lifeShared:note','+ Note','soft'))+
 (hands?'<div role="status" class="question">'+hands+'</div>':'')+
 (rows.map(item=>'<div class="plusRow sharedLine">'+(item.kind==='task'?btn('lifeTick:'+item.id,item.done?icon('check',15):'','check',item.done?'Reopen':'Complete'):icon('notebook-pen',18))+'<div><b style="white-space:pre-wrap;'+(item.done?'text-decoration:line-through':'')+'">'+esc(item.text)+'</b><small>'+esc(item.name)+'</small></div>'+(item.kind==='note'?ib('lifeEdit:'+item.id,'pencil','Edit note'):'')+(r.admin||r.me===item.by?ib('lifeDrop:'+item.id,'trash-2','Remove'):'')+'</div>').join('')||blank('Add shared tasks and notes. All current and future room members can see them and edit notes.'))+'</section>'
}
function roomOptions(create){
 return (create?select('Access','access',['Private','Password','Public'],'Private')+blank('Private rooms use a code. Password rooms require both. Public rooms list the room name and code for signed-in people while the host is active.'):'')+
 field('Room password (password rooms only)','password','','password','maxlength=100 autocomplete="new-password" placeholder="10–100 characters"')
}
function stopMix(){
 if(mixBus){clearInterval(mixBus.beat);mixBus.ctx.close().catch(()=>{});mixBus=null}
}
function mixer(){
 if(!mixBus){
 const ctx=new AudioContext(),levels=[0,0,0,0],outputs=levels.map(()=>{const g=ctx.createGain();g.gain.value=0;g.connect(ctx.destination);return g})
 const rain=ctx.createGain();rain.connect(outputs[0]);softShower(ctx,rain)
 const tone=(k,hz,t,d,v,type='sine',end=hz)=>{
 const o=ctx.createOscillator(),gain=ctx.createGain()
 o.type=type;o.frequency.value=hz;o.frequency.exponentialRampToValueAtTime(end,t+d)
 o.connect(gain);gain.connect(outputs[k]);gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(v,t+.025);gain.gain.exponentialRampToValueAtTime(.0001,t+d);o.start(t);o.stop(t+d+.02)
 }
 let index=0
 const beat=setInterval(()=>{
 const t=ctx.currentTime
 if(levels[1]){const n=[220,330,415,494,330,277,370,415][index%8];tone(1,n,t,3,.09);tone(1,n*2,t,1,.024)}
 if(levels[2]&&Math.random()<.24){const n=1600+Math.random()*800;tone(2,n,t,.19,.021,'sine',n*1.36);tone(2,n*1.14,t+.22,.15,.016,'sine',n*.92)}
 if(levels[3]){tone(3,110,t,4,.038,'triangle');tone(3,165,t,4,.035)}
 index++
 },880)
 mixBus={ctx,outputs,beat,levels}
 }
 mixBus.ctx.resume()
 dialog('Personal sound mixer',blank('Only you hear these layers. They keep playing across sections until you stop the mixer or leave the room.')+['Rain','Piano','Birdsong','Low synth'].map((s,i)=>'<label>'+s+'<input type="range" min="0" max="1" step=".05" data-layer="'+i+'" value="'+mixBus.levels[i]+'"></label>').join('')+btn('lifeSilence','Stop mixer','outline'))
 for(const el of $$('dialog [data-layer]'))el.oninput=()=>{const i=+el.dataset.layer;mixBus.levels[i]=+el.value;mixBus.outputs[i].gain.setTargetAtTime(+el.value,mixBus.ctx.currentTime,.075);paintMusicStrip()}
}
async function studioExtra(a,id){
 if(a==='lifeBrowse'){
 const list=(await requestRoom('publicRooms')).rooms
 dialog('Public rooms',blank('Search by subject or language in the room title. Anyone signed in can join. Keep private information out of public rooms.')+'<input type="search" id="betaRoom" placeholder="German, coding, maths…" aria-label="Filter public rooms"><div id="betaRooms"></div>'+btn('betaFeedback','Report a problem','link'))
 const filter=$('#betaRoom')
 filter.oninput=()=>{$('#betaRooms').innerHTML=list.filter(r=>String(r.title).toLowerCase().includes(filter.value.toLowerCase().trim())).map(r=>listRow(r.title,r.size+' / 8 members',btn('lifeEnter:'+r.code,'Join','soft'))).join('')||blank('No matching rooms right now.')}
 filter.oninput()
 return
 }
 if(a==='lifeEnter')return roomForm(false,id)
 if(!room)return
 const send=details=>command('workspace',details)
 const item=room.shared?.find(x=>x.id===id)
 if(a==='lifeResize'){
 const dock=$('#callDock')
 dock.style.width=dock.dataset.large==='1'?'':'min(90vw, 430px)'
 dock.dataset.large=dock.dataset.large==='1'?'0':'1'
 dock.style.left=dock.style.top=dock.style.bottom=dock.style.right=''
 return
 }
 if(a==='lifeHand')return send({action:'hand',value:!selfMember()?.hand})
 if(a==='lifeReact')return send({action:'reaction',value:['👏','💡','❤️','👍','🎉'][+id]})
 if(a==='lifeTick'&&item)return send({action:'toggle',id,value:!item.done})
 if(a==='lifeDrop'&&item)return dialog('Remove shared item?',blank(esc(item.text)),()=>send({action:'remove',id}).catch(e=>toast(e.message)),'Remove')
 if(a==='lifeShared'||a==='lifeEdit'&&item){
 const task=id==='task',code=room.code
 dialog(task?'Shared task':'Shared note',task?field('Task','text','','text','required maxlength=150'):'<label>Note<textarea required name="text" rows="6" maxlength="1200">'+esc(item?.text)+'</textarea></label>',v=>{
 if(room?.code!==code)return toast('Room changed')
 const form=modal.querySelector('form')
 send({action:item?'edit':'add',kind:id,id:item?.id,text:v.text,version:item?.version}).then(()=>{if(form.isConnected)modal.close()}).catch(e=>toast(e.message))
 return false
 })
 }
 if(a==='lifeSilence'){stopMix();modal.close();paintMusicStrip();return}
 if(a==='lifeMix')mixer()
 if(a==='lifeBlur'){
 const cam=localDevices.cam
 if(!cam)return toast('Turn on your camera first.')
 if(!cam.getCapabilities?.().backgroundBlur?.includes(true))return toast('Camera blur is unavailable in this browser. Check system camera effects.')
 await cam.applyConstraints({...cam.getConstraints(),backgroundBlur:{exact:!cam.getSettings().backgroundBlur}})
 toast(cam.getSettings().backgroundBlur?'Background blur on':'Background blur off')
 }
}
function roomScene(i){
 const fire=i===5,cafe=i===6
 const extra=fire?'<div class="hearth"><i></i><i></i><i></i></div>':cafe?'<div class="cafe"><i></i></div>':''
 return '<div class="scenery theme'+i+'">'+landscape+extra+'</div>'
}
document.addEventListener('pointerdown',e=>{
 const handle=e.target.closest?.('[data-dragcall]')
 if(!handle)return
 const dock=$('#callDock'),rect=dock.getBoundingClientRect()
 handle.setPointerCapture(e.pointerId)
 handle.onpointermove=ev=>{
 const clamp=(n,max)=>Math.max(4,Math.min(n,max-4))
 dock.style.left=clamp(rect.left+ev.clientX-e.clientX,innerWidth-dock.offsetWidth)+'px'
 dock.style.top=clamp(rect.top+ev.clientY-e.clientY,innerHeight-dock.offsetHeight)+'px'
 dock.style.bottom=dock.style.right='auto'
 }
 handle.onlostpointercapture=()=>{handle.onpointermove=null}
})
window.addEventListener('resize',()=>{const d=$('#callDock');if(d?.style)d.style.cssText=''})

