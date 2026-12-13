import argparse
import csv
import json
from io import StringIO
from engines.drainage import reference_graph, simulate
from engines.sizing import MotorLoad, select_breaker, overload_setpoint


def main():
    parser = argparse.ArgumentParser(description="AdigunPanel Master deterministic reference runner")
    parser.add_argument("--contact", choices=("NC", "NO"), default="NC")
    parser.add_argument("--format", choices=("json", "bom"), default="json")
    args = parser.parse_args()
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
