# Authored enclosure geometry core

Development stage: pure geometry only. No Studio control, saved-project companion or complete native cabinet-view integration is provided by this increment.

The compiler accepts a fresh result of `AdigunAuthoredPlate.inspect`, restricted to a rectangular outer boundary. User settings explicitly provide depth, wall and door thickness, left/right pivot,0–90degree opening angle, distinct UUIDs and an assumption reference. Every native inner contour must be acknowledged as an uncut reference. Native boundary changes invalidate the settings; native frame moves/rotation remain authoritative.

The shell has a back, four walls and an open front rim. It is a closed oriented manifold with material volume equal to outer volume minus the front-opening cavity. The separate door is a closed plate with its own stable identity and authored edge pivot. No hinge hardware, manufacturer fit, cutout, mounting or electrical capability is inferred.

The back is at sourceZ0 and the open front at the entered depth. Dimensions are millimetres. Native XY pose uses the existing source-to-world convention. The tests prove synthetic geometry and serialization; they do not establish actual cabinet placement, archive persistence, component mounting, whole-cabinet coordinates or browser operation.

The companion codec currently exists independently of the project loader. It bounds UTF8 data to2MiB and64records, prevents shared shell/door identities and duplicate native-tree records, and preserves prior state on malformed restores. Decoding does not approve a boundary or produce a solid. New `set` operations require fresh inspected boundaries; `compile` always revalidates the source identity and geometric bounds. ZIP registration, native-load ordering/rollback and actual browser reopening remain required before publication.
