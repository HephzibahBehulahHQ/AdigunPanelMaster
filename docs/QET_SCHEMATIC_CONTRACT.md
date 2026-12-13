# Source-backed schematic contract

The original importer consumes only the exact local .elmt files and collection notice in `catalogue/qet-symbols`. Program GPL-2.0 source is not included or linked. Runtime symbol assets retain their separate CC-BY-3.0 attribution and original no-ML-training notice. The initial bank has six named electrical symbol definitions with 91 source terminals, and two unscaled front graphics with zero terminals. One inconsistent Siemens variant remains retained but hard-quarantined. These are drawing definitions, not verified hardware/CAD/SPICE models.

## Build and bank URL

Run `python scripts/build_qet_symbols.py --output-dir <directory>` after installing this project's normal Python dependencies. It performs no network requests. Copy only `qet-symbol-bank.json` to the native asset directory; load it relative to the immutable native entrypoint URL. The generator also writes an actual vector gallery, a connected endpoint demonstration, JSON source documents/connectivity and a byte-hash receipt. The example demonstrates coordinates/connectivity, not electrical wiring correctness.

The bank format is `adigun-qet-symbol-bank-v1`; units are `qet-drawing-unit`, never implicit millimetres. The bank includes `definitions`, the original `licence_notice`, `source_program_code_adopted:false` and a separate `definition_sha256` index. That index is convenience data and must itself be verified.

Each definition has `id`, `identity_material`, `format`, `source_uuid`, all original names/information, source definition attributes, element/kind information, units, declared view box, normalized primitives/terminals, capabilities, licence and rendering notes. `physical_mm_scale` is null. Capability flags explicitly deny physical CAD, manufacturer verification, device simulation and whole-device terminal coverage.

## Identity and trust boundary

Importer marker: `adigun-qet-element-import-v2`. `identity_material` has exactly `source`, `importer`, `normalized_sha256`. The normalized hash is SHA-256 of RFC8785 bytes of every definition field except `id` and `identity_material`. The definition ID is `QET_` plus SHA-256 of RFC8785 bytes of the identity material. Verify both hashes. Editing top-level primitives, terminals, names or capabilities under an unchanged ID must fail; updating only the convenience fingerprint index cannot bypass this.

`bank_index` enforces these checks and the restricted source/capability/licence contract. `validate_bank_against_sources(bank, directory)` independently regenerates the entire normalized bank from pinned local XML/notice and compares it. Source review and build receipts establish the trusted asset input; a self-hash is not manufacturer authentication. The frontend must use only the reviewed immutable bundled bank, not accept a user-supplied bank or definition set through document import.

An SVG document records only the fingerprints of definitions it actually uses, so adding an unrelated definition does not invalidate it. A missing/changed used definition fails instead of falling back to a generic symbol.

## Placement document

Strict document fields:

- `kind: "adigun-schematic-document"`, integer `version:1`, `units:"qet-drawing-unit"`.
- `view_box:[x,y,width,height]`, all finite JSON numbers; positive width/height.
- `instances:[{id,definition_id,x,y,rotation_deg,label}]`. IDs are canonical UUIDv4; label is exact user text, max512 characters. Rotations are integer 0/90/180/270. Coordinates are numbers, not numeric strings or booleans.
- `connections:[{id,a,b,waypoints}]`. UUIDv4 wire ID; endpoints `{instance_id,terminal_id}`; optional manual intermediate points `[{x,y}]`. Unknown terminals, duplicate wires and self-endpoints fail.

`document_model` validates without changing caller data. `connection_report` recomputes actual world endpoints when parts move/turn, derives explicit connected networks and reports unconnected source terminals. A geometric crossing is not a junction. Default no-waypoint routing is endpoint A → (B.x,A.y) → B with consecutive duplicate points removed. No electrical compatibility or physical wire length is inferred.

Source local origin is the QET hotspot. Declared bounds are `[-hotspot_x,-hotspot_y,width,height]`; local positive Y points down. Quarter-turn 90 maps (x,y) → (-y,x). North/east/south/west are graphical port directions only. Terminal IDs preserve source UUIDs as `port-<canonical-source-uuid>`; an absent UUID would use the explicit source ordinal. Preserve blank source names: five selected electrical definitions leave85 terminals unnamed; WAGO names its six L1.in/out, N.in/out and PE.in/out terminals explicitly. Never derive names from adjacent text.

## Rendering and editable SVG

`render_svg` draws actual normalized source primitives, explicit wires and user labels. `import_svg` accepts this bounded product format, validates metadata/used source fingerprints, rejects active/foreign SVG content and checks that visible graphics and attribution match the editable document. SVGs remain ordinary viewable vector files; editing/import requires known matching source definitions.

Primitives are line/rectangle/ellipse/polygon/arc/static text/dynamic text/terminal. Use precomputed `svg_path` for arcs to avoid cross-language trigonometric drift. Polygon closure defaults true when omitted, per audited pinned format behaviour. Dynamic text frames are preserved. Fonts use an explicitly different system sans-serif presentation: size=source points×4/3; annotation-frame width=max(1,Unicode codepoint count)×font size×0.6, height=font size×1.25, padding2 and radius1. These are rendering annotations, not engineering dimensions or bit-identical Qt font metrics.

Dynamic ElementInfo `info_name:"label"` uses the explicit nonempty instance label; other source text remains exact. Without a source label slot, the user caption is added at view-box X and view-box Y−8. Source `keep_visual_rotation` defaults true: local text angle is source text angle minus instance angle when locked, otherwise the original text angle. Text translation stays in local source coordinates. This affects real PSR/ABB and other source labels; Eaton explicitly opts out.

Source-format facts were audited at program commit1fa041ee921cc15c2a50d003eeed0653456ee261: `partpolygon.cpp` blobc86170cabc5f30cb9742cf7cbd2e021dd8f13d70 (closure), `partarc.cpp` blobceb89d24ed71c02ed371b513bffb7dddaa545991 (serialized degrees) and `dynamicelementtextitem.cpp` blobb5ef6a8d96043ab63e1bf225ec53a05d6097c940 (text frames/orientation default). Those files were read for format semantics; no program code is copied.

Current implementation/release state belongs solely in PROJECT_STATUS.md. The bank/document/compiler does not establish full component/video parity, hardware validation or a simulation backend.
