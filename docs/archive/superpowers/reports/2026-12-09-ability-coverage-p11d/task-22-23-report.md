# T22 + T23 report

## T22 9f7a982e2 (feat(p11d2): illusion spells and phantasmal force) DONE_WITH_CONCERNS
- Engine: `dot.tick += 'sourceTurnStart'` (kinds.ts, ActiveEffect.dotDamage.tick + `studyDc`, registry describe i18n both locales); `tickSourceDots` in turn/dot-tick.ts, wired through new turn/enter-source-turn.ts `processTurnStart` (wrapper of processStartOfTurn, used by enter-turn.ts, run-advance-turn-loop.ts, start-end.ts) because turn-start.ts is on a file-size ratchet. hp-dot stores `studyDc = spellSaveDc` for that tick. Study (systems/d20) also rolls Investigation vs `studyDc` for effects on the actor; success removes the effect; availability accepts it.
- Data: minor-illusion/silent-image/major-image/programmed-illusion get `illusion {study:'investigation'}`; silent/major-image now `blocksSight` (so the illusion has a visible effect); programmed-illusion `revealOnTrigger`. phantasmal-force: enemy 60, Int save, failed save -> dot 2d8 psychic `sourceTurnStart` for the spell duration.
- Tests: p11d2-phantasmal.test.ts (7), spell-overrides-p11d2-illusion.test.ts (6); pointed dirs lib/utils/battle/turn, lib/utils/abilities, lib/utils/spells, scripts/srd, systems/d20, lib/server/content, lib/i18n, lib/onboarding -> PASS except KNOWN RED.
- Concerns: phantasmal-force damage ignores position relative to the phantasm; Study on self rolls once per effect; no zone picker. OpenAPI not raised (still passes at 238_400).

## T23 6a2b437d1 (chore(p11d2): srd spell data, verdicts, coverage and docs for 11d-2) DONE_WITH_CONCERNS
- srd:build (placeholder DATABASE_URL, no .env.local; invoked tsx directly): only spells.json changed, nothing to restore.
- i18n uk: 18 added (9 names/labels, 9 notes), 5 normalized, 1 orphan removed (dream spellEffects[1].text); status ok 9398 / stale 0 / missing 0 / orphan 0; catalog-size constants 9385 -> 9398 (data-integrity-i18n, wfrp i18n test).
- spells-derive snapshot updated; zone-only-spells fixture drops phantasmal-force (now has an effect); file-size ratchet run-advance-turn-loop.ts 525 -> 523 (shrink).
- Verdicts: 23 rows -> FULL (fear, eyebite, irresistible-dance, phantasmal-killer, mind-spike, arcanists-magic-aura, glibness, dream, calm-emotions, forbiddance, private-sanctum, tiny-hut, wind-wall, create-or-destroy-water, web, incendiary-cloud, feather-fall, tree-stride, minor-illusion, silent-image, major-image, programmed-illusion, phantasmal-force). animate-objects kept PARTIAL `ANIMATED_OBJECT_STATS` (5.2 Animated Object stat block unverified, Huge not modelled).
- Docs: abilities.md, battle.md, map-modes.md, STATUS.md.

## Metric (`pnpm content:coverage --template srd-5.2`)
| set | total | FULL | PARTIAL | NONE | NARR |
|---|---|---|---|---|---|
| spells | 340 | 275 | 49 | 0 | 16 |
| feats | 21 | 20 | 0 | 1 | 0 |

Plan 281/43/0/16 -> 275/49/0/16 (-6). Reason: 11d-1 ended at 252 (plan 257: animate-dead, conjure-celestial, prismatic-spray, reverse-gravity + phantasmal-force stayed PARTIAL/NONE) = -5, plus animate-objects PARTIAL = -1. feats as planned.

## Budgets (KNOWN RED, not raised)
- tool-schemas AI_LIMITS.toolResultChars: 31_458 (limit 30_500; unchanged by T22).
- uk scope-size: dm/spells/[spellId] 74.13 (budget 73.9), edit 82.66 (82.3), dm/units/[unitId]/edit 89.49 (89.1), dm/units/new 88.85 (88.4). Owner earlier approved 74.0/82.4/89.3/88.6; measured values now exceed those, new request needed.
- OpenAPI ceiling 238_400 unchanged, passes (all 3).
- `pnpm cycles`: 0 SCC.
