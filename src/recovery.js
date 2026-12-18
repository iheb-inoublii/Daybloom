const mailEnabled=/*MAIL*/
const emailBox=(value='')=>field('Email address','email',value,'email','required autocomplete="email" placeholder="you@example.com" maxlength=254')
async function recoveryCall(op,body={}){
 const res=await personalFetch('/api/recovery/'+op,{method:'POST',headers:{'X-Daybloom':account,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)})
 if(res.status===401){lockAccount();throw Error('Sign in again')}
 let result=await res.json()
 if(!res.ok)throw Error(result.error||'Please try again.')
 return result
}
function mailStep(title,html,action,label){
 dialog(title,html+'<div role="alert" class="authError"></div>',v=>{
  const submit=modal.querySelector('[type=submit]'),err=modal.querySelector('.authError')
  if(submit.disabled)return false
  submit.disabled=true;submit.textContent='Please wait…';err.textContent=''
  action(v,()=>modal.open&&submit.isConnected).catch(e=>{err.textContent=e.message||'Try again.'}).finally(()=>{submit.disabled=false;submit.textContent=label})
  return false
 },label)
}
function codePage(purpose,email,id,action){
 const msg=purpose==='reset'?'If this email is linked to an account, we’ve sent a code to ':'We sent a code to '
 mailStep('Check your inbox','<p>'+msg+'<b>'+esc(email)+'</b>. Enter it within 10 minutes. To request another code, close this window and start again.</p>'+field('8-digit code','code','','text','required inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{8}" maxlength=8 autofocus'),async({code},current)=>action({id,code},current),'Verify code')
}
function signupCheck(email,handle){
 return new Promise((resolve,reject)=>{
  accountCall('send',{email,purpose:'signup',handle}).then(({id})=>{
   codePage('signup',email,id,async check=>{resolve(check);modal.close()})
   modal.addEventListener('close',()=>resolve(null),{once:true})
  }).catch(reject)
 })
}
function passwordHelp(){
 if(!mailEnabled)return dialog('Forgot password?','<p>Email recovery isn’t connected yet. Check your password manager for your saved Daybloom login. If you originally used ChatGPT, choose Continue with ChatGPT.</p>'+btn('close','Back to sign in','primary'))
 mailStep('Forgot password?','<p>Enter your verified Daybloom email to request a reset code. For ChatGPT accounts, use Continue with ChatGPT.</p>'+emailBox(),async({email},current)=>{
  let {id}=await accountCall('send',{purpose:'reset',email})
  if(current())codePage('reset',email,id,async(check,stillHere)=>{
   const {grant,handle}=await accountCall('confirm',check)
   if(!stillHere())return
   mailStep('Set a new password','<p>Reset the password for <b>@'+esc(handle)+'</b> within five minutes. Other signed-in devices will need to sign in again.</p>'+field('New password','newPass','','password','required autocomplete="new-password" minlength=12 maxlength=256')+field('Confirm password','repeat','','password','required autocomplete="new-password" minlength=12 maxlength=256'),async(v,here)=>{
    const a=modal.querySelector('[name=newPass]').value,b=modal.querySelector('[name=repeat]').value
    if(a.trim().length<12||a!==b)throw Error('Use 12 or more characters and enter the same password twice.')
    await openKey(handle,a,true,{grant})
    await deviceKey('delete').catch(()=>{})
    if(here()){modal.close();accountPage();$('#credentials').elements.handle.value=handle;toast('Password updated. Sign in with your new password.')}
   },'Reset password')
  })
 },'Send reset code')
}
async function recoverySettings(){
 if(!profile)return
 let result=await recoveryCall('status')
 if(!mailEnabled&&result.email)return dialog('Recovery email','<p>Your address is verified, but email delivery is currently unavailable.</p>')
 if(!mailEnabled)return mailStep('Account email','<p>This address is unverified. Password recovery will require email verification when delivery is available.</p>'+emailBox(result.pending),async({email},current)=>{
  await recoveryCall('pending',{email})
  if(current()){modal.close();toast('Email saved · Unverified')}
 },'Save email')
 if(result.email)return dialog('Verified recovery email','<p>'+esc(result.email)+' is verified. Use this address with Forgot password to reset your login.</p>'+btn('close','Done','primary'))
 mailStep('Add recovery email','<p>Verify an email address so you can reset your Daybloom password if you forget it.</p>'+emailBox(result.pending),async({email},current)=>{
  let {id}=await recoveryCall('send',{email,purpose:'attach'})
  if(current())codePage('attach',email,id,async(check,open)=>{
   await recoveryCall('confirm',check)
   if(open()){modal.close();toast('Recovery email verified')}
  })
 },'Send verification code')
}
