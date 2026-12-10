# D2 report (T2 + T3)
Commits: 8433399d8 T2, 1911912e3 T3.
T2: saveEnds.when 'trigger' (types/schema, waitsOutsideTurnEnd skips turn-end roll, describe+i18n); charm.linkedToCondition (schema, registry field, applyCharm sets linkedTo via linkAnchor, skips when no anchor); removeEffects restores side when a linked charm effect is removed (via restoreCharm). Data: aboleth dominate-mind, dominate person/beast/monster (shared dominateEffects()).
T3: spellFailure.verbalOnly (schema, registry, i18n, filter in spellGesturesFail), verbalCastBlocked + 422 in spell-mutation before slot spend (skipped for legendary). Data: invisible-stalker vortex (verbal block linked to grappled, dot tick sourceTurnStart), Silence zone (verbalOnly instead of disable_spell_casting).
Verdicts: aboleth dominate-mind and vortex -> FULL; dominate x3, silence already FULL (now honest).
Shared artifacts landed in T3: regenerated spells.json, monster-actions-p12-d2 test, p11d-flag-fields test.
Not run: tests/tsc. eslint + pnpm cycles clean (0 SCC).
Budget requests: OpenAPI size test (238_400) may need a bump (charm.linkedToCondition, saveEnds.when enum, verbalOnly) - controller to measure.
Notes: verbalOnly/somaticOnly mutual exclusion not enforced in schema (union members are plain objects). 422 reuses BATTLE_CASTER_CANNOT_CAST. Dominate spell-level saveEnds is wisdom for all three.
