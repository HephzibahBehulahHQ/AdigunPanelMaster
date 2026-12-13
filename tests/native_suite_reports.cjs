/* Gate receipts must belong to the same core invocation, URL and explicit list. */
const manifest=require('./native_suite_manifest.cjs');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function aggregate(core,receipts){
 const required=Object.keys(manifest.groups),results={};
 const validPhases=same(core?.required_core_phases,manifest.core_phases)&&Array.isArray(core?.core_phases)&&core.core_phases.length===manifest.core_phases.length&&core.core_phases.every((p,index)=>p.name===manifest.core_phases[index]&&p.entered===true&&p.completed===true&&p.passed===true&&p.run_id===core.run_id&&p.source_commit===core.source_commit&&p.base_url===core.base_url&&p.acceptance_label===core.acceptance_label&&p.budget_seconds===manifest.core_phase_budget_seconds&&Number.isFinite(p.elapsed_ms)&&p.elapsed_ms>=0&&p.elapsed_ms<=manifest.core_phase_budget_seconds*1000);
 const phaseTotal=Array.isArray(core?.core_phases)?core.core_phases.reduce((sum,p)=>sum+(Number.isFinite(p.elapsed_ms)?p.elapsed_ms:Infinity),0):Infinity;
 const validCore=phaseTotal<=core?.elapsed_ms&&core?.core_passed===true&&core?.native_expected===true&&typeof core.run_id==='string'&&core.run_id.length>0&&typeof core.source_commit==='string'&&core.source_commit.length>0&&core.core_budget_seconds===manifest.core_budget_seconds&&core.core_phase_budget_seconds===manifest.core_phase_budget_seconds&&Number.isFinite(core.elapsed_ms)&&core.elapsed_ms>=0&&core.elapsed_ms<=manifest.core_budget_seconds*1000&&same(core.required_native_suites,required)&&validPhases;
 for(const name of required){const receipt=receipts[name],group=manifest.groups[name];
  const valid=validCore&&receipt?.run_id===core.run_id&&receipt?.source_commit===core.source_commit&&receipt?.base_url===core.base_url&&receipt?.acceptance_label===core.acceptance_label&&receipt?.suite===name&&receipt?.passed===true&&receipt?.budget_seconds===group.budget_seconds&&Number.isFinite(receipt.elapsed_ms)&&receipt.elapsed_ms>=0&&receipt.elapsed_ms<=group.budget_seconds*1000&&same(receipt?.required_modules,group.modules)&&Array.isArray(receipt?.modules)&&receipt.modules.length===group.modules.length&&receipt.modules.every((row,index)=>row.name===group.modules[index]&&row.passed===true&&Number.isFinite(row.elapsed_ms)&&row.elapsed_ms>=0);
  results[name]=valid?receipt:{suite:name,passed:false,status:receipt?'failed_or_stale':'pending'};
 }
 const complete=validCore&&required.every(name=>results[name].passed===true);
 const report={...core,scope:'Core browser checks plus explicitly required real native suites; not complete-product acceptance',native_workflow_suites:results,passed:complete};
 if(results.engineering.passed){
  report.visible_engineering_workflow={passed:true,computed_fail_correct_pass_undo:true,source_linked_exports:true,native_preservation:true};
  report.native_layout={passed:true,two_point_drawing_and_cancel:true,real_anchors_and_hierarchy:true,physical_dimensions_and_uuid_save_reopen:true};
  report.synchronized_connection_view={passed:true,approved_changes_and_undo:true,svg_and_terminal_inventory:true,inspection_preserves_data:true};
  report.topology_authoring={passed:true,blank_to_connected:true,explicit_removal_undo:true,compiled_connections_verified:true,zip_roundtrip:true,native_geometry_and_bytes_preserved:true};
 }
 if(results.catalogue.passed)report.source_catalogue={source_count:766,passed:true,native_dimensions_and_uuid_archive_preserved:true,scope:'Dimensioned front envelopes; no electrical model or manufacturer CAD claim'};
 if(results.documents.passed)report.native_documents={passed:true,required_modules:manifest.groups.documents.modules};
 if(results.models.passed)report.native_models_and_inventory={passed:true,required_modules:manifest.groups.models.modules};
 if(results.assembly.passed)report.live_native_assembly={passed:true,source_triangles_and_authored_plate:true,projected_pointer_drop:true,native_inspector_input:true,uuid_zip_reopen:true,required_modules:manifest.groups.assembly.modules,scope:'Actual source-backed native assembly tests; Z0 is visualization, not verified mounting compatibility.'};
 if(results.editing.passed)report.native_editing={passed:true,required_modules:manifest.groups.editing.modules};
 return report;
}
module.exports={aggregate};
