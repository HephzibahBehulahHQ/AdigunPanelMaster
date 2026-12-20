// Bundle for the separate rehearsal function. Keep the primary service untouched.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const original='adigunpanelmaster-accounts';
const files=['account-core.mjs','index.ts','provider-adapter.mjs','edge-transport.mjs'].map(name=>{
 let content=readFileSync('supabase/functions/'+original+'/'+name,'utf8').replaceAll(original,original+'-stage');
 if(name==='edge-transport.mjs'){
   content=content.replace('function reply(status,','function replyForOrigin(browserOrigin,status,')
     .replace("headers['Access-Control-Allow-Origin'] = PRODUCT_ORIGIN;", "headers['Access-Control-Allow-Origin'] = browserOrigin;")
     .replace("if (request.headers.get('Origin') !== PRODUCT_ORIGIN)",`const browserOrigin=request.headers.get('Origin');
    const reply=(status,payload,cors=false)=>replyForOrigin(browserOrigin,status,payload,cors);
    if (![PRODUCT_ORIGIN,'http://127.0.0.1:4877'].includes(browserOrigin))`);
   assert.match(content,/includes\(browserOrigin\)/);
   assert.match(content,/function replyForOrigin\(browserOrigin,/);
   assert.match(content,/Allow-Origin'\] = browserOrigin;/);
 }
 return {name,content};
});
console.log(JSON.stringify(files));
