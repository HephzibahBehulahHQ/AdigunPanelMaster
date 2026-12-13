/* Explicit required modules: no availability probes, fallback or silent skips. */
module.exports=Object.freeze({
 version:1,
 core_budget_seconds:300,
 groups:Object.freeze({
  engineering:Object.freeze({budget_seconds:240,modules:Object.freeze(['topology_panel','native_layout_tools','engineering_workflow'])}),
  editing:Object.freeze({budget_seconds:300,modules:Object.freeze(['template_change','native_pointer_editing','populated_cabinet','native_fit_clearance','panel_coordination'])}),
  catalogue:Object.freeze({budget_seconds:180,modules:Object.freeze(['source_catalogue_ui','source_catalogue_native'])})
 })
});
