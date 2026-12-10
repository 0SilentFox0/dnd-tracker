# D6 / T9 HOMM report

Tests written, not run (per rules). eslint on touched dirs, `pnpm cycles` clean (0 SCC); content:coverage heroes-homm: skills 120/120 FULL, spells 55/55 FULL.

## Changes
- compensation: `castSpellOnHit.chance` (int 1-100, optional) in schema, registry field + describe (`{chance}` param, 100 when unset), editor/registry i18n uk+en, `castHitSpell` filters flags by `rng()*100 < chance` (first rng draw, before pickOne). Skill = flag with 13 spells (Darkness 7 + eldritch-arrow, ice-bolt, lightning-bolt, roots, thorny-vines, moonbeam), chance 25. Library + template JSON + uk overlay.
- chosen-elemental: new spell `summon-chosen-elemental` (L3, chooseOne over 4 neutral-*-elemental summons; fx element nature; library school PERSONAL, template groupId Nature like `avatar` - no Personal group in the pack), skill `grantedSpellKey`/`grantedSpellId`, also added to eternal-warriors `extraSummons.spellIds`. Library, template spells/skills JSON, uk overlay, verdict row for the new spell.
- double-shot: `bakedEffects` skips self-targeted maxTargets/minTargets effects that carry `attackKind` (`isKindScopedTargets`); new `kindTargetsBonus(p, kind)` in `abilities/build/bake.ts`; `attackMaxTargets` ranged branch = (attack.maxTargets ?? combatStats.maxTargets ?? 1) + bonus. Core code names no system. Melee, aoe, chain untouched.
- personal-zehir: dropped the `zehir-all-schools` note ability and the "can learn all schools" claim; description now says the DM adds other-school spells by hand (library, template, uk overlay). No unlockSchools.
- verdicts.json: personal-zehir, compensation, chosen-elemental, double-shot -> FULL; new spell row FULL.

## Tests added
max-targets.test.ts (not baked, +1 ranged without own maxTargets, keeps +1 with own maxTargets=3 -> 4, melee/aoe/chain unaffected); hit-spell.test.ts (chance gate); cast-spell-on-hit-schema.test.ts; data/library/__tests__/p12-homm-skills.test.ts.

## Concerns / budget requests
- Sheet "max targets" (build-sheet.ts:236) no longer shows the ranged-only bonus (decision 16); per-attack display not added.
- OpenAPI size likely up (castSpellOnHit.chance); i18n abilityEditor/abilityRegistry scope sizes up by 1 key each / one longer string - may touch route budgets. Not raised.
- Template JSON edited by hand (spells/skills/uk overlay); templates still to be published at epic end. slugs.json not touched (no DB id for the new spell). Nature tree auto-unlock of L3 Nature spells will also unlock summon-chosen-elemental in the template (same as avatar precedent).
- Import remap of unitId inside chooseOne options not verified by a test (generic json-refs on spellEffects).
