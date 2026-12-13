# Native PanelMaster baseline

Source: vendor/panelmaster/UPSTREAM.json. Copied files remain byte-identical to upstream. The root Apache-2.0 license and bundled notices are retained. The IBM Plex font declares SIL OFL in its own metadata; docs/licenses/IBM-Plex-OFL.txt supplies the official IBM notice (Git blob c35c4c618fab33da8695177b3a6cefe0810b7b28). cJSON/ttf2mesh MIT notices and PDFGen public-domain statement remain in their files. Raylib headers carry zlib/libpng terms. SVG/DXF helper provenance lacks a clear separate license grant in the inspected files; resolve that dependency/rights question before treating the whole export distribution as cleared.

Run `python scripts/check_native_model.py` with gcc. It verifies all copied source hashes, compiles the original solver.c, surfaces.c and utils.c with their bundled headers, and runs an original C fixture against their actual public functions. Linker section elimination drops unused graphics functions; no replacement CAD math or graphics/UI stubs are used.

The fixture checks parent/child rotation in physical units; base-surface boundaries; offset/center/mirror anchors; propagation of a real anchor edit to children and extensible rail length; global transform preservation on reparenting; and cycle/base protections. It keeps short-lived fixture allocations until process exit, so it is not a GUI/resource-lifecycle test.

Passed native model checks do not prove a full renderer, documented GUI workflow, import/export/save roundtrip, complete dependency licensing, browser port, branded Studio or hardware validation. Those remain acceptance work. Use the actual native components and dimensions during later integration; do not substitute a generic canvas.

## Full native build candidate

`python scripts/build_native.py --fetch-sdk` explicitly downloads the pinned raylib 6.0 source archive, verifies its SHA-256, builds the SDK in `.work`, then invokes the original PanelMaster statics and Linux build with local SDK search paths. It requires separately provisioned Linux X11/OpenGL development packages. It never installs system packages or fetches a template/HB product. The output remains an upstream baseline, not the finished branded application.

The repository CI runs core/model checks and a separate Linux application build with the renderer development packages provisioned on its ephemeral runner. Successful compilation must be followed by actual GUI and import/export/roundtrip acceptance; CI is not a production publisher.
