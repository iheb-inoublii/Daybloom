// Sites continues to own the optional ChatGPT sign-in. Daybloom profiles
// unlock a private signing key on the device. Only signed requests use it.
const siteAccount=account,bytes=s=>new TextEncoder().encode(s)
const b64=v=>btoa(String.fromCharCode(...new Uint8Array(v)))
const bin=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const hexHash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(s))),v=>v.toString(16).padStart(2,'0')).join('')
const curve={name:'ECDSA',namedCurve:'P-256'}
let profile=null,authBusy=false
const logouts=typeof BroadcastChannel==='function'?new BroadcastChannel('daybloom-signout'):null
if(logouts)logouts.onmessage=e=>{if(account&&e.data===account){quietRoom();spLogout();tutorAuth=null;signedOut=true;location.replace('/welcome')}}
const sessionMarker=()=>document.cookie?.split('; ').find(s=>s.startsWith('__Host-daybloom-window='))?.split('=')[1]
function clearMarker(){
 document.cookie='__Host-daybloom-window=; Max-Age=0; Path=/; Secure; SameSite=Strict'
}
async function saveSession(opened,remember){
 // The cookie contains a random browser lifetime marker only. Signing keys stay in IndexedDB.
 await deviceKey('delete')
 clearMarker()
 if(remember)return deviceKey('save',opened)
 const windowId=crypto.randomUUID()
 document.cookie='__Host-daybloom-window='+windowId+'; Path=/; Secure; SameSite=Strict'
 if(sessionMarker()!==windowId)throw Error('Cookies unavailable')
 await deviceKey('save',{...opened,windowId})
}
async function restoredSession(){
 const saved=await deviceKey('get').catch(()=>null)
 if(!saved)return null
 if(saved.expires>Date.now()&&(!saved.windowId||saved.windowId===sessionMarker()))return saved
 await deviceKey('delete').catch(()=>{})
 return null
}
function deviceKey(action='get',value){
 return new Promise((resolve,reject)=>{
  const dbreq=indexedDB.open('daybloom-device',1)
  dbreq.onupgradeneeded=()=>dbreq.result.createObjectStore('credentials')
  dbreq.onerror=()=>reject(dbreq.error)
  dbreq.onsuccess=()=>{
   const db=dbreq.result
   try{
    let t=db.transaction('credentials',action==='get'?'readonly':'readwrite'),st=t.objectStore('credentials')
    if(action==='delete')st.delete('snapshot')
      if(action==='snapshot'){
       const get=st.get('active')
       get.onsuccess=()=>{
        if(!profile||!get.result||get.result.id!==profile.id||get.result.token!==profile.token||signedOut){t.abort();return}
        if(value)st.put(value,'snapshot');else st.delete('snapshot')
       }
       t.oncomplete=()=>{db.close();resolve()}
       t.onabort=()=>{db.close();reject(new Error('Device session changed'))}
       return
      }
      const q=action==='save'?st.put(value,'active'):action==='delete'?st.delete('active'):st.get('active')
    const snapshot=action==='get'?st.get('snapshot'):null
     t.oncomplete=()=>{db.close();if(q.result&&snapshot?.result)q.result.snapshot=snapshot.result;resolve(q.result)}
    t.onabort=()=>{db.close();reject(t.error)}
   }catch(e){db.close();reject(e)}
  }
 })
}
async function accountCall(action,details){
 let r=await fetch('/api/profile/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(details),cache:'no-store',signal:AbortSignal.timeout(20000)})
 let result=await r.json()
 if(!r.ok)throw Error(result.error||'Try again in a moment.')
 return result
}
async function openKey(handle,password,create,check=null,proofOnly=false){
 const salt=create?crypto.randomUUID():(await accountCall('salt',{handle})).salt
 const algo={name:'PBKDF2',hash:'SHA-256',salt:bytes('Daybloom v1/'+handle+'/'+salt),iterations:600000}
 const seed=await crypto.subtle.importKey('raw',bytes(password.normalize('NFC')),'PBKDF2',false,['deriveBits'])
 const secret=b64(await crypto.subtle.deriveBits(algo,seed,256))
 const proof=await hexHash('proof/'+secret)
 if(proofOnly)return proof
 const enc=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',bytes('wrap/'+secret)),'AES-GCM',false,['encrypt','decrypt'])
 let user,privateBytes
 if(create){
  let pair=await crypto.subtle.generateKey(curve,true,['sign','verify'])
  privateBytes=await crypto.subtle.exportKey('pkcs8',pair.privateKey)
  const pub=b64(await crypto.subtle.exportKey('raw',pair.publicKey)),iv=crypto.getRandomValues(new Uint8Array(12))
  const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:bytes(handle)},enc,privateBytes)
  const sealed=b64([...iv,...new Uint8Array(ciphertext)])
  user=await accountCall(check?.grant?'reset':'register',{handle,salt,proof,sealed,pub,check,grant:check?.grant})
 }else{
  user=await accountCall('unlock',{handle,proof})
  if(user.challenge){
   const code=await new Promise(resolve=>{dialog('Check your email',field('8-digit sign-in code','code','','text','required autofocus inputmode="numeric" pattern="[0-9]{8}"'),v=>resolve(v.code),'Verify');modal.addEventListener('close',()=>resolve(null),{once:true})})
   if(!code)throw Error('Sign-in cancelled.')
   user=await accountCall('unlock',{handle,proof,check:{code,id:user.challenge}})
  }
  const sealed=bin(user.sealed)
  privateBytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:sealed.slice(0,12),additionalData:bytes(handle)},enc,sealed.slice(12))
 }
 const key=await crypto.subtle.importKey('pkcs8',privateBytes,curve,false,['sign'])
 return {key,handle,token:user.token,id:user.uid,offset:user.now-Date.now(),expires:Date.now()+30*86400000}
}
async function signedOptions(path,opts){
 if(!profile)return opts
 const {id,key,offset}=profile,stamp=String(Date.now()+offset),nonce=crypto.randomUUID()
 const msg=JSON.stringify(['Daybloom v1',id,stamp,nonce,opts.method||'GET',path,opts.headers?.['X-File-Hash']||opts.body||''])
 const signature=b64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,bytes(msg)))
 return {...opts,headers:{...opts.headers,...profile.token?{'X-Device':profile.token}:{},'X-Bloom-ID':id,'X-Bloom-Time':stamp,'X-Bloom-Nonce':nonce,'X-Bloom-Signature':signature}}
}
async function personalFetch(path,opts){
 return fetch(path,await signedOptions(path,opts))
}
function accountPage(create=false,message=''){
 const words=create?['Create your account','Friends can find you by your unique @username. Your email stays private.']:['Welcome back','Sign in to pick up where you left off.']
 $('#app').innerHTML=`<main class="authShell"><div class="authPanel"><section class="authArt">${landscape}
 <div class="brand">${logo}Daybloom</div><div class="pitch"><h1>Make time for<br>what matters.</h1><p>Plan your day, build habits and study together in one place.</p></div></section>
 <section class="authBody"><div class="tabs">${btn('signIn','Sign in',create?'':'on')}${btn('signUp','Sign up',create?'on':'')}</div>
 <div class="betaWelcome"><b>Daybloom 4.1 · Public beta</b><p>Build a plan, review your cards and focus with friends.</p>${btn('betaTour','Try a guest day','soft')}${btn('betaTerms','Privacy & terms','link')}</div><h2>${words[0]}</h2><p>${words[1]}</p>
 <form id="credentials" method="post" autocomplete="on">
 <label>Username<input name="handle" autocomplete="username" autocorrect="off" autocapitalize="none" spellcheck="false" placeholder="Your username" maxlength="28" required></label>
 ${create?'<small role="status" id="handleHint">3–28 letters, numbers or underscores. Capitalization does not change your username.</small>'+emailBox():''}
 <label>Password<div class="passwordBox"><input name="password" type="password" autocomplete="${create?'new-password':'current-password'}" placeholder="${create?'At least 12 characters':'Your password'}" minlength="${create?'12':'1'}" maxlength="256" required>${btn('revealPassword','Show','soft','Show password')}</div></label>
 ${create?'<label>Confirm password<div class="passwordBox"><input type="password" name="confirm" autocomplete="new-password" placeholder="Repeat your password" maxlength="256" required>'+btn('revealConfirm','Show','soft','Show confirmation password')+'</div></label><small>'+(mailEnabled?'Check your email for an 8-digit verification code.':'Your email will be saved as unverified. Password recovery by email is unavailable until verification is set up.')+'</small>':''}
 ${create?'':btn('forgot','Forgot password?','link')}
 ${check('remember','Stay signed in for 30 days on this device',false)}<small>New tabs in this browser share your sign-in. Sign out on shared devices.</small>
 <div class="authError" role="alert">${esc(message)}</div>
 <button type="submit" class="primary">${create?(mailEnabled?'Send verification code':'Create account'):'Sign in'}</button>
 </form>
 <div class="orLine">or</div>
 <a class="auth outline" target="_top" id="siteLogin" href="${signLink}">Continue with ChatGPT</a>
 <small class="block">Already used Daybloom with ChatGPT? Choose that option to keep your existing data.</small></section></div></main>`
 let form=$('#credentials')
 for(const button of form.querySelectorAll('.passwordBox button')){
  const pw=button.previousElementSibling
  button.onclick=()=>{
   const visible=pw.type==='password'
   pw.type=visible?'text':'password'
   button.textContent=visible?'Hide':'Show'
   button.title=button.textContent+(pw.name==='confirm'?' confirmation password':' password')
   button.setAttribute('aria-label',button.title)
  }
 }
 if(create){
  const user=form.elements.handle,hint=$('#handleHint'),initial=hint.textContent
  let seq=0,delay
  user.oninput=()=>{
   clearTimeout(delay)
   const n=++seq,handle=user.value.trim().toLowerCase()
   hint.textContent=initial
   if(!/^[a-z0-9][a-z0-9_]{2,27}$/.test(handle))return
   delay=setTimeout(async()=>{
    try{
     const {available}=await accountCall('available',{handle})
     if(seq!==n)return
     hint.textContent=available?'@'+handle+' is available.':'@'+handle+' is taken. Try adding a number or an underscore.'
    }catch{if(seq===n)hint.textContent='We’ll check this username at signup.'}
   },550)
  }
 }
 $('[data-action="signUp"]').onclick=()=>{if(!authBusy&&!create)accountPage(true)}
 $('[data-action="signIn"]').onclick=()=>{if(!authBusy&&create)accountPage(false)}
 $('#siteLogin').onclick=async e=>{
 e.preventDefault();await deviceKey('delete').catch(()=>{});window.open(signLink,'_top')
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  if(authBusy)return
  const {handle:h,password:p,confirm,remember}=form.elements
  let handle=h.value.trim().toLowerCase(),err=form.querySelector('.authError'),submit=form.querySelector('[type=submit]')
  if(!/^[a-z0-9][a-z0-9_]{2,27}$/.test(handle)){err.textContent='Use 3–28 letters, numbers or underscores. Start with a letter or number.';return}
  if(create&&p.value.trim().length<12){err.textContent='Choose a password with at least 12 characters.';return}
  if(create&&p.value!==confirm.value){err.textContent='The passwords don’t match.';return}
  authBusy=true;err.textContent='';submit.disabled=true;submit.textContent=create?'Creating account…':'Signing in…'
  try{
   const checkInfo=create&&mailEnabled?await signupCheck(form.elements.email.value.trim(),handle):create?{email:form.elements.email.value.trim()}:null
   if(create&&mailEnabled&&!checkInfo){submit.disabled=false;submit.textContent='Send verification code';return}
   const opened=await openKey(handle,p.value,create,checkInfo)
   try{await saveSession(opened,remember.checked)}
   catch{toast('Allow cookies and site storage to share sign-in across tabs.')}
   history.replaceState(null,'','/')
   await beginAccount(opened)
  }catch(e){
   err.textContent=e.name==='Error'?e.message:'Could not connect. Check your connection and try again.'
   submit.disabled=false;submit.textContent=create?(mailEnabled?'Send verification code':'Create account'):'Sign in'
  }finally{authBusy=false}
 }
}
function lockAccount(){
 if(signedOut)return
 tutorAuth=null;signedOut=true;ready=false;data={};spLogout();modal.close();quietRoom();room=null
 if(profile)deviceKey('get').then(saved=>{if(saved?.id===profile.id)return deviceKey('delete')}).catch(()=>{}).finally(()=>location.replace('/welcome'))
 else location.replace('/welcome')
}
async function beginAccount(local){
 offlineDevice=!!local?.snapshot;if(local)delete local.snapshot
 profile=local||null
 account=profile?await hexHash('bloom:'+profile.id):siteAccount
 queueKey='daybloom-'+account;roomKey='studio-'+account
 pending=JSON.parse(localStorage[queueKey]||'{}')
 $('#app').innerHTML='<div class="loading">'+logo+'Daybloom</div>'
 sync()
}
async function startApp(){
 $('#app').innerHTML='<div class="loading">'+logo+'Daybloom</div>'
 let saved=await restoredSession()
 if(saved&&['/welcome','/signup'].includes(location.pathname))history.replaceState(null,'','/')
 if(!saved&&(location.pathname==='/welcome'||location.pathname==='/signup'||!siteAccount)){
  account=''
  accountPage(location.pathname==='/signup')
 }else await beginAccount(saved)
}
function signup(){
 if(profile){
  firstLoad=true
  change({kind:'prefs',id:'prefs',name:profile.handle,showStart:true})
  if(!modal.open)miniChoose(true)
  return
 }
 entrance('<h1>Make Daybloom yours</h1><p>Signed in with ChatGPT. Use this account to keep your planner, study notes and progress together.</p>'+btn('setup','Create my profile','primary')+'<a class="auth" target="_top" href="'+outLink+'">Use another account</a>')
}
function profileCard(){
 const p=prefs(),name=p.name||'My profile'
 const picture=p.photo&&/^data:image\/(jpeg|png|webp);base64,/.test(p.photo)?'<img alt="" src="'+esc(p.photo)+'">':esc(Array.from(name.trim())[0]?.toUpperCase()||'D')
 const info=file?'Local profile':profile?'@'+esc(profile.handle):'Signed in with ChatGPT'
 return btn('miniEditProfile','<span class="prefAvatar">'+picture+'</span><span class="prefIdentity"><b>'+esc(name)+'</b><small>'+info+'</small></span><span class="prefEdit">'+icon('pencil',15)+' Edit</span>','prefProfile','Edit profile')
}
document.addEventListener('click',async e=>{
 if(e.target.id!=='signout')return
 if(Object.keys(pending).length){e.preventDefault();toast('Wait for your changes to sync first.');sync();return}
 e.preventDefault()
 await disconnectPush().catch(()=>{})
 if(room)await requestRoom('depart').catch(()=>{})
 quietRoom();spLogout();sessionStorage.removeItem(roomKey)
 if(!profile){location.assign(outLink);return}
 if(profile){
  e.preventDefault()
  if(profile.token)await communityAPI('revoke',{id:await hexHash(profile.token)}).catch(()=>{})
  try{await deviceKey('delete')}catch{if(await deviceKey('get').catch(()=>null)){toast('Unable to sign out. Clear site data on this device.');return}}
  clearMarker();logouts?.postMessage(account);location.replace('/welcome')
 }
})

