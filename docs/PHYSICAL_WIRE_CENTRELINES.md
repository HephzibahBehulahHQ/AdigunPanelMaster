# Source connections in the live 3D cabinet

A real schematic connection appears as a straight centre line in 3D when both
of its declared source ports have explicit authored locations on admitted
component meshes. It retains the schematic wire UUID and both physical terminal
UUIDs. The properties panel identifies the ends using existing component and
terminal names; the full wire UUID remains available in the tooltip.

## Use

1. Place admitted detailed parts in the native cabinet.
2. In **Project → Schematic · source terminals**, place the source symbols and
   explicitly associate them with those native parts.
3. Draw a wire between actual declared source ports.
4. Open **View → Live 3D assembly** and select each relevant part.
5. Under **Physical terminals**, choose the associated source port, supply a
   project label/reference and click its actual mesh surface.
6. **Wire centre lines** reports the mapped connection. Moving or rotating the
   native part, or changing its authored Z, moves the derived endpoint.

Removing a schematic wire removes the derived line. Recreating it gives the
new wire its own UUID while retaining the authored endpoint locations. Removing
an endpoint mapping hides the line and reports the missing mapping; undo restores
it. Saved projects preserve the existing source graph and physical annotations;
no extra archive document is introduced.

## Boundaries

The centre line is not a physical cable solid or a checked routing path. It
establishes no cable size, insulation, clearance, cut length or electrical-device
behaviour. Authored locations remain project assumptions, not manufacturer
pinout claims. Schematic drawing coordinates and bends are not physical
millimetre positions or cabinet routing waypoints.

Missing mappings, endpoints outside the active native view and coincident
locations are explicit states. Changed native definitions, source hashes and
forged endpoint triangles reject. The compiler accepts at most8,192 source
connections; the view displays at most512 centre lines and reports that limit.

## Acceptance

The pure engine checks actual pinned source geometry, transform tracking,
current loaded definitions, stale/forged data, missing/other-view/coincident
states and diagram/physical coordinate separation. The separately bounded
browser task performs actual schematic and native UI actions, real surface
picking, move/rotate/Z editing, four languages, two themes, source deletion and
rewiring, mapping removal/undo and fresh native project reopen in Chromium and
WebKit. CI and actual public verification remain required before release.
