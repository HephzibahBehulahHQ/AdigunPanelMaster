# PanelMaster Studio: owner review proposal

Status: planning preview requested by the owner. Pause implementation and publishing until this design is reviewed. Preserve the approved landing page. This is a proposed workflow, not a claim that the complete product already works.

![Proposed PanelMaster Studio layout](design/panelmaster-studio-proposal.png)

Visual concept only. The pictured presets, editable cabinet, starter kit and controls describe the proposed build; the image is not evidence that these functions are implemented or electrically verified. Preserve all five brand links, existing menus, four locales, themes and existing project functions in implementation.

## Reference and scope

Use OWNER_BUILD_PROMPT.md, VIDEO_REFERENCE_REVIEW.md, OWNER_COMPONENT_SOURCES.md and the HB fixed-canvas rules. Preserve the actual product-local native model, source components, physical units, stable identities and original project files. All code, assets, catalogues and deployment remain inside this repository.

## Proposed screen

- One menu line containing every existing menu and compact account, language, theme and search controls; dropdowns overlay without moving the canvas.
- One frequently-used tools line with icons and tooltips: project files, undo/redo, selection, movement, rotation, dimensions, snap, grid, zoom, Fit and 2D/3D views.
- Full fixed canvas behind floating panels. New cabinets fit fully within the usable area with a visible margin. Fit and Actual size are separate view commands; neither changes physical dimensions.
- Collapsible left library for cabinet templates, components, rails, cable ducts and trays. Compact right properties for the actual selection. Both panels open/close without resizing or reframing the canvas.
- Compact bottom status and Canvas panels toggle. Scrolling belongs inside panels, never the Studio document. Keyboard, touch and short screens need their own usable panel arrangement.

## New cabinet workflow

1. New project opens a compact template chooser: wall-mounted, floor-standing, double-door, outdoor, junction box and empty mounting plate. These are editable authored presets, not unsupported manufacturer certifications.
2. Selecting a preset shows width, height, depth, material, door/hinge and mounting-plate properties before insertion.
3. Optional starter kit: choose rails, cable ducts, breakers/contactors, terminals and power supply, with a clear count and preview. Empty cabinet remains available.
4. Insert once; open a fully visible cabinet at an appropriate zoom. Select, drag, edit and resize supported authored cabinet geometry through handles or exact millimetres. Cabinet, plate, front/back door and flange are distinct editable views/entities.
5. Dimension changes preserve component identity, mounts and project data. Show collisions or parts outside the new boundary; do not silently shrink hardware or erase wiring.

## Layout and components

- Drag a rail, duct or supported tray into the cabinet; draw/drag endpoints, change valid dimensions and orientation, and edit exact values in properties.
- Drag components from the library onto the plate or a compatible rail. Use actual parent/anchor relationships, alignment, spacing, duplicate, rotation and undo/redo.
- Authored shapes and supported parametric objects have editable physical geometry. Manufacturer devices keep source dimensions; use a documented size/variant when available rather than stretching a product picture and misrepresenting physical fit.
- Keep component search, categories, dimensional previews and source/license details accessible without long descriptions covering the drawing.
- Connections use explicit actual terminal identities and routing. Moving a connected component updates attached wire routes; junction, disconnect, delete and undo must be real operations. Physical cable routes and schematic connections remain distinct, linked records.
- Electrical operation requires a supported implemented model and reproducible calculation; geometry or a connected-looking line alone never proves electrical behaviour.

## Lightweight behaviour

Default to 2D. Load detailed 3D/source meshes only when requested, cache local assets and avoid rebuilding unchanged geometry on every pointer movement. Suspend hidden rendering, virtualise/page large libraries, and measure startup, dragging, zoom and memory on desktop and a modest device. Do not promise performance without evidence.

## Delivery order after owner review

1. Cabinet startup, camera, fixed canvas, clean menus and properties.
2. Editable cabinet presets and optional starter kits.
3. Rail/duct/tray placement, resizing and actual component mounting.
4. Wiring, terminal identity, routing and supported electrical models.
5. Whole-workflow verification, performance and source-reviewed release.

For every increment, exercise visible UI actions from a new project through placing/editing/moving/resizing/undo and fresh-context save/reopen. Verify physical sizes, IDs, anchors and connections, all four interface languages, themes, no overlapping controls and unchanged canvas bounds. Show the reviewable result before claiming completion. The broader original engineering/simulation/export plan remains in force; this proposal organises its cabinet-building entry workflow.
