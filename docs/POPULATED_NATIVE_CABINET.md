# Editable populated cabinet lesson

Choose **Project → Examples → Populated cabinet example** in an empty Studio. New project contains only empty metal/plastic cabinet templates; it does not load sample parts. This creates a real native MetalCabinet_500x600 template with its existing mounting plate, door front/back and flange views. It refuses to replace an open panel. A partially failed creation is retained and reported as partial rather than silently discarded or presented as complete.

The mounting plate contains three actual DIN rails with endpoint anchors, four native wire ducts, five detailed public breakers and twelve detailed public relays. The door-front view contains one detailed public controller and three selector devices. All six part definitions and the cabinet template come from the already pinned Apache-2.0 public native source; their geometry/source bytes remain unchanged. This arrangement demonstrates editing, not new component-library breadth, electrical compatibility, standards compliance, thermal clearance or hardware suitability.

**Project → Cabinet views** switches the actual mounting plate, door front, door back and flange drawing surfaces without changing their geometry or identities. Native dimensions remain millimetres. Front and back views remain independent surfaces; the lesson does not claim automatic hole propagation, an assembled 3D cabinet or manufacturing-verified cutouts.

To move a rail and its group, open **Rail and duct layout**, select that rail, choose **Resize selected rail / duct**, and change its precise endpoints. The original anchor solver moves the rail and its attached component children. Select a rail before opening **Components** to place additional original parts under that rail.

For bounded copy/arrangement tasks, select a component or rail on the canvas or in the rail-layout instance list, then open **Cabinet views → Selected part / rail**:

- **Duplicate selected source part** loads the same original native source into a new leaf instance, retaining its parent, instance size/origin/rotation, label and tint, and assigning a distinct persistent UUID. Set an X/Y offset in mm. Anchored/constrained/generic parts, parts with children or custom anchor/cut modifications are rejected; this is not a general hierarchy clone. Rail-fixed axes cannot be offset.
- **Arrange selected rail children** centres unanchored leaf components by their real native widths and the requested gap. It supports horizontal DIN rails and rejects groups that exceed the rail span before changing anything. It does not infer a manufacturer's mounting datum or guarantee installation compatibility.

Save the actual native project ZIP. In a fresh Studio tab, open that ZIP to restore original detailed source files, all four native views, placed geometry, anchors, rail hierarchy and instance identities. The panel-only package's existing limitations remain unchanged by this increment; document/media support is developed separately.

The dedicated browser task creates the example through visible controls, verifies all 28 initial identities and source geometry, switches all views, moves a populated rail through visible endpoint tools, duplicates and arranges a real breaker group, rejects an over-wide arrangement, and checks original source bytes/UUIDs/hierarchy across native save/fresh reopen. It also exercises four locales/themes and responsive view controls. Test/release state is recorded solely in PROJECT_STATUS.md; this guide is not a claim that the increment has been deployed or the full video acceptance is complete.
