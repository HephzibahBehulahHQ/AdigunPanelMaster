import {createPanelAccount} from './panel-account-client.acf5e010f20f.mjs';
import {words,el,field,thumbnail} from './panel-account-panel.9a42ad9abb11.mjs';
import {browserProjects,deviceFile,compare,encode,decode} from './panel-projects.e4884834fcad.mjs';

const $=id=>document.getElementById(id);
const client=createPanelAccount();
const preview=location.pathname==='/account-preview.html';
const studio=$('studio'),account=$('account'),frame=$('cad');
const dialog=el('dialog','',{id:'pm-account'});
dialog.setAttribute('aria-labelledby','pm-heading');
const title=el('h2','',{id:'pm-heading'}),body=el('section'),message=el('output'),footer=el('footer');
const notice=el('small');notice.hidden=!preview;dialog.append(title,notice,body,message,footer);document.body.append(dialog);
const leaseKey='adigunpanelmaster.trial.installation.v1';
const epochKey='adigunpanelmaster.workspace.epoch';
const observedEpoch=localStorage.getItem(epochKey);
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel(epochKey):null;
const native=()=>frame.contentWindow?.PanelNativeFiles;
let member,local,current,timer,deadline=0,locked=true,busy=false,resetting=false;
const inStudio=()=>location.hash==='#studio';
const ready=()=>!!frame.contentWindow?.Module?.cadReady;
function destroy(){
  if(resetting)return;
  resetting=true;clearTimeout(timer);client.forget();
  member=local=current=null;
  dialog.replaceChildren();studio.inert=true;studio.hidden=true;
  frame.remove();location.reload();
}
function clearPrivate(){
  channel?.postMessage('clear');
  try{localStorage.setItem(epochKey,crypto.randomUUID())}catch{}
  destroy();
}
function otherTab(){
  if(member||sessionStorage.getItem('adigunpanelmaster.account.session.v1'))destroy();
  else if(dialog.open){body.replaceChildren();if(locked)credentials();else dialog.close()}
}
channel?.addEventListener('message',otherTab);
addEventListener('storage',e=>{if(e.key===epochKey)otherTab()});
addEventListener('pageshow',e=>{if(e.persisted&&member)destroy()});
function indicator(){account.dataset.member=String(Boolean(member&&navigator.onLine))}
addEventListener('online',indicator);addEventListener('offline',indicator);
function close(){
  if(busy||locked)return;
  dialog.close();body.replaceChildren();message.value='';
}
dialog.oncancel=e=>{e.preventDefault();close()};
function error(e){
  const w=words();
  if(e.message==='session-ended')return clearPrivate();
  message.value=({
    'invalid-email-or-password':w.credentials,'invalid-product-credentials':w.credentials,
    'invalid-email-code':w.invalidCode,'invalid-or-expired-email-code':w.invalidCode,
    'wait-and-retry':w.retry,'project-conflict':w.conflict,'no-drawing':w.noDrawing,
    'product-account-not-authorized':w.credentials
  })[e.message]||w.error;
}
async function run(fn){
  if(busy||resetting)return;
  busy=true;body.inert=footer.inert=true;message.value=words().checking;
  try{await fn();if(message.value===words().checking)message.value=''}
  catch(e){if(e.name==='AbortError')message.value='';else error(e)}
  finally{busy=false;body.inert=footer.inert=false}
}
function action(container,text,fn,primary=false){
  const b=el('button',text,{type:'button',className:primary?'primary':''});
  b.onclick=()=>run(fn);container.append(b);return b;
}
function submit(form,text,fn){
  const b=el('button',text,{type:'submit',className:'primary'});
  form.append(b);form.onsubmit=e=>{e.preventDefault();run(fn)};
}
function start(name){
  const w=words();
  notice.textContent=w.preview;
  title.textContent='PanelMaster · '+name;body.replaceChildren();message.value='';footer.replaceChildren();
  if(!locked){
    const b=el('button',w.close,{type:'button'});b.onclick=close;footer.append(b);
  }
  action(footer,w.home,()=>{if(preview)location.assign('./');else location.hash='#home';dialog.close()});
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
async function archive(){
  if(!ready()||!native()?.hasWork())throw Error('no-drawing');
  const bytes=await native().bytes();
  await native().validate(bytes);return bytes;
}
function credentials(mode='sign-in',email='',notice=''){
  const w=words();
  start(mode==='sign-in'?w.title:mode==='register'?w.register:w.reset);
  if(mode==='sign-in')body.append(el('p',w.hint));
  const form=el('form');body.append(form);
  const address=field(form,w.email,'email',email,254);
  address.autocomplete='email';
  const password=field(form,mode==='sign-in'?w.password:w.newPassword,'password','',256);
  password.minLength=12;password.autocomplete=mode==='sign-in'?'current-password':'new-password';
  submit(form,mode==='sign-in'?w.signIn:mode==='register'?w.register:w.reset,async()=>{
    await client.begin(mode,address.value,password.value);password.value='';
    verify(address.value);
  });
  if(mode==='sign-in'){
    action(form,w.register,()=>credentials('register',address.value));
    action(form,w.forgot,()=>credentials('reset-password',address.value));
    action(body,w.download,async()=>{
      message.value=await deviceFile(await archive(),'PanelMaster')?w.saved:w.downloaded;
    });
    body.append(el('small',w.guestNote));
  }else action(form,w.back,()=>credentials('sign-in',address.value));
  message.value=notice;
}
function verify(email){
  const w=words();start(w.verify);body.append(el('p',w.sent));
  const form=el('form');body.append(form);
  const code=field(form,w.code,'text','',10);
  Object.assign(code,{autocomplete:'one-time-code',inputMode:'numeric',pattern:'[0-9]{6,10}'});
  submit(form,w.verify,async()=>{
    const result=await client.verify(code.value);
    code.value='';
    if(result.step!=='signed-in')return credentials('sign-in',email,result.step==='registered'?w.registered:w.resetDone);
    // Drop the guest native heap before starting a member workspace.
    resetting=true;studio.hidden=true;frame.remove();dialog.replaceChildren();location.reload();
  });
  action(form,w.back,()=>credentials('sign-in',email));
}
async function setProfile(data){
  if(resetting)return;
  local=await browserProjects(data);
  delete data.vault;member=data;indicator();
}
function home(){
  const w=words();start(w.title);
  if(member.avatar)body.append(el('img','',{src:member.avatar,alt:w.avatar}));
  body.append(el('p',member.displayName||member.email));
  action(body,w.profile,profile);
  action(body,w.projects,()=>projects('local'));
  action(body,w.save,save,true);
  action(body,w.signOut,async()=>{
    if(!confirm(w.leave))return;
    try{await client.signOut()}finally{clearPrivate()}
  });
}
function profile(){
  const w=words();start(w.profile);
  const form=el('form');body.append(form);
  const name=field(form,w.name,'text',member.displayName,80);name.required=false;
  let avatar=member.avatar;
  const image=el('img','',{alt:w.avatar,hidden:!avatar});
  if(avatar)image.src=avatar;
  form.append(image);
  const file=field(form,w.avatar,'file');file.required=false;file.accept='image/jpeg,image/webp,image/png';
  file.onchange=()=>run(async()=>{
    if(!file.files[0])return;
    avatar=await thumbnail(file.files[0]);image.src=avatar;image.hidden=false;
  });
  action(form,w.remove,()=>{avatar='';image.hidden=true;file.value=''});
  submit(form,w.save,async()=>{
    await setProfile(await client.workspace('profile',{displayName:name.value.trim(),avatar}));
    home();message.value=w.saved;
  });
  action(form,w.back,home);
}
async function restore(bytes){
  if(!ready())throw Error('no-drawing');
  await native().validate(bytes);
  if(native().hasWork()){
    if(!confirm(words().replace))return;
    await new Promise((resolve,reject)=>{
      function done(e){
        if(e.source!==frame.contentWindow||e.origin!==location.origin||e.data?.kind!=='panelmaster-native-ready')return;
        clearTimeout(timeout);removeEventListener('message',done);resolve();
      }
      const timeout=setTimeout(()=>{removeEventListener('message',done);reject(Error('timeout'))},30000);
      addEventListener('message',done);
      frame.src=frame.src;
    });
  }
  if(!resetting)await native().restore(bytes);
  dialog.close();body.replaceChildren();
}
async function projects(where){
  const w=words();start(w.projects);
  for(const key of ['local','cloud'])action(body,w[key],()=>projects(key),key===where);
  const file=field(body,w.file,'file');file.accept='.zip';
  file.onchange=()=>run(async()=>{
    const selected=file.files[0];if(!selected)return;
    if(selected.size>17059862)throw Error('package');
    await restore(new Uint8Array(await selected.arrayBuffer()));if(!dialog.open)current=null;
  });
  const list=el('div','',{className:'project-list'});body.append(list);
  action(body,w.back,home);
  const items=where==='local'?await local.list():(await client.workspace('list')).projects;
  if(!items.length)list.append(el('p',w.empty));
  for(const item of items){
    const row=el('div');list.append(row);row.append(el('span',item.name));
    action(row,w.open,async()=>{
      const data=where==='local'?await local.read(item.id):await client.workspace('open',{id:item.id});
      await restore(decode(data.archive));
      if(!dialog.open)current={id:item.id,where,revision:data.revision,name:data.name};
    });
    action(row,w.rename,()=>{
      start(w.rename);const form=el('form');body.append(form);
      const name=field(form,w.titleField,'text',item.name);
      submit(form,w.rename,async()=>{
        const next=name.value.trim();if(!next)throw Error();
        const result=where==='local'?await local.write({...await local.read(item.id),...item,name:next}):
          await client.workspace('rename',{...item,name:next});
        if(current?.id===item.id&&current.where===where&&current.revision===item.revision)
          current={...current,name:next,revision:result.revision};
        await projects(where);
      });
      action(form,w.back,()=>projects(where));
    });
  }
}
function save(){
  const w=words();start(w.save);
  const form=el('form');body.append(form);
  const name=field(form,w.titleField,'text',current?.name||'');
  for(const where of member?['local','file','cloud']:['file']){
    action(form,w[where],async()=>{
      const value=name.value.trim();
      if(!form.reportValidity()||!value)return;
      const bytes=await archive();
      if(where==='file'){
        message.value=await deviceFile(bytes,value)?w.saved:w.downloaded;return;
      }
      const existing=current?.where===where&&current.name===value;
      const entry={id:existing?current.id:crypto.randomUUID(),revision:existing?current.revision:0,name:value,archive:encode(bytes)};
      const result=where==='local'?await local.write(entry):await client.workspace('save',entry);
      if(where==='cloud'){
        const data=await client.workspace('open',{id:entry.id});
        if(data.name!==value||data.revision!==result.revision)throw Error('project-conflict');
        compare(bytes,decode(data.archive));
      }
      current={id:entry.id,revision:result.revision,name:value,where};message.value=w.saved+' · '+w[where];
    },where==='local');
  }
  form.onsubmit=e=>e.preventDefault();
  if(member)action(body,w.back,home);
}
function installation(){
  let id=localStorage.getItem(leaseKey);
  if(!id){id=crypto.randomUUID();localStorage.setItem(leaseKey,id)}
  return id;
}
let generation=0,initialDialog=true;
async function access(){
  const rev=++generation;
  clearTimeout(timer);
  if(!inStudio()){
    dialog.close();body.replaceChildren();return;
  }
  locked=true;studio.inert=true;
  const startTime=performance.now();
  try{
    const id=navigator.locks?await navigator.locks.request(leaseKey,installation):installation();
    const status=await client.startTrial(id);
    if(rev!==generation||resetting)return;
    if(status.step==='signed-in')await setProfile(await client.workspace('list'));
    else if(member)return clearPrivate();
    if(rev!==generation||resetting)return;
    const remaining=status.remainingMs;
    if(!Number.isFinite(remaining)||remaining<0||remaining>(member?28800000:240000))throw Error();
    deadline=startTime+remaining;
    if(deadline<=performance.now()){
      if(member)return clearPrivate();
      credentials('sign-in','',words().locked);return;
    }
    locked=false;studio.inert=false;indicator();
    if(preview&&initialDialog){
      initialDialog=false;
      if(member)home();else credentials();
    }
    timer=setTimeout(()=>{if(member)clearPrivate();else access()},deadline-performance.now());
  }catch{
    if(rev!==generation||resetting)return;
    if(member)return clearPrivate();
    credentials('sign-in','',words().unavailable);
    action(footer,words().retryAccess,async()=>{dialog.close();await access()});
  }
}
function openAccount(e){
  e.stopImmediatePropagation();e.preventDefault();
  if(!busy){if(member)home();else credentials()}
}
account.addEventListener('click',openAccount,true);
account.setAttribute('aria-haspopup','dialog');account.setAttribute('aria-controls',dialog.id);
$('trial').addEventListener('click',e=>{
  e.stopImmediatePropagation();start(words().title);
  body.append(el('p',member?words().signedIn:words().trial+' · '+Math.max(0,Math.ceil((deadline-performance.now())/1000))+' s'));
},true);
addEventListener('hashchange',access);
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&member&&observedEpoch!==localStorage.getItem(epochKey))return destroy();
  if(!document.hidden&&inStudio()&&!locked&&performance.now()>=deadline){
    if(member)clearPrivate();else access();
  }
});
window.PanelAccountStudio={save:()=>{if(inStudio()&&!locked&&!busy)save()}};
indicator();void access();
