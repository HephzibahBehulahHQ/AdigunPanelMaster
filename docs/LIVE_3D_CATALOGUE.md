# Components beside the live 3D editor

On a wide Studio screen, open **Components → Components**, then **View → Live 3D assembly**. The searchable catalogue stays on the left. The live canvas occupies the centre, with the selected part’s properties on the right. You can also reopen Components while 3D is already active. The existing menus are reused.

Choosing a detailed source part places an actual native component, selects its identity and opens its existing inspector. Position, rotation and authored source Z edit the same saved component. Closing and reopening the catalogue preserves an inspector draft. Smaller or shorter screens close the catalogue while preserving the 3D view and all native project data.

The catalogue and inspector reserve space for the canvas. Inspector resizing updates the central viewport; physical-terminal and wire overlays use the same dimensions. Frame measurements and layout writes are separated to avoid resize-observer feedback. The inspector remains bounded, movable, resizable and closable.

A native front-only component remains an editable 2D object and appears in the explicit unavailable-geometry list in 3D. Selecting it clears the previous source-part inspector so another component cannot be edited accidentally. No replacement 3D geometry or electrical behaviour is invented.

Release checks include actual placement and editing, selected-part drafts, unsupported selection, four languages, two themes, responsive closing, pane bounds and fresh native/source ZIP reopening in Chromium and WebKit. The existing real-wire test also checks projected endpoints and SVG/canvas alignment with the catalogue open, while preserving physical wire coordinates. Local results, CI and public release evidence are recorded separately in PROJECT_STATUS.md.
