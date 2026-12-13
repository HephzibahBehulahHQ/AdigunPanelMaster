import argparse
import csv
import json
from io import StringIO
from pathlib import Path
from engines.documents import compile_documents
from schemas.graph import DesignGraph
from schemas.electrical import ElectricalDesign, make_electrical_design
from engines.editing import ContactEdit, ContactEditor, design_digest
from engines.topology import TopologyEditor, TopologyTransaction, new_design
from engines.assignment import AssignmentEditor, AssignmentEdit
from schemas.native import NativeSnapshot, NativeBindingSet, NativeInstanceRegistry, PersistentBindingSet
from engines.bindings import resolve_bindings, resolve_persistent_bindings
from engines.drainage import reference_graph, simulate
from engines.sizing import MotorLoad, select_breaker, overload_setpoint


def main():
    parser = argparse.ArgumentParser(description="AdigunPanel Master deterministic reference runner")
    parser.add_argument("--contact", choices=("NC", "NO"), default="NC")
    parser.add_argument("--format", choices=("json", "bom", "documents", "binding-report", "electrical-design", "contact-edit", "new-design", "topology-edit", "assignment-edit"), default="json")
    parser.add_argument("--graph", type=Path, help="Validated design JSON for --format documents or binding-report")
    parser.add_argument("--output-dir", type=Path, help="New directory for --format documents; existing directories are never overwritten")
    parser.add_argument("--native-snapshot", type=Path, help="Actual pm_snapshot v1 JSON for binding-report or assignment-edit")
    parser.add_argument("--binding-file", type=Path, help="Explicit binding JSON: source-bound version 1 or persistent UUID version 2")
    parser.add_argument("--instance-registry", type=Path, help="Actual pm_instance_ids JSON for version 2 binding reports or assignment-edit")
    parser.add_argument("--design", type=Path, help="Authored electrical-design JSON for an edit format")
    parser.add_argument("--edit", type=Path, help="Explicit typed edit JSON for an edit format")
    parser.add_argument("--approve", help="Exact reviewed proposal SHA-256; outputs approved design instead of preview")
    parser.add_argument("--project-name", help="Explicit project name for --format new-design")
    args = parser.parse_args()
    if args.project_name is not None and args.format != "new-design":
        parser.error("--project-name requires --format new-design")
    if (args.design or args.edit or args.approve is not None) and args.format not in ("contact-edit", "topology-edit", "assignment-edit"):
        parser.error("--design, --edit and --approve require an edit format")
    if args.graph and args.format not in ("documents", "binding-report", "electrical-design"):
        parser.error("--graph requires --format documents, binding-report or electrical-design")
    if args.output_dir and args.format != "documents":
        parser.error("--output-dir requires --format documents")
    if (args.native_snapshot or args.instance_registry) and args.format not in ("binding-report", "assignment-edit"):
        parser.error("--native-snapshot and --instance-registry require binding-report or assignment-edit")
    if args.binding_file and args.format not in ("binding-report", "electrical-design"):
        parser.error("--binding-file requires binding-report or electrical-design")
    if args.format == "new-design":
        if args.project_name is None:
            parser.error("--format new-design requires --project-name")
        try:
            print(new_design(args.project_name).model_dump_json(indent=2))
        except ValueError as error:
            parser.error(str(error))
        return
    if args.format == "assignment-edit":
        if not (args.design and args.edit and args.native_snapshot and args.instance_registry):
            parser.error("assignment-edit requires --design, --edit, --native-snapshot and --instance-registry")
        try:
            editor = AssignmentEditor(ElectricalDesign.model_validate_json(args.design.read_bytes()))
            snapshot = NativeSnapshot.model_validate_json(args.native_snapshot.read_bytes())
            registry = NativeInstanceRegistry.model_validate_json(args.instance_registry.read_bytes())
            proposal = editor.preview(AssignmentEdit.model_validate_json(args.edit.read_bytes()),
                design_digest(editor.design), snapshot, registry)
            if args.approve is not None:
                print(editor.approve(args.approve, snapshot, registry).model_dump_json(indent=2))
            else:
                print(json.dumps({"format": "adigun-assignment-edit-preview-v1", **proposal.model_dump(mode="json")}, indent=2))
        except (ValueError, OSError) as error:
            parser.error(str(error))
        return
    if args.format in ("contact-edit", "topology-edit"):
        if not (args.design and args.edit):
            parser.error("--format contact-edit or topology-edit requires --design and --edit")
        try:
            editor_type, edit_type = (ContactEditor, ContactEdit) if args.format == "contact-edit" else (TopologyEditor, TopologyTransaction)
            editor = editor_type(ElectricalDesign.model_validate_json(args.design.read_bytes()))
            proposal = editor.preview(edit_type.model_validate_json(args.edit.read_bytes()), design_digest(editor.design))
            if args.approve is not None:
                print(editor.approve(args.approve).model_dump_json(indent=2))
            else:
                print(json.dumps({"format": "adigun-" + args.format + "-preview-v1", **proposal.model_dump(mode="json")}, indent=2))
        except (ValueError, OSError) as error:
            parser.error(str(error))
        return
    if args.format == "electrical-design":
        if not args.graph:
            parser.error("--format electrical-design requires an explicit --graph")
        graph = DesignGraph.model_validate_json(args.graph.read_bytes())
        bindings = PersistentBindingSet.model_validate_json(args.binding_file.read_bytes()) if args.binding_file else None
        print(make_electrical_design(graph, bindings).model_dump_json(indent=2))
        return
    if args.format == "binding-report":
        if not (args.graph and args.native_snapshot and args.binding_file):
            parser.error("--format binding-report requires --graph, --native-snapshot and --binding-file")
        graph = DesignGraph.model_validate_json(args.graph.read_bytes())
        snapshot = NativeSnapshot.model_validate_json(args.native_snapshot.read_bytes())
        binding_data = json.loads(args.binding_file.read_bytes())
        if not isinstance(binding_data, dict):
            parser.error("Binding JSON must be an object")
        if binding_data.get("version", 1) == 2:
            if not args.instance_registry:
                parser.error("Version 2 binding reports require --instance-registry")
            report = resolve_persistent_bindings(graph, snapshot,
                NativeInstanceRegistry.model_validate_json(args.instance_registry.read_bytes()),
                PersistentBindingSet.model_validate(binding_data))
        else:
            if args.instance_registry:
                parser.error("--instance-registry is only used by version 2 bindings")
            report = resolve_bindings(graph, snapshot, NativeBindingSet.model_validate(binding_data))
        print(json.dumps(report, indent=2, allow_nan=False))
        return
    if args.format == "documents":
        if args.output_dir is None:
            parser.error("--format documents requires --output-dir")
        graph = DesignGraph.model_validate_json(args.graph.read_bytes()) if args.graph else reference_graph(args.contact)
        files = compile_documents(graph)
        args.output_dir.mkdir()  # Fail on existing targets; no project replacement.
        for name, data in files.items():
            (args.output_dir / name).write_bytes(data)
        print(json.dumps({"output_dir": str(args.output_dir), "files": list(files)}))
        return
    graph = reference_graph(args.contact)
    if args.format == "bom":
        out = StringIO()
        writer = csv.writer(out)
        writer.writerow(("tag", "kind", "source_document", "source_clause"))
        writer.writerows((c.id, c.kind, c.citation.document, c.citation.clause) for c in graph.components)
        print(out.getvalue(), end="")
        return
    load = MotorLoad(shaft_power_w=1500, line_voltage_v=200, efficiency=0.85, power_factor=0.8)
    current = load.current_a()
    report = simulate(graph)
    report["sizing"] = {"motor_current_a": current, "branch_breaker_a": select_breaker(current, (6, 10, 16, 20, 32)),
                        "overload_setpoint_a": overload_setpoint(current, 5, 8),
                        "limit": "Educational steady-load rule only; no inrush, thermal, short-circuit coordination or standards certification"}
    print(json.dumps(report, indent=2, allow_nan=False))
    raise SystemExit(0 if report["passed"] else 1)


if __name__ == "__main__":
    main()
