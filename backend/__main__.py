import argparse
import csv
import json
from io import StringIO
from pathlib import Path
from engines.documents import compile_documents
from schemas.graph import DesignGraph
from engines.drainage import reference_graph, simulate
from engines.sizing import MotorLoad, select_breaker, overload_setpoint


def main():
    parser = argparse.ArgumentParser(description="AdigunPanel Master deterministic reference runner")
    parser.add_argument("--contact", choices=("NC", "NO"), default="NC")
    parser.add_argument("--format", choices=("json", "bom", "documents"), default="json")
    parser.add_argument("--graph", type=Path, help="Validated design JSON; supported with --format documents")
    parser.add_argument("--output-dir", type=Path, help="New directory for --format documents; existing directories are never overwritten")
    args = parser.parse_args()
    if (args.graph or args.output_dir) and args.format != "documents":
        parser.error("--graph and --output-dir require --format documents")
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
