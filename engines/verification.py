"""Source-pinned bounded drainage verification; not general electrical/PLC verification."""
from fractions import Fraction
import hashlib
import rfc8785
from pydantic import Field, model_validator
from engines.drainage import Scenario, simulate
from engines.editing import design_digest
from schemas.electrical import ElectricalDesign


class VerificationScenario(Scenario):
    duration_s: float = Field(default=12, strict=True, ge=0.000001, le=300)
    step_s: float = Field(default=0.1, strict=True, ge=0.000001, le=1)
    trip_at_s: float = Field(default=6, strict=True, ge=0, le=300)
    inflow_per_s: float = Field(default=0.06, strict=True, ge=0, le=1)
    duty_flow_per_s: float = Field(default=0.04, strict=True, ge=0, le=1)
    standby_flow_per_s: float = Field(default=0.10, strict=True, ge=0, le=1)
    failover_limit_s: float = Field(default=0.5, strict=True, ge=0, le=300)
    initial_level: float = Field(default=0.4, strict=True, ge=0, le=1)
    alarm_level: float = Field(default=0.73, strict=True, gt=0, le=1)

    @model_validator(mode='after')
    def bounded_clock(self):
        for value in (self.duration_s, self.step_s):
            if (Fraction(str(value)) * 1_000_000).denominator != 1:
                raise ValueError('Verification clock values must be integer microsecond multiples')
        if Fraction(str(self.duration_s)) / Fraction(str(self.step_s)) > 10000:
            raise ValueError('Verification exceeds 10000 fixed steps')
        return self


def reference_contract(design: ElectricalDesign):
    graph = design.graph
    kinds = {'THR1':'overload', 'PLC1':'plc', 'P1':'motor', 'P2':'motor'}
    if {c.id:c.kind for c in graph.components} != kinds or len(graph.wires) != 1 or len(graph.plc_tags) != 1:
        raise ValueError('Only the complete bounded drainage reference topology is supported')
    wire, tag = graph.wires[0], graph.plc_tags[0]
    if ((wire.source.component, wire.source.terminal, wire.destination.component, wire.destination.terminal)
            != ('THR1','96','PLC1','X04') or wire.role != 'control' or wire.contact not in ('NO','NC')):
        raise ValueError('Unsupported physical control-input topology')
    if tag.id != 'duty_overload_healthy' or tag.address != 'X04' or tag.wire_id != wire.id or tag.expected_contact != 'NC':
        raise ValueError('The bounded PLC model requires the declared fail-safe NC X04 logic')
    return wire, tag


def verify_design(design: ElectricalDesign, scenario: VerificationScenario | None = None,
                  expected_design_sha256: str | None = None) -> dict:
    design = ElectricalDesign.model_validate(design.model_dump(mode='json'))
    scenario = VerificationScenario.model_validate((scenario or VerificationScenario()).model_dump(mode='json'))
    before = design_digest(design)
    if expected_design_sha256 is not None and before != expected_design_sha256:
        raise ValueError('Electrical source changed before verification')
    wire, tag = reference_contract(design)
    report = {
        'format':'adigun-drainage-verification-v1',
        'design_sha256':before,
        'graph_sha256':design.bindings.graph_sha256,
        'coverage':{
            'components':sorted(c.id for c in design.graph.components),
            'control_wire':wire.id,
            'plc_tag':tag.id,
            'logic':'NOT X04 AND duty-command AND NOT duty-feedback',
            'not_evaluated':['manufacturer ratings','electrical power transients','general PLC programs',
                             'HMI programs','native geometry','physical terminal compatibility'],
        },
        'assumptions':{'duty_on_level':0.4,'duty_off_level':0.2,'clock_unit':'integer microseconds',
                       'max_steps':10000,'scope':'Educational contact/process failover scenario only'},
        'result':simulate(design.graph, scenario),
    }
    report['receipt_sha256'] = hashlib.sha256(rfc8785.dumps(report)).hexdigest()
    return report
