# Canonical electrical design document

This foundation stores authored engineering data, distinct from a compiled connection or binding report. It does not yet add electrical editing or a native ZIP companion to Studio.

`python -m backend --format electrical-design --graph source.json [--binding-file mapping-v2.json] > design.json`

The command requires an explicit source graph; it does not silently substitute the educational drainage reference. Optional persistent UUID mappings must match the source graph fingerprint before migration. Assignments, catalog IDs, citations, terminals, connections and PLC tags are retained without inferred ratings or pin geometry. No mapping is invented when omitted.

The document has `version: 1`, `kind: adigun-electrical-design`, `graph` and `bindings`. Graph schema 1.1 sorts component/wire/tag arrays by UTF-16 identity and serializes with RFC 8785 JSON Canonicalization Scheme. SHA-256 of those exact bytes is stored in bindings.graph_sha256. Invalid Unicode scalars, nonfinite numbers and integers outside the interoperable safe range are rejected. Object order and entity-array order do not change the digest; terminal order remains meaningful. Legacy graph 1.0 canonical bytes and existing report fingerprints are unchanged. Migration recalculates the fingerprint explicitly.

The strict model rejects unknown fields, missing graph components referenced by mappings, duplicate component/UUID assignments and graphs exceeding 4096 components or 8192 wires/tags. UUID existence in a real native assembly is separately checked by the existing persistent resolver; document validation alone never certifies a native match or hardware compatibility.

Tests compare Python output against independent ECMAScript serialization for Unicode and IEEE-754 formatting boundaries, check source preservation, tampering and CLI import/export. The standalone frontend contract validates complete documents and rejects bad references, fingerprints, unsafe revisions, Unicode and unknown fields. Its Node tests roundtrip into the Python model. Actual browser UI integration, native ZIP storage, editing/undo and synchronized engineering views remain pending.

The pinned Python dependency `rfc8785==0.1.4` is Trail of Bits' Apache-2.0 implementation, https://github.com/trailofbits/rfc8785.py . Its distribution retains its license; no dependency code is vendored. The small independent JavaScript test oracle uses ECMAScript JSON.stringify and UTF-16 key sorting.
