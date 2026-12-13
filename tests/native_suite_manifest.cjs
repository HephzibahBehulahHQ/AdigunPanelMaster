/* Explicit required modules: no availability probes, fallback or silent skips. */
module.exports=Object.freeze({
 version:1,
 core_budget_seconds:900,
 core_phase_budget_seconds:300,
 core_phases:Object.freeze(['shell_native','bindings_archives','design_verification']),
 groups:Object.freeze({
  engineering:Object.freeze({budget_seconds:240,modules:Object.freeze(['topology_panel','native_layout_tools','engineering_workflow'])}),
  editing:Object.freeze({budget_seconds:480,modules:Object.freeze(['populated_cabinet','native_fit_clearance','panel_coordination','native_persistent_panels','native_edit_tools','drawing_annotations_native'])}),
  catalogue:Object.freeze({budget_seconds:180,modules:Object.freeze(['source_catalogue_ui','source_catalogue_native'])})
 })
});
