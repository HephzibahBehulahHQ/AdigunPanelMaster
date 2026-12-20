import {test, mock} from 'node:test';
import assert from 'node:assert/strict';
import core from '../supabase/functions/adigunpanelmaster-accounts/account-core.mjs';
import {createEdgeAccountHandler, PRODUCT_ORIGIN} from '../supabase/functions/adigunpanelmaster-accounts/edge-transport.mjs';
import {createPanelAccount} from '../frontend/panel-account-client.mjs';
const endpoint='https://fqcbfnktdvqojyezxeis.supabase.co/functions/v1/adigunpanelmaster-accounts';
const installationId='ffb7a09c-afbe-4c09-9bad-40dc2159e8ee';
function fixture() {
  const leases=new Map(),sessions=new Map();let now=Date.now(),claims=0,reads=0;
  const env={SUPABASE_URL:'https://fqcbfnktdvqojyezxeis.supabase.co',SUPABASE_PUBLISHABLE_KEY:'test-public',ACCOUNT_SECRET:'test-only-encryption-key',ACCOUNT_RPC_PROOF:'test-only-proof',ACCOUNT_LIMITER:{limit:async()=>({success:true})},GUEST_TRIALS:{
    async claim(key){claims++;if(!leases.has(key))leases.set(key,{startedAt:now,expiresAt:now+240000});return {...leases.get(key),serverNow:now};},
    async read(key){reads++;return leases.has(key)?{...leases.get(key),serverNow:now}:null;}},
    PRODUCT_SESSIONS:{
      async issue(id,expiresAt){if(sessions.has(id))return false;sessions.set(id,expiresAt);return true;},
      async active(id){return (sessions.get(id)??0)>Date.now();},
      async revoke(id){sessions.delete(id);return true;}
    }};
  const handler=createEdgeAccountHandler({core,env});
  const post=async(body,origin=PRODUCT_ORIGIN)=>{
    const response=await handler(new Request(endpoint,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)}));
    return {response,data:await response.json()};
  };
  return {env,handler,post,leases,advance:ms=>{now+=ms;},stats:()=>({claims,reads})};
}
test('public landing/status/preflight never starts a guest trial',async()=>{
  const f=fixture();let r=await f.post({step:'guest'});assert.equal(r.data.trialAvailable,true);assert.equal(r.data.remainingMs,0);assert.deepEqual(f.stats(),{claims:0,reads:0});
  const preflight=await f.handler(new Request(endpoint,{method:'OPTIONS',headers:{Origin:PRODUCT_ORIGIN,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type'}}));assert.equal(preflight.status,204);assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),PRODUCT_ORIGIN);assert.equal(preflight.headers.has('Access-Control-Allow-Credentials'),false);
  assert.equal((await f.handler(new Request(endpoint,{headers:{Origin:PRODUCT_ORIGIN}}))).status,405);assert.deepEqual(f.stats(),{claims:0,reads:0});
});
test('real encrypted trial is exactly240000ms and tabs, reload and expiry never remint the lease',async()=>{
  const f=fixture();const first=await f.post({step:'guest',allowStart:true,installationId});
  assert.equal(first.response.status,200);assert.equal(first.data.expiresAt-first.data.startedAt,240000);assert.equal(first.data.remainingMs,240000);assert.match(first.data.leaseId,/^[a-f0-9]{64}$/);
  assert.match(first.data.ticketUpdates.trial,/^[0-9a-f]{24}\./);assert.equal(first.response.headers.has('Set-Cookie'),false);
  assert.equal(first.response.headers.get('Cache-Control'),'no-store');
  const tickets={trial:first.data.ticketUpdates.trial};f.advance(1);
  const replay=await f.post({step:'guest',allowStart:true,installationId,tickets});assert.equal(replay.data.remainingMs,239999);assert.equal(replay.data.expiresAt,first.data.expiresAt);assert.equal(replay.data.leaseId,first.data.leaseId);
  const otherTab=await f.post({step:'guest',allowStart:true,installationId});assert.equal(otherTab.data.expiresAt,first.data.expiresAt);assert.equal(f.leases.size,1);
  f.advance(239999);
  for(const payload of [{step:'guest',tickets},{step:'guest',tickets,allowStart:true,installationId:'f02f2343-50ab-4492-a83b-88cc832a5244'},{step:'guest',allowStart:true,installationId}]){
    const expired=await f.post(payload);assert.equal(expired.data.remainingMs,0);assert.equal(expired.data.trialAvailable,false);assert.equal(expired.data.expiresAt,first.data.expiresAt);
  }
  assert.equal(f.leases.size,1);
});
test('strict origin, route, envelope and request-size checks do not invoke the account core',async()=>{
  const f=fixture();const calls=[];const handler=createEdgeAccountHandler({core:{fetch:async()=>{calls.push(1);throw Error('must not run');}},env:f.env});
  for(const origin of ['https://another-product.example', 'null','']) assert.equal((await handler(new Request(endpoint,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:'{}'}))).status,403);
  const request=(body,path=endpoint)=>new Request(path,{method:'POST',headers:{Origin:PRODUCT_ORIGIN,'Content-Type':'application/json'},body});
  for(const body of ['[]','null','{"step":"guest","provider":"evil"}',JSON.stringify({step:'guest',leaseId:'not-an-access-credential'}),JSON.stringify({step:'guest',tickets:{session:'fake'}}),JSON.stringify({step:'guest',tickets:{another:'fake'}}),JSON.stringify({step:'guest',password:'x'.repeat(17000)})])assert.equal((await handler(request(body))).status,400);
  assert.equal((await handler(request('{}',endpoint+'?token=forbidden'))).status,404);assert.equal(calls.length,0);
});
test('missing store, invalid DB deadlines and unavailable throttle fail closed without local trial fallback',async()=>{
  const f=fixture();delete f.env.GUEST_TRIALS;assert.equal((await f.post({step:'guest',allowStart:true,installationId})).response.status,503);
  const g=fixture();g.env.GUEST_TRIALS.claim=async()=>({startedAt:1000,expiresAt:240999,serverNow:1000});assert.equal((await g.post({step:'guest',allowStart:true,installationId})).response.status,503);
  const h=fixture();h.env.ACCOUNT_LIMITER.limit=async()=>({success:false});assert.equal((await h.post({step:'guest',allowStart:true,installationId})).response.status,429);assert.equal(h.leases.size,0);
});
test('syntactically valid forged encrypted ticket cannot create a fresh trial',async()=>{
  const f=fixture();const bad='00'.repeat(12)+'.'+'00'.repeat(32);const r=await f.post({step:'guest',allowStart:true,installationId,tickets:{trial:bad}});assert.equal(r.data.remainingMs,0);assert.equal(r.data.trialAvailable,false);assert.equal(f.leases.size,0);
});
test('sign-out revokes the verified product session, rejects replay and preserves the guest lease',async()=>{
  const f=fixture();const first=await f.post({step:'guest',allowStart:true,installationId});f.advance(240000);let sends=0,checks=0;
  const stub=mock.method(globalThis,'fetch',async(url,init)=>{
    const payload=JSON.parse(init.body);
    if(url.pathname==='/auth/v1/otp'){sends++;return Response.json({});}
    if(url.pathname==='/auth/v1/verify')return Response.json({access_token:'synthetic-provider-access',refresh_token:'synthetic-refresh',user:{id:'synthetic-user',email:'synthetic@example.test',email_confirmed_at:'2026-01-01'}});
    assert.equal(url.hostname,'fqcbfnktdvqojyezxeis.supabase.co');assert.ok(url.pathname.startsWith('/rest/v1/rpc/adigunpanelmaster_'));assert.equal(payload.worker_proof,'test-only-proof');checks++;return Response.json(true);
  });
  try{
    const saved = new Map();
    const storage = {
      getItem: key => saved.get(key),
      setItem: (key, value) => saved.set(key, value),
      removeItem: key => saved.delete(key),
    };
    const fetcher = (url, options) => {
      assert.equal(url, endpoint);
      assert.equal(options.credentials, 'omit');
      return f.handler(new Request(url, {...options, headers: {...options.headers, Origin: PRODUCT_ORIGIN}}));
    };
    const client = createPanelAccount({fetcher, storage});
    assert.deepEqual(await client.status(), {step: 'guest'});
    assert.deepEqual(await client.begin('sign-in', 'synthetic@example.test', 'Only synthetic product password'), {step: 'verify'});
    assert.equal(saved.size, 0);
    const verified = await client.verify('123456');
    assert.equal(verified.step, 'signed-in');
    assert.ok(verified.expiresAt - Date.now() > 240000);
    assert.equal(saved.size, 1);
    const [session] = saved.values();
    const reopened = createPanelAccount({fetcher, storage});
    assert.deepEqual(await reopened.status(), verified);
    const tickets = {session, trial: first.data.ticketUpdates.trial};
    const revoke=f.env.PRODUCT_SESSIONS.revoke;
    f.env.PRODUCT_SESSIONS.revoke=async()=>false;
    await assert.rejects(reopened.signOut(), /account-unavailable/);
    assert.deepEqual([...saved.values()], [session]);
    f.env.PRODUCT_SESSIONS.revoke=revoke;
    assert.deepEqual(await reopened.signOut(), {step: 'signed-out'});
    assert.equal(saved.size, 0);
    assert.equal(sends,1);assert.equal(checks,2);
    const replay=await f.post({step:'guest',tickets});
    assert.equal(replay.data.step,'guest');assert.equal(replay.data.expiresAt,first.data.expiresAt);
    assert.equal(replay.data.remainingMs,0);
    assert.deepEqual((await f.post({step:'sign-out',tickets})).data.ticketUpdates,{session:null});
    // No requests left this process; all provider responses above are explicit fixtures.
  }finally{stub.mock.restore();}
});
test('exact fqcb host, PanelMaster Origin and preflight header scope reject cross-product callers',async()=>{
 const f=fixture();
 for(const origin of [PRODUCT_ORIGIN+'/',PRODUCT_ORIGIN+'.attacker.test','https://adigungamesbank.hephzibahbehulah.com','https://adigunpanelmaster.hephzibahbehulah.com:4430']){
  const r=await f.post({step:'guest'},origin);assert.equal(r.response.status,403);assert.equal(r.response.headers.has('Access-Control-Allow-Origin'),false);
 }
 for(const host of ['https://vnckoocsookbaqalybje.supabase.co','https://attacker.test']){
  const r=await f.handler(new Request(host+'/functions/v1/adigunpanelmaster-accounts',{method:'POST',headers:{Origin:PRODUCT_ORIGIN,'Content-Type':'application/json'},body:'{}'}));assert.equal(r.status,404);
 }
 for(const headers of ['authorization','content-type, x-another','cookie']){
  const r=await f.handler(new Request(endpoint,{method:'OPTIONS',headers:{Origin:PRODUCT_ORIGIN,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':headers}}));assert.equal(r.status,403);
 }
 assert.deepEqual(f.stats(),{claims:0,reads:0});
});
test('concurrent first entry shares DB key/deadline; tampering and a different product secret cannot renew it',async()=>{
 const f=fixture();const results=await Promise.all(Array.from({length:6},()=>f.post({step:'guest',allowStart:true,installationId})));
 assert.equal(f.leases.size,1);assert.equal(new Set(results.map(r=>r.data.expiresAt)).size,1);assert.equal(new Set(results.map(r=>r.data.leaseId)).size,1);
 const ticket=results[0].data.ticketUpdates.trial;const changed=ticket.slice(0,-1)+(ticket.endsWith('0')?'1':'0');
 const bad=await f.post({step:'guest',allowStart:true,installationId,tickets:{trial:changed}});assert.equal(bad.data.remainingMs,0);assert.equal(bad.data.trialAvailable,false);
 f.env.ACCOUNT_SECRET='a different independently scoped product secret';
 const cross=await f.post({step:'guest',allowStart:true,installationId,tickets:{trial:ticket}});assert.equal(cross.data.remainingMs,0);assert.equal(cross.data.trialAvailable,false);assert.equal(f.leases.size,1);
});
test('DB deadline mismatch/missing rows and invalid provider configuration fail closed',async()=>{
 const f=fixture();const first=await f.post({step:'guest',allowStart:true,installationId});
 f.env.GUEST_TRIALS.read=async()=>({startedAt:first.data.startedAt+1,expiresAt:first.data.expiresAt+1,serverNow:first.data.serverNow+1});
 assert.equal((await f.post({step:'guest',tickets:{trial:first.data.ticketUpdates.trial}})).response.status,503);
 f.env.GUEST_TRIALS.read=async()=>null;assert.equal((await f.post({step:'guest',tickets:{trial:first.data.ticketUpdates.trial}})).response.status,503);
 f.env.SUPABASE_URL='https://vnckoocsookbaqalybje.supabase.co';assert.equal((await f.post({step:'guest',allowStart:true,installationId})).response.status,503);
});
test('expired challenge and invalid provider identity never issue a member ticket',async()=>{
 const f=fixture();const now=Date.now();const clock=mock.method(Date,'now',()=>now);let verifyCalls=0;
 const stub=mock.method(globalThis,'fetch',async(url)=>{
  if(url.pathname==='/auth/v1/otp')return Response.json({});
  if(url.pathname==='/auth/v1/verify'){verifyCalls++;return Response.json({access_token:'synthetic',refresh_token:'synthetic',user:{email:'other@example.test',email_confirmed_at:'2026-01-01',is_anonymous:true}})}
  return Response.json(true);
 });
 try{
  const begin=await f.post({step:'begin',mode:'register',email:'synthetic@example.test',password:'Only synthetic product password'});
  const tickets={challenge:begin.data.ticketUpdates.challenge};
  const wrong=await f.post({step:'verify',code:'123456',tickets});assert.equal(wrong.response.status,503);assert.equal(wrong.data.ticketUpdates.session,undefined);assert.equal(verifyCalls,1);
  clock.mock.mockImplementation(()=>now+600001);
  const expired=await f.post({step:'verify',code:'123456',tickets});assert.equal(expired.response.status,400);assert.equal(verifyCalls,1);assert.equal(expired.data.ticketUpdates.session,undefined);
 }finally{stub.mock.restore();clock.mock.restore()}
});
test('lookalike media types and unknown ticket fields are rejected, and browser cookies are never credentials',async()=>{
 const f=fixture();
 const bad=await f.handler(new Request(endpoint,{method:'POST',headers:{Origin:PRODUCT_ORIGIN,'Content-Type':'application/jsonp'},body:'{}'}));assert.equal(bad.status,415);
 const unknown=await f.post({step:'guest',tickets:{auth:'00'.repeat(12)+'.'+'00'.repeat(32)}});assert.equal(unknown.response.status,400);
 const first=await f.post({step:'guest',allowStart:true,installationId});
 const response=await f.handler(new Request(endpoint,{method:'POST',headers:{Origin:PRODUCT_ORIGIN,'Content-Type':'application/json','Cookie':'__Host-adigunpanelmaster-trial='+first.data.ticketUpdates.trial},body:JSON.stringify({step:'guest'})}));
 const body=await response.json();assert.equal(body.remainingMs,0);assert.equal(body.trialAvailable,true);assert.equal(response.headers.has('Set-Cookie'),false);assert.equal(response.headers.has('Access-Control-Allow-Credentials'),false);
});
test('registration and recovery each require a separate sign-in challenge',async()=>{
 const f=fixture();
 const transport=mock.method(globalThis,'fetch',async(url)=>{
  if(url.pathname==='/auth/v1/otp')return Response.json({});
  if(url.pathname==='/auth/v1/verify')return Response.json({access_token:'synthetic',refresh_token:'synthetic',user:{email:'test@example.test',email_confirmed_at:'2026-01-01'}});
  return Response.json(true);
 });
 try{
  for(const [mode,step] of [['register','registered'],['reset-password','password-reset']]){
   const begin=await f.post({step:'begin',mode,email:'test@example.test',password:'Fictional test fixture'});
   const result=await f.post({step:'verify',code:'123456',tickets:begin.data.ticketUpdates});
   assert.equal(result.data.step,step);
   assert.deepEqual(result.data.ticketUpdates,{challenge:null});
  }
 }finally{transport.mock.restore()}
});
test('workspace requires a live product ticket and derives its owner only at the server',async()=>{
 const f=fixture();
 const transport=mock.method(globalThis,'fetch',async(url)=>{
  if(url.pathname==='/auth/v1/otp')return Response.json({});
  if(url.pathname==='/auth/v1/verify')return Response.json({access_token:'synthetic',refresh_token:'synthetic',user:{email:'test@example.test',email_confirmed_at:'2026-01-01'}});
  return Response.json(true);
 });
 try{
  const request={step:'workspace',operation:'list',payload:{}};
  assert.equal((await f.post(request)).response.status,401);
  const begin=await f.post({step:'begin',mode:'sign-in',email:'test@example.test',password:'Fictional test fixture'});
  const signIn=await f.post({step:'verify',code:'123456',tickets:begin.data.ticketUpdates});
  const tickets={session:signIn.data.ticketUpdates.session};
  const archives=new Map();
  f.env.WORKSPACE=async(id,operation,payload)=>{
   if(!await f.env.PRODUCT_SESSIONS.active(id))return null;
   if(operation==='list')return {owner:'fixture-owner',projects:[]};
   if(operation==='save')archives.set(payload.id,payload);
   return archives.get(payload.id);
  };
  assert.match((await f.post({...request,tickets})).data.result.vault,/^[a-f0-9]{64}$/);
  assert.equal((await f.post({...request,tickets,payload:{owner:'different'}})).response.status,400);
  const entry={id:crypto.randomUUID(),revision:0,name:'Panel',archive:'UEsD'+'A'.repeat(50000)};
  const save=await f.post({...request,tickets,operation:'save',payload:entry});
  assert.equal(save.response.status,200);
  assert.deepEqual((await f.post({...request,tickets,operation:'open',payload:{id:entry.id}})).data.result,entry);
  await f.post({step:'sign-out',tickets});
  assert.equal((await f.post({...request,tickets})).response.status,401);
 }finally{transport.mock.restore()}
});
