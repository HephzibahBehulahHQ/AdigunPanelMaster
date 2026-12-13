# Converted named industrial source candidates

All three remain runtime_admitted:false. These are scoped source/geometry conversions, not complete native workflow or electrical/hardware acceptance. Existing two admitted CC-BY components and their guards remain unchanged.

| Named source model | Actual source geometry | Native front | Actual mesh | Limits |
|---|---|---|---|---|
| Carroll & Meynell CCM300/230 community mechanical body | Valid1-solid120 x106 x88mm body; nominal120mm overall height/14mm terminal keepout separate |124points/129lines |3184vertices/3132triangles | No invented terminals, electrical ratings or verified mounting |
| Peacefair PZEM-021 community panel meter | Valid3-solid89.6 x49.6 x24.4mm body/bezel/aperture surface/separate retaining tabs |36points/48lines |1236vertices/1452triangles | No invented LCD digits/rear connectors/pins or machining cutout |
| Mean Well LRS-150-24 community mechanical housing | Valid6-panel159 x97 x30mm casing;495 actual through-perforations, source bores/polygon cutouts |4283points/4286lines |63178vertices/128352triangles | HOUSING ONLY, industrial panel mount NOT DIN; terminal block/PCB/heatsink/earth strap/screws omitted |

The source-specific modified generators and original NopSCADlib model/data retain GPL-3.0-or-later and Chris Palmer attribution. Original product support helpers are separately Apache-2.0 with explicit SPDX/copyright and full licence text beside their source copies in every deterministic source ZIP. Native skin/every mesh vertex and triangle remain unchanged across that licence clarification. Exact old/new identities, bundle hashes and geometry hashes are in SUPPORT_CODE_LICENSE_MIGRATION.json; old source/history/proof remain reachable through commit79b118d and archive/industrial-before-support-license.

Validation: local5-test CCM/PZEM source/BRep/deterministic/fresh-ZIP-only subprocess suite passed; local2-test LRS actual perforated body/deterministic/fresh-ZIP-only subprocess suite passed; independent Node source identities/native indices/finite mm/actual mesh bounds/source ZIP hashes pass for all3; migration/licence regression passed. Dedicated CI49125826589 at0faea66 passed both actual source-geometry jobs, including the supply's fresh-process rebuild. The historical branch foundations49124321496 failed its authored-document name/pagination preservation browser assertion; no main/release check was cancelled or changed here. Root owns integration/release validation.

Still required before admission: strict GPL source-companion project export/import, actual native placement/rotation/UUID save/fresh reopen, source/geometry-consistent actual application3D render and native workflow acceptance. Remaining full-video families, genuine DIN supplies/contactors and full Outerport workflows are not implied complete by these three mechanical candidates.
