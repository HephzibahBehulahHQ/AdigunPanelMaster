// Additional sign-off for the opt-in test page only. The ordinary release and
// root frontend checks are separate prerequisites and remain unchanged.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {sourceDigest,reviewedSourceFiles} from './panelmaster-reviewed-frontend-release.mjs';
const get=name=>JSON.parse(readFileSync(name,'utf8'));
const config=get('product.config.json').features;
assert.equal(config.accounts.enabled,false);
assert.equal(config.accounts.guestAccess.enabled,false);
assert.equal(config.projects.cloudSaving,false);
const backend=execFileSync('git',['ls-files','-z','supabase'],{encoding:'utf8'}).split('\0').filter(Boolean).sort();
assert(backend.length>0);
const required={
 product:'AdigunPanelMaster',reviewer:'/root',path:'account-preview.html#studio',
 backend:'adigunpanelmaster-accounts-stage',realEmailVerified:false,
 productionServiceChanges:false,rootApprovedOptInTestPage:true,
 frontendDigest:sourceDigest(reviewedSourceFiles()),backendDigest:sourceDigest(backend),
};
if(process.argv[2]==='--digests'){
 console.log(JSON.stringify({frontendDigest:required.frontendDigest,backendDigest:required.backendDigest}));
}else{
 assert.deepEqual(get('development/account-preview-review.json'),required,'Missing or stale independent account preview approval');
 const dir=process.argv[2];
 if(dir){
  const read=file=>readFileSync(dir+'/'+file,'utf8');
  const release=JSON.parse(read('release.json'));
  assert.deepEqual(release.services,{accounts:false,trial:false,bot:false});
  assert.equal(release.opt_in_account_preview.path,required.path);
  assert.equal(release.opt_in_account_preview.provider,required.backend);
  assert.equal(release.opt_in_account_preview.real_email_verified,false);
  assert.doesNotMatch(read('index.html'),/panel-account|account-preview/);
  assert.doesNotMatch(read('studio-worker.js'),/panel-account|account-preview/);
  const markup=read('account-preview.html');
  assert.match(markup,/noindex,nofollow/);
  const account=read(markup.match(/src="\.\/(panel-account\.[a-f0-9]{12}\.mjs)"/)[1]);
  const client=read(account.match(/from '\.\/(panel-account-client\.[a-f0-9]{12}\.mjs)'/)[1]);
  assert.match(client,/\/functions\/v1\/adigunpanelmaster-accounts-stage'/);
  assert.doesNotMatch(client,/\/functions\/v1\/adigunpanelmaster-accounts'/);
 }
 console.log('Verified exact opt-in PanelMaster staging preview. Live email checks pending.');
}
