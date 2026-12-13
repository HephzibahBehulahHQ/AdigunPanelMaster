"""Deterministic graph connection reports; not IEC schematic or manufacturing output."""
import csv
import hashlib
import json
from io import StringIO
from xml.etree import ElementTree as ET

from schemas.graph import DesignGraph

SVG = "http://www.w3.org/2000/svg"
ET.register_namespace("", SVG)
ROWS_PER_PAGE = 24


def _csv(rows):
    out = StringIO(newline="")
    writer = csv.writer(out)
    for row in rows:
        # Spreadsheet viewers must not interpret user terminal/citation text as formulas.
        writer.writerow("'" + value if isinstance(value, str) and
                        value.lstrip().startswith(("=", "+", "-", "@")) else value
                        for value in row)
    return out.getvalue().encode("utf-8")


def _element(parent, tag, text=None, **attrs):
    values = {k: str(v) for k, v in attrs.items()}
    for value in [*values.values(), *([] if text is None else [text])]:
        # Fail explicitly instead of emitting malformed XML or silently changing IDs.
        if any(not (c in "\t\n\r" or 0x20 <= ord(c) <= 0xD7FF or
                    0xE000 <= ord(c) <= 0xFFFD or 0x10000 <= ord(c) <= 0x10FFFF) for c in value):
            raise ValueError("Connection report contains text unsupported by XML 1.0")
    element = ET.SubElement(parent, "{" + SVG + "}" + tag, values)
    if text is not None:
        element.text = text
    return element


def _label(parent, text, limit, **attrs):
    element = _element(parent, "text", text if len(text) <= limit else text[:limit-1] + "…", **attrs)
    _element(element, "title", text)
    return element


def _sheet(graph, wires, page, pages, digest):
    height = 190 + max(1, len(wires)) * 64
    root = ET.Element("{" + SVG + "}svg", {"viewBox": f"0 0 1200 {height}", "role": "img",
                                         "font-family": "monospace", "font-size": "14"})
    _element(root, "title", f"{graph.project}: connection report {page}/{pages}")
    _element(root, "desc", "Graph-derived terminal-to-terminal connections. Not a physical layout or certified schematic.")
    _element(root, "rect", x=0, y=0, width=1200, height=height, fill="#ffffff")
    _element(root, "text", "AdigunPanel Master — connection report", x=24, y=28, fill="#102234")
    _label(root, f"{graph.project} | revision {graph.revision} | page {page}/{pages}", 125, x=24, y=52)
    _element(root, "text", f"Graph SHA-256: {digest}", x=24, y=76)
    _element(root, "text", "Source terminal", x=24, y=108)
    _element(root, "text", "Wire / contact / section", x=420, y=108)
    _element(root, "text", "Destination terminal", x=820, y=108)
    for index, wire in enumerate(wires):
        y = 138 + index * 64
        group = _element(root, "g", **{"data-wire-id": wire.id})
        _element(group, "title", f"{wire.citation.document} / {wire.citation.clause} / {wire.citation.locator}")
        for endpoint, x, align in ((wire.source, 24, "start"), (wire.destination, 1176, "end")):
            _label(group, f"{endpoint.component} : {endpoint.terminal}", 34, x=x, y=y,
                     **{"text-anchor": align, "data-component": endpoint.component, "data-terminal": endpoint.terminal})
        _element(group, "line", x1=330, y1=y-4, x2=810, y2=y-4, stroke="#075e79",
                 **{"stroke-width": 2})
        for x in (330, 810):
            _element(group, "circle", cx=x, cy=y-4, r=4, fill="#075e79")
        _label(group, f"{wire.id} | {wire.role} | {wire.contact or '—'} | {wire.gauge_mm2:g} mm²", 45,
                 x=420, y=y+22)
    if not wires:
        _element(root, "text", "No connected wires. See terminals.csv for all declared terminals.", x=24, y=138)
    _element(root, "text", "Logical connection report only. Open terminals: terminals.csv. Full provenance: graph.json.",
             x=24, y=height-20)
    return ET.tostring(root, encoding="utf-8", xml_declaration=True)


def compile_documents(graph: DesignGraph) -> dict[str, bytes]:
    """Compile an immutable validated graph; all output names are fixed or generated."""
    if len(graph.components) > 4096 or len(graph.wires) > 8192 or sum(len(c.terminals) for c in graph.components) > 32768:
        raise ValueError("Document compilation exceeds the bounded graph budget")
    canonical = graph.model_dump(mode="json")
    for key in ("components", "wires", "plc_tags"):
        canonical[key].sort(key=lambda value: value["id"])
    encoded = (json.dumps(canonical, ensure_ascii=False, sort_keys=True, indent=2, allow_nan=False) + "\n").encode("utf-8")
    digest = hashlib.sha256(encoded).hexdigest()
    links = {}
    for wire in graph.wires:
        for endpoint in (wire.source, wire.destination):
            links.setdefault((endpoint.component, endpoint.terminal), []).append(wire.id)
    terminals = [("component", "terminal", "status", "wire_ids")]
    parts = [("component", "kind", "rated_current_a", "source_document", "source_clause", "source_locator")]
    for component in sorted(graph.components, key=lambda value: value.id):
        parts.append((component.id, component.kind, component.rated_current_a or "", component.citation.document,
                      component.citation.clause, component.citation.locator))
        for terminal in sorted(component.terminals):
            wires = sorted(links.get((component.id, terminal), []))
            terminals.append((component.id, terminal, "connected" if wires else "open", json.dumps(wires, ensure_ascii=False)))
    files = {"graph.json": encoded, "terminals.csv": _csv(terminals), "parts.csv": _csv(parts)}
    wires = sorted(graph.wires, key=lambda value: value.id)
    pages = max(1, (len(wires) + ROWS_PER_PAGE - 1) // ROWS_PER_PAGE)
    for page in range(pages):
        files[f"connections-{page+1:03}.svg"] = _sheet(graph, wires[page*ROWS_PER_PAGE:(page+1)*ROWS_PER_PAGE], page+1, pages, digest)
    manifest = {"format": "adigun-connection-report-v1", "graph_sha256": digest, "revision": graph.revision,
                "scope": "Logical connection reports and terminal inventory; not IEC symbols, routing or manufacturing approval",
                "files": {name: hashlib.sha256(data).hexdigest() for name, data in files.items()}}
    files["manifest.json"] = (json.dumps(manifest, indent=2, sort_keys=True) + "\n").encode("utf-8")
    return files
