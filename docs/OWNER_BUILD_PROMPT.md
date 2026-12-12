reference website https://www.outerport.com/

Comprehensive System Build Prompt: Neuro-Symbolic Industrial Engineering & Verification Studio
1. Role & Objective
Act as a Principal Systems Architect, Industrial Automation Engineer, and Full-Stack AI Engineer. Your goal is to design, architect, and implement a production-ready Neuro-Symbolic Industrial Design and Verification Platform.
This platform enables engineering teams to design electrical control panels, process piping systems, PLC logic, and HMI interfaces from natural language specifications or legacy drawings, while deterministically compiling deliverables and running lockstep multi-domain simulations before physical fabrication (Pre-FAT).
---
2. Core Architectural Mandate: Separation of Reasoning and Truth
You must strictly enforce a neuro-symbolic boundary:
AI Agents (Reasoning Layer): Translate unstructured specifications, load lists, and parsed legacy drawings into structured mutations against a central graph model. Agents never guess electrical ratings, draw raw SVG coordinates directly, or approximate physical behavior.
Deterministic Engines (Verification & Compilation Layer): Compute electrical sizing, thermal margins, transient inrush, 3D spatial routing, CAD drawing generation, Bill of Materials (BOM) compilation, and time-stepped PLC/HMI/circuit co-simulation. Every check must be mathematically reproducible and cite exact source evidence.
---
3. System Architecture & Modules
Module A: Canonical Design Graph (Single Source of Truth)
Build a strongly typed, versioned graph store (PostgreSQL + JSONB / Neo4j + Pydantic/TypeScript schemas) where every engineering discipline connects through shared component tags:
Nodes: Power sources, breakers, contactors, overload relays, transformers, terminal blocks, PLC racks/I/O modules, HMI widgets, pumps, valves, sensors, and enclosure hardware.
Typed Edges: Power bus connections, control signal wires (with wire numbers, gauges, and contact polarity `NO`/`NC`), process piping lines, PLC tag bindings, and 3D mounting relationships.
Provenance & Citations: Every node, edge, and parameter stores source metadata (specification clause ID, legacy sheet number, bounding-box pixel coordinates, or PLC rung number).
Closed-Loop Propagation: Editing a component rating, wire connection, or ladder rung updates the graph once and triggers automatic recompilation of all downstream sheets, 3D layouts, BOMs, and test suites.
Module B: Multi-Discipline Compilers
Implement deterministic compilers that read the Canonical Design Graph and generate synchronized outputs:
2D Electrical & Process CAD Compiler (`ezdxf`, `ReportLab`):
Generate multi-sheet drawing packages: Single-Line Diagrams, Three-Line Power Schematics, Control Circuits, Terminal Tables, and P&IDs.
Enforce standard drafting conventions (IEC 60617 / ANSI / ISA-5.1), automatic cross-referencing, grid coordinates, and title blocks.
3D Panel Layout & Wire Router (`CadQuery` / `build123d`, `OpenCascade`):
Place enclosures, DIN rails, slotted wire ducts, and components in 3D space.
Route conductors through wire ducts and door umbilical looms with automatic duct fill calculation and zero-collision verification.
Export native `STEP` assemblies, door cutout drawings, and cut-to-length wire lists.
Synchronized Bill of Materials (BOM) Compiler:
Aggregate every part sized against rated loads into structured `CSV`/`JSON`/`XLSX` outputs synced 1:1 with schematic tags.
Module C: Multi-Layer Co-Simulation & Seam Verification Engine
Build a unified, single-clock simulation runtime that executes four layers in lockstep:
Electrical & Physics Solver (`NumPy`/`SciPy`, `PySpice`): Models circuit continuity, coil energization, motor starting inrush currents, thermal overload trip curves, and physical process dynamics (e.g., fluid level rising/falling based on pump flow rates).
PLC Logic Runtime (`MatIEC` / IEC 61131-3 interpreter): Executes Ladder Diagram (LD), Structured Text (ST), and Function Block Diagram (FBD) scans against live simulated electrical I/O states.
HMI Runtime: Evaluates operator screen states, alarm latches, pushbuttons, and indicator lamps bound to PLC tags.
Automated Test Generation & Seam Defect Detection:
Convert written requirements and interlock rules into branching test scenarios (normal operation, sensor ramps, fault injection, recovery).
Detect cross-domain "seam" defects—such as a physical relay contact wired Normally-Open (`NO`) when the PLC interlock expects Normally-Closed (`NC`)—where single-tool checks pass individually but fail together.
Output reproducible time-series waveforms and diagnostic traces citing the exact spec clause, schematic sheet/line, PLC rung, and HMI element.
Module D: Legacy Drawing Ingestion & Parsing Pipeline
Build a computer-vision and document-understanding pipeline to convert historical `PDF`, `PNG`, `TIFF`, and `DWG`/`DXF` files into reusable graph sub-models:
Sheet Classification: Identify page types (Single-Line, Control Schematic, P&ID, BOM).
Legend-Aware Symbol & Text Detection: Detect electrical/process symbols, connection lines, and text labels calibrated against the sheet's own legend.
Ontology Mapping & Netlist Assembly: Map extracted entities to standard ontologies (e.g., CFIHOS / ISA-5.1), assemble line-by-line connectivity, recalculate ratings for new loads, and attach exact region citations (`page`, `x`, `y`, `w`, `h`) for engineer sign-off.
Module E: Executable Company Design-Rule Checker (DRC)
Provide a rule engine allowing engineering teams to encode internal checklists and standards (e.g., IEC 60364, UL 508A, NEC) as deterministic assertions run against the graph and simulation waveforms before Factory Acceptance Testing (FAT).
---
4. Interactive Studio Frontend Specification
Build a modern, dark-mode industrial engineering web workspace (`Next.js`, `React`, `TypeScript`, `Tailwind CSS`):
Left Panel (Agent & Spec Co-Pilot): Conversational interface displaying step-by-step engineering actions (sizing breakers, placing branches, wiring controls, compiling sheets, running verification) with inline status badges (`0 open checks`).
Center Workspace (Multi-Tab Artifact Viewer):
Interactive 2D CAD Sheet Viewer (Single-Line, Control Circuit, P&ID) with pan/zoom, grid coordinates, and clickable citation highlights.
Interactive 3D Panel Cutaway Viewer (`React Three Fiber` / `Three.js`) showing open enclosure doors, DIN rails, wire ducts, routed conductors, and fault-highlighting overlays.
Live Waveform & Trace Inspector displaying synchronized time-series plots across `panel_mode`, `process_level`, `cad_signals`, and `plc_outputs` with exact failure timestamps.
Synchronized Parts List (BOM) & Rule Check Inspector.
Top Action Bar: One-click `Verify` (runs static DRC & sizing rules) and `Run` (executes dynamic co-simulation scenarios) controls.
---
5. Security, Deployment & Model Agnosticism
Model-Agnostic LLM Layer: Support pluggable frontier APIs, private VPC endpoints, or local self-hosted weights via a unified tool-calling interface. Enforce zero training on customer engineering data.
Deployment Modes: Containerized architecture (`Docker` / `Kubernetes`) supporting cloud, customer VPC, on-premises, or fully air-gapped offline execution.
Interoperability: Import/export adapters for `DWG`/`DXF`, `PDF`, `STEP`, `LD`/`ST`, `KiCad`/`Gerber`, and `CSV`/`JSON` APIs for ERP/PLM integration.
---
6. Phased Implementation Plan
Deliver the system in four concrete milestones:
Milestone 1 (Core Graph & Electrical MVP): Define the canonical JSON/Python schema, implement deterministic breaker/overload sizing rules, build the `ezdxf` single-line & BOM compiler, and deliver a CLI verification runner.
Milestone 2 (Lockstep CAD + PLC Simulator): Implement the single-clock simulator connecting electrical relay states to a PLC ladder evaluator, complete with fault injection and waveform trace generation.
Milestone 3 (Studio UI & 3D Layout): Build the Next.js workspace with interactive schematic tabs, waveform viewer, and `build123d` + `Three.js` 3D DIN-rail panel assembly generator.
Milestone 4 (Legacy Parser & Cross-Domain Expansion): Add CV/OCR drawing ingestion with region citations and extend the canonical graph to P&IDs and PCB/harness interfaces.
---
7. Execution Instructions
Begin by generating:
The complete directory structure for the monorepo (`backend/`, `engines/`, `frontend/`, `schemas/`).
The core Python `Pydantic` models for the Canonical Design Graph (including components, terminals, wires, PLC tags, and citation metadata).
A working reference implementation of the Drainage Pit Control Panel (main breaker, duty/standby pumps, level control, high-water alarm) demonstrating graph construction, deterministic sizing, and a simulated `NO` vs. `NC` failover fault trace.