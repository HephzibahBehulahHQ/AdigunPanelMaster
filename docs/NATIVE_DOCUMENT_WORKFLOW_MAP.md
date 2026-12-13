# Native document workflow integration map

Source baseline: PanelMaster Apache-2.0 revision `4dd46de5caca6a8e4a7a31fc5b58ed1242ae74e1`, retained verbatim under `vendor/panelmaster`. This is a source/API map and proposed acceptance plan, not a feature-release claim. PROJECT_STATUS.md remains the sole current implementation status.

## Existing engine and missing entry points

- `include/documentation.h` and `src/documentation.c`: actual `Document`, linked `Page` and four page-entity types; `NewPage`, `AddSurfaceEntity`, `AddTextEntity`, `AddTitleBlockEntity`, `AddStickerEntity`, entity selection/deletion/reordering. Surface views retain a real `Surface *` with native drawing scale and skin/annotation/cutout/label flags.
- `src/documenteditor.c`: native `DocumentEditor` layout, page/entity tree, canvas and properties, initialized by `src/main.c`.
- `include/titleblock.h`, `src/titleblock.c`, `src/titleblockeditor.c`: actual line/rectangle title-block geometry, divisions, labels/content and per-page external fields; initialized native `TitleBlockEditor`.
- `src/menubar.c`: File actions create/open/save `.mwi` title blocks and save PDF; View actions open the two editors. The browser build explicitly removes `MenuBar()` in its generated `main.c`, so these entry points were lost from the product HUD.
- `include/surfaces.h`, `src/contextmenus.c`: native `AddAnnotation` between anchors, cutout anchors and `SaveCutouts`; dimensions already belong to real surface trees rather than page-only decorations.

## Native persistence and validation dependencies

`src/saver.c:SavePanelAssembly` already serializes `.mwa` `title_blocks`, `main_document`, pages, linked surface references, text, frame/margins, entity positions/scale/flags and title-block properties. It copies `.mwt`, `.mwc`, saved `.mwi` and sticker sources. All title blocks must first have source paths. `src/loader.c:LoadDocumentV1` restores these entities and binds names to actual loaded base surfaces/title blocks. Missing/ambiguous references must be rejected before this loader: its surface/title-block lookup loops assume valid references.

Product guards intentionally restrict `frontend/bridge/cad.c:pm_save_project` and `frontend/bridge/package.js` to panel-only packages. Exposing NewPage without fixing persistence would make a user's drawing-bearing project unsavable. The usable increment therefore must extend the verified archive contract before controls are enabled; it must retain flat safe filenames, ZIP CRC/entry/payload limits, metadata hashes/UUID identities, native source bytes and existing electrical-design/report companions.

Proposed first safe scope: original native pages, live base-surface views, text and editable title blocks in `.mwi`, complete `.mwa` project save/fresh reopen, actual PDF. Reject sticker/media entities until bounded image decoding, exact source packaging and actual media lifecycle tests exist. Do not silently drop unsupported drawings or images.

Title-block validation must cover finite positive dimensions, bounded line/rectangle counts, line orientations/ranges, valid rectangle line indexes, label uniqueness, text/position/size fields and external-property references. Document validation must cover finite dimensions/margins/positions/scales/font sizes, bounded pages/entities, valid flags/LOD, unambiguous loaded base-surface references, title-block source membership, unique names and valid per-page field references. Reject missing sources, arbitrary paths, malformed/unknown entity kinds and media before native mutation.

## Actual exports and rights

`documentation.c` implements `ExportDoc2PDF`, `ExportSurface2SVG`, `ExportSurfaceCutouts2DXF`; `saver.c` wraps them in `SaveMainDoc`, `SaveSurfaceSVG`, `SaveCutouts`. They use actual CAD drawing and physical mm conversions. PDFGen's own source/header expressly states public-domain licensing. The checked-in `libs/svg` and `libs/dxfout` source does not expose a discovered redistribution declaration in its headers; retain the existing explicit rights-review gap rather than claim those exports release-ready.

## Required acceptance before enabling

Create a native panel and real parts; create/edit page, linked view and title block; change actual native geometry and verify the linked view/PDF changes. Save complete original source bytes/UUID identities, reopen in a fresh native runtime, compare `.mwa` document/`.mwi` geometry/content/references and actual editable native state. Parse the generated PDF independently for page count and mm page size. Exercise malformed/missing/ambiguous references, invalid indexes/counts, document/media limits and supported legacy panel-only packages. Check four languages/themes, keyboard/touch, bounded floating controls, native canvas preservation and source/packaged Chromium/WebKit. Do not remove panel-only safety guards solely to make a demonstration pass.
