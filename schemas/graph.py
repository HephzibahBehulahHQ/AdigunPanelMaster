from typing import Literal
import json
import rfc8785
from pydantic import BaseModel, ConfigDict, Field, model_validator


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True, allow_inf_nan=False)


class Citation(StrictModel):
    document: str = Field(min_length=1)
    clause: str = Field(min_length=1)
    locator: str = Field(min_length=1)


class Component(StrictModel):
    id: str = Field(pattern=r"^[A-Za-z][A-Za-z0-9_-]*$")
    kind: Literal["source", "breaker", "contactor", "overload", "motor", "plc", "sensor", "terminal"]
    terminals: tuple[str, ...] = Field(min_length=1)
    citation: Citation
    rated_current_a: float | None = Field(default=None, gt=0)

    @model_validator(mode="after")
    def unique_terminals(self):
        if len(set(self.terminals)) != len(self.terminals) or any(not t.strip() for t in self.terminals):
            raise ValueError("Terminal identities must be unique and nonempty")
        return self


class TerminalRef(StrictModel):
    component: str
    terminal: str


class Wire(StrictModel):
    id: str = Field(min_length=1)
    source: TerminalRef
    destination: TerminalRef
    role: Literal["power", "control"]
    contact: Literal["NO", "NC"] | None = None
    gauge_mm2: float = Field(gt=0)
    color: str | None = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$", exclude_if=lambda value: value is None)
    citation: Citation


class PLCTag(StrictModel):
    id: str = Field(min_length=1)
    address: str = Field(min_length=1)
    wire_id: str
    expected_contact: Literal["NO", "NC"]
    citation: Citation


class DesignGraph(StrictModel):
    schema_version: Literal["1.0", "1.1"] = "1.0"
    revision: int = Field(ge=1)
    project: str = Field(min_length=1)
    components: tuple[Component, ...]
    wires: tuple[Wire, ...]
    plc_tags: tuple[PLCTag, ...]

    def canonical_bytes(self) -> bytes:
        data = self.model_dump(mode="json")
        for key in ("components", "wires", "plc_tags"):
            data[key].sort(key=lambda value: value["id"].encode("utf-16be") if self.schema_version == "1.1" else value["id"])
        if self.schema_version == "1.1":
            return rfc8785.dumps(data)
        return (json.dumps(data, ensure_ascii=False, sort_keys=True, indent=2, allow_nan=False) + "\n").encode("utf-8")

    @model_validator(mode="after")
    def connectivity(self):
        components = {c.id: c for c in self.components}
        wires = {w.id: w for w in self.wires}
        if len(components) != len(self.components) or len(wires) != len(self.wires):
            raise ValueError("Component and wire IDs must be unique")
        if len({t.id for t in self.plc_tags}) != len(self.plc_tags) or len({t.address for t in self.plc_tags}) != len(self.plc_tags):
            raise ValueError("PLC tag IDs and addresses must be unique")
        for wire in self.wires:
            if wire.source == wire.destination:
                raise ValueError("A wire cannot connect a terminal to itself")
            for endpoint in (wire.source, wire.destination):
                c = components.get(endpoint.component)
                if c is None or endpoint.terminal not in c.terminals:
                    raise ValueError("Wire endpoint does not identify a real terminal")
        for tag in self.plc_tags:
            wire = wires.get(tag.wire_id)
            if wire is None or wire.role != "control" or wire.contact is None:
                raise ValueError("PLC contact tag must reference a control contact wire")
        if self.schema_version == "1.1":
            # JCS rejects invalid Unicode scalar data and integers outside the
            # shared JavaScript/Python safe domain before a design can be saved.
            self.canonical_bytes()
        return self
