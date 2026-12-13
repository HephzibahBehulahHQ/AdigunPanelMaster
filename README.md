# AdigunPanel Master

An independent HB Elektroniker engineering product combining the actual PanelMaster parametric CAD foundation with an independently implemented Outerport-style design graph, deterministic compilers and cross-domain verification.

**Scoped development preview:** the real native C/WebAssembly panel Studio, local original-format project ZIPs and educational sizing lesson are available at [the product site](https://adigunpanelmaster.hephzibahbehulah.com/) and [Studio](https://adigunpanelmaster.hephzibahbehulah.com/#studio). This branch improves common-interface language/theme/search and narrow-screen usability; its exact release gates remain recorded in [PROJECT_STATUS.md](PROJECT_STATUS.md). Specialist C properties remain English. Accounts, server trials and AI are unavailable. The complete industrial engineering platform, 3D routing, full PLC runtime and manufacturing/standards acceptance remain unfinished.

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

The actual native PanelMaster C code retains its original license, formats and physical geometry. Outerport's proprietary code is not available to fork; its broader capabilities require our own engineering. Source/asset references are recorded in [provenance](docs/PROVENANCE.json). This product has no runtime, build or account connection to Adigun Spice or any other HB product.

The existing CNAME and independent legacy Pages publisher are preserved. Product metadata distinguishes the native development preview from full product acceptance.

## Live development preview

[Landing page](https://adigunpanelmaster.hephzibahbehulah.com/) · [Native Studio](https://adigunpanelmaster.hephzibahbehulah.com/#studio). Includes the HB shell, sizing lesson and real native browser CAD example/geometry export. Account, Trial and BOT menus are present; their backend actions remain disabled. The complete combined engineering product is still in development; PROJECT_STATUS.md records tested scope and remaining work.
