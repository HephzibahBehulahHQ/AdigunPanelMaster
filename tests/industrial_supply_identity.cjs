const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v!==null&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
const p=JSON.parse(fs.readFileSync('catalogue/industrial-candidates/lrs15024/generated/candidate.json','utf8'));
assert.equal('APM_DETAIL_'+crypto.createHash('sha256').update(canonical(p.identity_material)).digest('hex').slice(0,40),p.native_catalog_id);assert.equal(canonical(p.identity_material.source),canonical(p.provenance));assert.equal(p.runtime_admitted,false);assert.equal(p.license,'GPL-3.0-or-later');assert.deepEqual(p.body_bounds_native_mm,[159,97,30]);assert.equal(p.brep_solids,6);assert.equal(p.source_grill_holes,495);assert.equal(p.capabilities.complete_device_geometry,false);assert.equal(p.capabilities.verified_terminal_locations,false);console.log('PASS named supply housing identity/source-bound housing/perforations');
const zlib=require('node:zlib'),path=require('node:path'),dir='catalogue/industrial-candidates/lrs15024/generated';
const n=JSON.parse(fs.readFileSync(path.join(dir,p.native_catalog_id+'.mwc'))),m=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir,p.native_catalog_id+'.mesh.json.gz'))));
assert.equal(n.version,0);assert.equal(n.type,0);assert.equal(n.id,m.native_catalog_id);assert.equal(n.skin.LOD[0].zoom,0);
for(const pt of n.skin.points){assert.ok(Number.isFinite(pt.x)&&Number.isFinite(pt.y));assert.ok(Math.abs(pt.x)<=n.width/2+.001&&Math.abs(pt.y)<=n.height/2+.001);}
for(const line of n.skin.LOD[0].lines)for(const i of [line.A,line.B])assert.ok(Number.isInteger(i)&&i>=0&&i<n.skin.points.length);
for(const vertex of m.vertices){assert.equal(vertex.length,3);for(const x of vertex)assert.ok(Number.isFinite(x));}
for(const triangle of m.triangles)for(const i of triangle)assert.ok(Number.isInteger(i)&&i>=0&&i<m.vertices.length);
for(let axis=0;axis<3;axis++){let low=Infinity,high=-Infinity;for(const vertex of m.vertices){low=Math.min(low,vertex[axis]);high=Math.max(high,vertex[axis]);}assert.ok(Math.abs(low-m.bounds_mm.min[axis])<=.1&&Math.abs(high-m.bounds_mm.max[axis])<=.1);}

assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(dir,p.corresponding_source_file))).digest('hex'),p.corresponding_source_sha256);
console.log('PASS native finite mm geometry/indices, actual triangle bounds, exact source archive');
