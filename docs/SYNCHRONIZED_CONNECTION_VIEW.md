# Synchronized logical connections and terminals

Project → Connections and terminals opens a closed floating read-only projection of the current electrical document. Every declared wire appears exactly once across pages of 24. The terminal tab includes all declared terminals, including those with no links; connected/unconnected means graph references, not measured electrical state.

The view refreshes from the same workspace after imports, approved edits and undo. Unapproved previews do not change it. Selection shows the actual wire, source/destination component citations and related PLC tag expectations. Displayed revision and SHA-256 identify the current graph. While a new projection is being compiled, SVG export is disabled. Read-only inspection never modifies authored data or native geometry.

Wide workspaces can retain one authoring/contact/inspection pane beside the connection view, with reserved rail/header/footer gaps. Narrow/short workspaces keep one pane; resizing preserves the editing draft and closes the read-only view when needed. Escape closes the focused pane. Source identifiers and data stay canonical while controls support en/de/yo/pcm and parent themes.

Wire rows support pointer and keyboard inspection. Connections have natural-size readable text, explicit fit/zoom and local scrolling. The current SVG page can be downloaded with source endpoints, declared role/contact/area and graph digest. Export escapes text and rejects characters unsupported by XML 1.0 instead of changing identifiers or emitting active markup. The terminal inventory is paginated separately.

This is graph-derived logical inspection, not IEC symbols, physical wire routing, graphical schematic editing or hardware verification. Native part selection/assignment and 3D remain separate pending work. Current validation/release state is recorded only in PROJECT_STATUS.md.
