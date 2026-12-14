# Source-backed through-hole LED

The catalogue adds one PCB LED mechanical body under **Components → Indicators**. Start a native cabinet project first. Select the LED to place it, drag or edit its position, then use **View → Live 3D assembly** to inspect the same component. Rotation, authored source Z and identity survive saving and reopening the native ZIP. The original corresponding source and licence travel with the project.

The nominal body diameter is5mm. Full source geometry includes a domed body, asymmetric5.9mm flange and two5mm rectangular leads on2.54mm pitch. Its complete bounds are approximately5.458×5.9×14mm. The native back-bound plane is the lead-tip plane; the source PCB plane is5mm above it. This is not a22mm cabinet indicator or a manufacturer-verified mounting datum.

Source: Chris Palmer2018, NopSCADlib, pinned commit7db2734fb6e4298f5840863b628861991e7d6c84. The GPL-3.0-or-later adaptation supplies a standalone corresponding-source bundle and full licence. Smooth analytic surfaces replace OpenSCAD polygon facets and its epsilon-width dome hull tip. One OCP tessellation triangle with exactly repeated source coordinates has zero area and is explicitly recorded/omitted; no nonzero-area surface triangle is removed. Other models and converters remain unchanged.

There is no inferred polarity, terminal naming, rating, brightness, electrical behaviour or verified fit. Physical source-port mappings require the existing explicit authoring workflow; unsupported electrical execution stays unsupported.

Seven geometry/source tests cover dimensions, actual solids/leads, STEP roundtrip, source tampering, rejected options and byte-identical standalone reproduction. The existing renderer passes three actual views in Chromium/WebKit. Clean compiled source44ee276a passes the real native placement/drag/edit/3D/fresh-reopen task in both engines, four locales and both themes. Evidence is in docs/evidence/led-native-44ee276a. Full CI and public release verification remain mandatory.
