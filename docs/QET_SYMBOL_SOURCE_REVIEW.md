# QElectroTech symbol source review

Owner-supplied reference: qelectrotech/qelectrotech-source-mirror, pinned at 1fa041ee921cc15c2a50d003eeed0653456ee261. The program is GPL-2.0; this work does not copy its program code. Its actual element bank is the separate `elements` Git submodule, qelectrotech/qelectrotech-elements at c74a97a96baf055309b4976e2c2ce9506f621cb5.

The collection's own ELEMENTS.LICENSE separately allows use/modification/integration in diagrams and specifies CC-BY-3.0 redistribution outside diagrams. The complete original multilingual notice is copied verbatim in catalogue/qet-symbols/ELEMENTS.LICENSE with exact blob/SHA-256 provenance, including its no-machine-learning-training clause. This project uses selected assets as runtime drawing symbols, not as training samples. Preserve source/author credit with redistributed raw and derived symbols.

The pinned collection tree contains 9,028 .elmt paths. That is source metadata, not an adopted, working or hardware-ready component count. Named manufacturer paths include PLC/controllers, power supplies, protection, drives and connection products. Drawing names/manufacturer references remain source declarations, not proof of manufacturer endorsement, exact mechanical CAD, ratings or SPICE behaviour.

The XML assets hold graphical primitives, user-visible names/text and actual terminal positions/orientations. Those schematic drawing coordinates are not automatically physical millimetres. A separate assembly-plan graphics branch also exists; its physical scale must be supported by explicit source information before native mechanical use. A parser must reject unsupported constructs rather than draw a generic placeholder or invent terminals.

The next scoped increment is a small diverse, attributed exact-file subset plus an original bounded XML importer and schematic placement/connectivity/export roundtrip. Program algorithms are not copied. Current implementation/release status remains solely PROJECT_STATUS.md.
