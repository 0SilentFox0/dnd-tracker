# Simplify report (p13)
- mitigate.ts: explodingD10 reuses `explodeRolls` instead of a hand-rolled loop.
- freeze-spell-roll.ts: reuses `DICE_TERM_PATTERN` instead of a local regex.
- variant.ts, sustain-zone-mutation.ts: un-exported types used only locally (CastVariant, SustainZoneBody).
- Reviewed new files/comments/exports: no other duplication, dead exports or redundant comments found.
- tsc clean; test:related: 4 pre-existing size-budget failures (openapi, openapi-4f2, openapi-4f4, tool-schemas), unrelated to these edits.
