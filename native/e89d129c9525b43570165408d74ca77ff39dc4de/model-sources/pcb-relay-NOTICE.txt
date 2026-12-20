# PCB relay source candidate

KiCad library tooling, pinned commit5d921087f483d1523fe1995bcd16a40d4e426a62. The upstream README specifies GPL-3.0-or-later unless an individual header says otherwise; model.py retains its GPL-2.0-or-later author notice. Complete copied source, parameter file, README and GPL3 text are included unmodified. Copyright remains with the respective upstream contributors; see model.py and README.

Review target: Relay_SPDT_SANYOU_SRD_Series_Form_C. This is a through-hole PCB relay, not a DIN-rail relay/socket or a verified manufacturer CAD assembly. Its source parameter row cites a manufacturer drawing; that external drawing has not yet been independently validated. No ratings, contact assignment, mounting compatibility, electrical model or manufacturer endorsement is inferred.

The geometry review must retain the rounded housing, bottom rim relief and five actual metal pins. The optional upstream top patch is a hidden 0.1mm placeholder when show_top=0; it must be excluded instead of becoming an extra solid. This candidate is not admitted to the native/runtime catalogue until geometry, provenance, editor interaction and fresh-reopen checks pass.

Distribution COPYING uses the same complete GPL3 text as the other independently copied mechanical models in this product. KiCad’s original LICENSE.GPL bytes remain unchanged at upstream/COPYING and are included in the corresponding-source archive; both full texts are preserved. This is no change to the source’s GPL-3.0-or-later grant or individual author notices.
