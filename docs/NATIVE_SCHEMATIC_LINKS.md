# Cabinet and schematic identity associations

Development contract only. The development ZIP validator accepts the optional companion after validating the sealed native identities and verified source schematic. The development Studio now loads the codec and adds an association editor inside the existing schematic properties pane. Frame save/restore carries the companion under the existing native ZIP seal. Actual compiled-browser acceptance is still pending. This branch is not released.

An owner-authored association identifies one placed native component by its UUID and exact catalogue identity, and one source schematic symbol by its UUID and exact verified definition identity. A contactor or relay may have multiple associated symbols; each symbol can belong to only one physical instance. Catalogue IDs and display names never auto-match or transfer an association to another component.

Movement and renaming preserve associations. Deleting a linked device/symbol, replacing its definition, or changing its catalogue identity makes the association invalid. The future UI must offer explicit removal/reassignment and retain the original project on failure. Duplication must not silently duplicate associations.

The optional companion is bounded to 1 MiB and 10,000 associations. Every record retains an explicit project citation. Unknown fields, invalid Unicode, duplicate symbols, stale identities and missing context are rejected. Project integration must validate the native registry and schematic against their existing source/identity gates first, then include this companion under the unchanged package hash seal.

This association does **not** establish physical terminal coordinates, manufacturer compatibility, ratings or electrical simulation behaviour. Source terminals remain source schematic terminals. Physical pin mappings and supported deterministic electrical models require separate explicit contracts and evidence. No inferred pin, generic 3D wire or automatic simulation is introduced here.
