# Binding reports in saved native projects

When a valid report is loaded in the Studio inspector, Download native project ZIP now includes its original UTF-8 bytes as adigun-binding-report.json. It remains a read-only compiled report. Canonical editable electrical graphs and binding configuration files are not included yet.

The existing adigun-identities.json companion hashes every other package entry. Its historical native_files_sha256 field therefore also covers the optional report. Report structure and size are checked with the same inspector contract before export/import, and the saved report requires an identity companion. A structurally valid but changed report fails the source hash check. Original .mwa/.mwt/.mwc bytes are not rewritten.

Opening a project verifies the complete package before loading native files, restores native UUIDs, then restores the report into the closed inspector. Report/identity companions are kept outside the native C loader's filesystem inputs. Opening a native-only ZIP clears previous inspection data rather than carrying an unrelated report into the new project. Existing drawings still cannot be silently replaced: project opening requires an empty Studio tab.

The original report can contain an unresolved binding. Saving retains that authored evidence for review; reopening still shows the UUID as missing or the catalog as changed and never selects a substitute. Mechanical editing updates live inspection while the authored report bytes and original source digest remain intact. Clearing the inspector removes the report from subsequent ZIP saves, not from already downloaded files.

Existing limits remain: flat stored ZIP32, 16 MiB, 64 entries including both companions, report and identity metadata each at most 2 MiB, no attached drawings/title blocks/images or constrained-anchor import. Native-only older ZIPs remain readable. Older product builds that predate this optional report filename reject report-bearing ZIPs; use the updated Studio or extract the unchanged native files for an original native editor. This is format/integrity handling, not identity authentication or a hardware approval.

Transport tests verify exact authored/native bytes, report contract/size, identity coverage, report tampering and native-only compatibility. Actual browser tasks save a report-bearing project, reopen it in a fresh tab, verify equal physical geometry and UUIDs, inspect the restored report and select its original native surface. An independent Python ZIP/JSON/SHA-256 check verifies report bytes against the original imported fixture.
