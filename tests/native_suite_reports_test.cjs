/* Test false-pass prevention for gate metadata, not simulated CAD behavior. */
const assert=require('node:assert/strict'),fs=require('node:fs'),manifest=require('./native_suite_manifest.cjs'),{aggregate}=require('./native_suite_reports.cjs');
const required=Object.keys(manifest.groups),core={core_passed:true,native_expected:true,run_id:'current-core',base_url:'http://127.0.0.1/source/',acceptance_label:'source',required_native_suites:required};
const receipt=name=>({run_id:core.run_id,base_url:core.base_url,acceptance_label:core.acceptance_label,suite:name,passed:true,budget_seconds:manifest.groups[name].budget_seconds,elapsed_ms:10,required_modules:[...manifest.groups[name].modules],modules:manifest.groups[name].modules.map(name=>({name,passed:true,elapsed_ms:1}))});
const good=Object.fromEntries(required.map(name=>[name,receipt(name)]));
assert.equal(aggregate(core,good).passed,true);assert.equal(aggregate(core,{}).passed,false);
for(const name of required){
 for(const mutate of [r=>r.run_id='older-core',r=>r.acceptance_label='packaged',r=>r.base_url='http://another/',r=>r.passed=false,r=>r.modules.pop(),r=>r.modules[0].passed=false,r=>r.required_modules.reverse(),r=>r.budget_seconds++,r=>r.elapsed_ms=1e9]){
  const altered=structuredClone(good);mutate(altered[name]);assert.equal(aggregate(core,altered).passed,false,name+' must reject incomplete/stale receipt');
 }
}
assert.equal(aggregate({...core,core_passed:false},good).passed,false);
const modules=Object.values(manifest.groups).flatMap(group=>group.modules);assert.equal(new Set(modules).size,modules.length);for(const name of modules)assert(fs.existsSync(__dirname+'/'+name+'.cjs'));
console.log('Explicit native suite receipt isolation/coverage contract PASSED');
