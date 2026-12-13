"""Fixed-step process/contact/PLC/HMI reference model, not hardware validation."""
from fractions import Fraction
from pydantic import Field
from schemas.graph import Citation, Component, DesignGraph, PLCTag, StrictModel, TerminalRef, Wire


class Scenario(StrictModel):
    duration_s: float = Field(default=12, gt=0, le=300)
    step_s: float = Field(default=0.1, gt=0, le=1)
    trip_at_s: float = Field(default=6, ge=0)
    initial_level: float = Field(default=0.4, ge=0, le=1)
    inflow_per_s: float = Field(default=0.06, ge=0)
    duty_flow_per_s: float = Field(default=0.04, ge=0)
    standby_flow_per_s: float = Field(default=0.10, ge=0)
    alarm_level: float = Field(default=0.73, gt=0, le=1)
    failover_limit_s: float = Field(default=0.5, ge=0)


def reference_graph(contact: str = "NC") -> DesignGraph:
    spec = Citation(document="drainage-reference-v1", clause="REQ-14", locator="Duty trip must start standby within 0.5 s")
    return DesignGraph(revision=1, project="Drainage pit reference", components=(
        Component(id="THR1", kind="overload", terminals=("95", "96"), citation=spec),
        Component(id="PLC1", kind="plc", terminals=("X04", "COM"), citation=spec),
        Component(id="P1", kind="motor", terminals=("U", "V", "W"), citation=spec),
        Component(id="P2", kind="motor", terminals=("U", "V", "W"), citation=spec),
    ), wires=(Wire(id="W_X04", source=TerminalRef(component="THR1", terminal="96"), destination=TerminalRef(component="PLC1", terminal="X04"),
                    role="control", contact=contact, gauge_mm2=1.5,
                    citation=Citation(document="E-103", clause="THR1 auxiliary contact", locator="X04 control input")),),
        plc_tags=(PLCTag(id="duty_overload_healthy", address="X04", wire_id="W_X04", expected_contact="NC",
                        citation=Citation(document="PLC-main", clause="Rung 48", locator="NOT X04 AND duty-command AND NOT duty-feedback")),))


def simulate(graph: DesignGraph, scenario: Scenario = Scenario()) -> dict:
    tags = [t for t in graph.plc_tags if t.id == "duty_overload_healthy"]
    if len(tags) != 1:
        raise ValueError("Reference scenario requires the duty overload tag")
    tag = tags[0]
    wire = next(w for w in graph.wires if w.id == tag.wire_id)
    dt = Fraction(str(scenario.step_s))
    duration = Fraction(str(scenario.duration_s))
    if duration / dt > 100_000:
        raise ValueError("Scenario exceeds the bounded step budget")
    rows = []
    level = scenario.initial_level
    duty_command = False
    alarm = False
    first_due = None
    first_standby = None
    for index in range(int(duration / dt) + 1):
        now = float(index * dt)
        trip = now >= scenario.trip_at_s
        duty_command = level >= 0.4 or (duty_command and level > 0.2)
        duty_feedback = duty_command and not trip
        input_high = not trip if wire.contact == "NC" else trip
        # PLC consumes the physical input. Expected polarity is checked separately;
        # it is never used to manufacture the physical signal or a failing trace.
        standby = duty_command and not duty_feedback and not input_high
        if trip and duty_command and first_due is None:
            first_due = now
        if trip and standby and first_standby is None:
            first_standby = now
        alarm = alarm or level >= scenario.alarm_level
        rows.append({"time_s": now, "level": level, "duty_command": duty_command, "duty_running": duty_feedback,
                     "x04": input_high, "standby_running": standby, "alarm_latched": alarm})
        level = max(0.0, min(1.0, level + float(dt) * (scenario.inflow_per_s - scenario.duty_flow_per_s * duty_feedback - scenario.standby_flow_per_s * standby)))
    failures = []
    if wire.contact != tag.expected_contact:
        failures.append({"code": "CONTACT_POLARITY_MISMATCH", "wire": wire.id, "physical": wire.contact, "expected": tag.expected_contact,
                         "citations": [wire.citation.model_dump(), tag.citation.model_dump()]})
    if first_due is not None:
        deadline = first_due + scenario.failover_limit_s
        if rows[-1]["time_s"] < deadline:
            failures.append({"code": "FAILOVER_WINDOW_INCOMPLETE", "deadline_s": deadline})
        elif first_standby is None or first_standby > deadline:
            failures.append({"code": "FAILOVER_MISSED", "time_s": deadline, "wire": wire.id,
                             "citations": [wire.citation.model_dump(), tag.citation.model_dump()]})
    else:
        failures.append({"code": "FAULT_NOT_EXERCISED"})
    return {"model": "educational-drainage-v1", "graph_revision": graph.revision, "scenario": scenario.model_dump(),
            "trace": rows, "failures": failures, "passed": not failures}
