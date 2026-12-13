# AdigunPanel Master

An independent HB Elektroniker engineering product combining the actual PanelMaster parametric CAD foundation with an independently implemented Outerport-style design graph, deterministic compilers and cross-domain verification.

**Current public availability: coming soon.** This branch now contains an executable typed-graph, sizing and contact/PLC/process reference foundation. It does not yet contain a released CAD Studio, 3D router, full PLC runtime, configured AI/accounts or a manufacturing-ready workflow. See [PROJECT_STATUS.md](PROJECT_STATUS.md) for the sole current status and [acceptance](docs/ACCEPTANCE.md) for the full requirements.

## Run the real core reference

Python 3.11 or later:

```sh
python -m pip install -e .
python -m unittest discover -s tests -v
python -m backend --contact NC
python -m backend --contact NO
python -m backend --format bom
```

NC produces a passing reference trace. NO computes the physical input inversion, misses failover and exits 1 with CAD/PLC citations. `--format bom` emits CSV derived from the graph. Reports use synthetic example data; read [model limits](docs/MODEL_LIMITS.md) before interpreting them. Outputs are calculations, not prerecorded illustrations.

The native PanelMaster code will be integrated with its original license/formats and verified geometry. Outerport's proprietary code is not available to fork; its broader capabilities require our own engineering. Source/asset references are recorded in [provenance](docs/PROVENANCE.json). This product has no runtime, build or account connection to Adigun Spice or any other HB product.

The existing CNAME and public availability metadata are preserved. No production application has been deployed by this checkpoint.

## Live development preview

[Landing page](https://adigunpanelmaster.hephzibahbehulah.com/?v=90dacd15) · [Native Studio](https://adigunpanelmaster.hephzibahbehulah.com/?v=90dacd15#studio). Includes the HB shell, sizing lesson and real native browser CAD example/geometry export. Account, Trial and BOT menus are present; their backend actions remain disabled. The complete combined engineering product is still in development; PROJECT_STATUS.md records tested scope and remaining work.
