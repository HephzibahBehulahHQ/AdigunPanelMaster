/* Test false-pass prevention for gate metadata, not simulated CAD behavior. */
const assert=require('node:assert/strict'),fs=require('node:fs'),manifest=require('./native_suite_manifest.cjs'),{aggregate}=require('./native_suite_reports.cjs');
const required=Object.keys(manifest.groups),core={core_passed:true,native_expected:true,run_id:'current-core',source_commit:'current-source',core_budget_seconds:manifest.core_budget_seconds,core_phase_budget_seconds:manifest.core_phase_budget_seconds,elapsed_ms:30,required_core_phases:[...manifest.core_phases],base_url:'http://127.0.0.1/source/',acceptance_label:'source',required_native_suites:required};
core.core_phases=manifest.core_phases.map(name=>({name,entered:true,completed:true,passed:true,run_id:core.run_id,source_commit:core.source_commit,acceptance_label:core.acceptance_label,base_url:core.base_url,budget_seconds:manifest.core_phase_budget_seconds,elapsed_ms:10}));
const receipt=name=>({run_id:core.run_id,source_commit:core.source_commit,base_url:core.base_url,acceptance_label:core.acceptance_label,suite:name,passed:true,budget_seconds:manifest.groups[name].budget_seconds,elapsed_ms:10,required_modules:[...manifest.groups[name].modules],modules:manifest.groups[name].modules.map(name=>({name,passed:true,elapsed_ms:1}))});
const good=Object.fromEntries(required.map(name=>[name,receipt(name)]));
assert.equal(aggregate(core,good).passed,true);assert.equal(aggregate(core,{}).passed,false);
for(const name of required){
 for(const mutate of [r=>r.run_id='older-core',r=>r.source_commit='older-source',r=>r.acceptance_label='packaged',r=>r.base_url='http://another/',r=>r.passed=false,r=>r.modules.pop(),r=>r.modules[0].passed=false,r=>r.required_modules.reverse(),r=>r.budget_seconds++,r=>r.elapsed_ms=1e9]){
  const altered=structuredClone(good);mutate(altered[name]);assert.equal(aggregate(core,altered).passed,false,name+' must reject incomplete/stale receipt');
 }
}
assert.equal(aggregate({...core,core_passed:false},good).passed,false);
for(const mutate of [c=>c.core_phases.pop(),c=>c.core_phases.reverse(),c=>c.core_phases[0].entered=false,c=>c.core_phases[1].completed=false,c=>c.core_phases[2].passed=false,c=>c.core_phases[0].elapsed_ms=300001,c=>c.core_phases[1].run_id='older-core',c=>c.core_phases[1].source_commit='older-source',c=>c.core_phases[1].base_url='another-site',c=>c.core_phases[1].acceptance_label='live',c=>c.elapsed_ms=900001,c=>c.elapsed_ms=1]){const broken=structuredClone(core);mutate(broken);assert.equal(aggregate(broken,good).passed,false,'Every exact bounded core phase is required');}
const modules=Object.values(manifest.groups).flatMap(group=>group.modules);assert.equal(new Set(modules).size,modules.length);for(const name of modules)assert(fs.existsSync(__dirname+'/'+name+'.cjs'));
console.log('Explicit native suite receipt isolation/coverage contract PASSED');
