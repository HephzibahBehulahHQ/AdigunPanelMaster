# AdigunPanel Master

Independent HB Elektroniker native parametric CAD development preview, using the actual Apache-2.0 PanelMaster foundation and its physical millimetre surfaces, anchors, hierarchy and native formats.

[Native preview](https://adigunpanelmaster.hephzibahbehulah.com/) · [Studio](https://adigunpanelmaster.hephzibahbehulah.com/#studio) · [Current source and tested scope](PROJECT_STATUS.md)

The bounded native workflow opens the supplied cabinet, places the sample two-pole breaker, edits its position/rotation through the original C model, exports geometry and saves/reopens supported panel-only native ZIPs. The free sizing lesson calculates balanced three-phase steady current with explicit assumptions. Common shell, lesson, native-host commands and search support en/de/yo/pcm and persistent light/dark appearance. The specialist upstream CAD canvas remains English; model IDs and user content stay canonical.

Account, server trial and BOT services are **not configured**. No authentication, local renewable trial, cloud saving or AI acceptance is claimed. Native ZIP scope excludes attached drawings, title blocks, images and constrained-anchor import; download supported work before reload.

This is not a complete industrial/Outerport platform, full PLC/HMI runtime, vendor-validated sizing/manufacturing BOM, standards certification or hardware validation. SVG/DXF helper redistribution terms remain unresolved for complete-release review. Preserve all bundled notices and model limits; see [acceptance](docs/ACCEPTANCE.md), [native baseline](docs/NATIVE_BASELINE.md) and [model limits](docs/MODEL_LIMITS.md).

## Independent reference calculations

Python3.11+: `python -m pip install -e .`, then `python -m unittest discover -s tests -v`. `python -m backend --contact NC` computes a passing bounded reference; `--contact NO` computes polarity/failover failures with citations and exits1. `--format bom` emits graph-derived CSV. Synthetic reference calculations are not the complete industrial platform.

Product code, models, accounts, calculations and publisher remain owned by this repository. No other product runtime/provider namespace is imported. Existing CNAME and Pages publisher are preserved. Source/check/release status is recorded separately in PROJECT_STATUS.md.
