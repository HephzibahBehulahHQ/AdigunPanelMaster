/* Strict own companion stays outside the native C loader. */
(function(root){'use strict';
const A=typeof module!=='undefined'&&module.exports?require('./live-assembly.js'):root.AdigunLiveAssembly;
const FILE='adigun-assembly-settings.json',encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
// Reviewed, distributable source identities. A source change needs explicit adoption.
const pinned=new Map([
 ['APM_DETAIL_cb265e30c79e569aaadc9fea4adc26d8786dc19b', '9ce0e482454c84f57eea4831fe0d188a6456be25273ce113609ff536443e7f40'],
 ['APM_DETAIL_a789a4b718c41e43648f0bf7283c550c2275016c', '5d97506bd13f26a72f57674e5db416b55871c3a6aa80ac5def803d73ad9a4f8a'],
 ['APM_DETAIL_83134d935659c6a6cab530cbb9a900672bc1600a', 'f00ea28f4f5985eccacdbcc0184afb5608d541188725a20e7dfcb5d3d757863d'],
 ['APM_DETAIL_9b6167c7a185e5f7e8c0c65b9ddc6f01c572d89d','58325292174a9bdb2d1d7397c930e6c5230701db28e7b55f7f85e33cdf79c604'],
 ['APM_DETAIL_53902cca41d787eaf4a7d83ca0e42e278e544232','b0fc1c394788449b7477b3c75fdc326639620a005696a9e111cb7458120a3f38'],
 ['APM_DETAIL_7d1d69a04432bc476a2575ff8e974fff0e8fbade','85c3ec0edb31bfa414a0186638237e0fb295e1ec6b8a41914b68d7a8389213b2'],
 ['APM_DETAIL_f7b88e25e59ec7969ca086c29d00b09ee5a70b4d','36302422261ef522241a80e8edc907115dfd19c98dd033c7547226bcd29c721e'],
 ['APM_DETAIL_1f449f7b6c5c2f8dab0a6e3781f032fc7f6a9079','c225746038db5ff208b634d0c640031f744fee32a12e10c58dcdcd12094a3dfc'],
 ['APM_DETAIL_e9b62b32951d02fe09a0c64870d226d86d077756','6e9870adbf9d1ccc2b13a97cb1ac41f5ebacf1c932ce87ae9172b90ddf08d6d9']
]);
function validate(value,registry){if(!registry||!Array.isArray(registry.instances))throw Error('Assembly settings require native identities');const bank=new Map([...pinned].map(([id,sha])=>[id,{part:{provenance:{source_sha256:sha}}}]));return A.parseSettings(value,{instances:registry.instances.map(r=>({instance_uuid:r.uuid,catalog_id:r.catalog_id}))},bank);}
function bytes(settings,registry){const text=JSON.stringify(validate(settings,registry)),output=encoder.encode(text);if(output.length>2*1024*1024)throw Error('Assembly settings exceed 2 MiB');return output;}
function parse(input,registry){if(!(input instanceof Uint8Array)||input.length>2*1024*1024)throw Error('Invalid assembly companion bytes');return validate(decoder.decode(input),registry);}
let current=A.emptySettings();
function set(settings,registry){current=validate(settings,registry);return JSON.parse(JSON.stringify(current));}
function restoreBytes(input,registry){current=input===null?A.emptySettings():parse(input,registry);return JSON.parse(JSON.stringify(current));}
function reconcile(registry){if(!registry||!Array.isArray(registry.instances))throw Error('Live native registry required');const alive=new Set(registry.instances.map(r=>r.uuid));current=validate({...current,instances:current.instances.filter(r=>alive.has(r.instance_uuid))},registry);return JSON.parse(JSON.stringify(current));}
function copy(source,created,registry){reconcile(registry);const original=current.instances.find(r=>r.instance_uuid===source);if(original&&source!==created&&!current.instances.some(r=>r.instance_uuid===created))current=validate({...current,instances:[...current.instances,{...original,instance_uuid:created}]},registry);return JSON.parse(JSON.stringify(current));}
function exportBytes(registry){reconcile(registry);return current.instances.length?bytes(current,registry):null;}
const api={FILE,validate,bytes,parse,set,restoreBytes,exportBytes,reconcile,copy,current:()=>JSON.parse(JSON.stringify(current))};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AdigunAssemblyStorage=api;
})(globalThis);
