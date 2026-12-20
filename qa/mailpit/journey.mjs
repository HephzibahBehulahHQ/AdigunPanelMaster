// Runs only on a fresh isolated runner. All network I/O is limited to loopback.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {randomBytes,randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
const check=(value,label)=>{if(!value)throw Error(label)};
check(process.env.GITHUB_ACTIONS==='true'&&process.cwd()===process.env.RUNNER_TEMP+'/rehearsal','Disposable CI runner required');
const api='http://127.0.0.1:54321', inbox='http://127.0.0.1:54324', product='http://127.0.0.1:3000';
const fetchLocal=globalThis.fetch;
globalThis.fetch=(input,init)=>{
 check([api,inbox].includes(new URL(input).origin),'Nonlocal request refused');
 return fetchLocal(input,{...init,redirect:'error'});
};
const anon=readFileSync(0,'utf8').trim();
check(anon.length>20,'Missing local Supabase client configuration');
const read=file=>readFileSync(new URL('../../supabase/'+file,import.meta.url),'utf8');
const secret=()=>randomBytes(36).toString('hex');
const workerProof=secret();
const sql=read('migrations/DRAFT_adigunpanelmaster_product_accounts.sql')+'\n'+read('migrations/20261220214500_panelmaster_workspace.sql')+
 `\ninsert into adigunpanelmaster_private.account_worker_key(proof_hash) values(sha256(convert_to('${workerProof}','UTF8'))); notify pgrst,'reload schema';`;
execFileSync('docker',['exec','-i','supabase_db_panelmaster-rehearsal','psql','-X','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres'],{input:sql,stdio:['pipe','ignore','inherit']});
await delay(2000);
console.log('PASS isolated base and workspace migrations');
async function load(file){
 const code=read('functions/adigunpanelmaster-accounts/'+file+'.mjs')
   .replaceAll('https://fqcbfnktdvqojyezxeis.supabase.co',api)
   .replaceAll('https://adigunpanelmaster.hephzibahbehulah.com',product);
 return import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
}
async function run(){
 const {default:core}=await load('account-core');
 const {createEdgeAccountHandler}=await load('edge-transport');
 const {productServerEnvironment}=await load('provider-adapter');
 const env=productServerEnvironment({providerURL:api,publicKey:anon,accountSecret:secret(),workerProof});
 const handle=createEdgeAccountHandler({core,env});
 const tickets={};
 async function send(body,expected=200){
  const res=await handle(new Request(api+'/functions/v1/adigunpanelmaster-accounts',{method:'POST',
    headers:{Origin:product,'Content-Type':'application/json'},body:JSON.stringify({...body,tickets})}));
  const data=await res.json();
  check(res.status===expected,'Unexpected '+body.step+' '+(body.mode||body.operation||'')+' status '+res.status+' '+(data.error||''));
  for(const [k,v] of Object.entries(data.ticketUpdates||{})){if(v)tickets[k]=v;else delete tickets[k]}
  return data;
 }
 const list=async()=> (await (await fetch(inbox+'/api/v1/messages')).json()).messages;
 async function flow(mode,email,password,outcome){
  await delay(1500);
  const old=new Set((await list()).map(m=>m.ID));
  check((await send({step:'begin',mode,email,password})).step==='verify','Verification required');
  for(let i=0;i<30;i++){
   const message=(await list()).find(m=>!old.has(m.ID)&&m.To.some(t=>t.Address===email));
   if(!message){await delay(400);continue}
   const mail=await (await fetch(inbox+'/api/v1/message/'+message.ID)).json();
   const code=mail.HTML.match(/PMTEST\s+(\d{6})\b/)?.[1];
   check(code,'Missing code in synthetic Mailpit delivery');
   check((await send({step:'verify',code})).step===outcome,'Unexpected verification outcome');
   check(Boolean(tickets.session)===(outcome==='signed-in'),'Unexpected sign-in state');
   console.log('PASS Mailpit '+mode+' -> '+outcome);
   return;
  }
  throw Error('Synthetic email missing');
 }
 const workspace=async(operation,payload={},status=200)=>(await send({step:'workspace',operation,payload},status)).result;
 const logout=async()=>{
  check((await send({step:'sign-out'})).step==='signed-out'&&!tickets.session,'Sign out failed');
  await workspace('list',{},401);
  console.log('PASS sign out and empty workspace access');
 };
 const a='panel-a@example.test',b='panel-b@example.test',p=secret(),q=secret(),updated=secret();
 await flow('register',a,p,'registered');
 await flow('sign-in',a,p,'signed-in');
 await workspace('profile',{displayName:'Sample A',avatar:''});
 const id=randomUUID();
 const archive=execFileSync('python3',['-c','import io,zipfile,sys;b=io.BytesIO();z=zipfile.ZipFile(b,"w");z.writestr("panel.json","{}");z.close();sys.stdout.buffer.write(b.getvalue())']).toString('base64');
 await workspace('save',{id,name:'Sample',revision:0,archive});
 await workspace('rename',{id,name:'Renamed',revision:1});
 check((await workspace('open',{id})).archive===archive,'ZIP mismatch');
 await logout();
 await flow('register',b,q,'registered');
 await flow('sign-in',b,q,'signed-in');
 const other=await workspace('list');
 check(other.projects.length===0&&!other.displayName&&!other.avatar,'New workspace was not empty');
 await logout();
 console.log('PASS two distinct accounts and separate project lists');
 await flow('reset-password',a,updated,'password-reset');
 await flow('sign-in',a,updated,'signed-in');
 const owner=await workspace('list');
 check(owner.displayName==='Sample A'&&owner.projects[0].name==='Renamed'&&(await workspace('open',{id})).archive===archive,'Restored account mismatch');
 await logout();
 console.log('PASS password recovery, profile and renamed ZIP persistence');
}
run().catch(e=>{console.error(String(e.message).slice(0,125));process.exitCode=1});
