/* Independent ECMAScript replay of Python RFC8785 source-bound identities. */
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v!==null&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
const id=material=>'APM_DETAIL_'+crypto.createHash('sha256').update(canonical(material)).digest('hex').slice(0,40);
const manifest=JSON.parse(fs.readFileSync('catalogue/detailed-models/generated/detailed-models.json','utf8'));
assert.equal(manifest.parts.length,4);for(const p of manifest.parts){assert.equal(canonical(p.identity_material.source),canonical(p.provenance));assert.equal(id(p.identity_material),p.native_catalog_id);const changed=structuredClone(p.identity_material);changed.source.source_history_author+=' changed';assert.notEqual(id(changed),p.native_catalog_id);}
console.log('PASS independent ECMAScript RFC8785 detailed source identity replay and changed-source rejection');
