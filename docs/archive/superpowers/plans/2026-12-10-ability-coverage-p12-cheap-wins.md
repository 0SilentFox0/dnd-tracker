# Ability coverage P12 — plan

Spec: `docs/archive/superpowers/specs/2026-12-10-ability-coverage-p12-cheap-wins.md`. Per-row details, file:line and type shapes: `docs/superpowers/research/2026-12-10-p12-recount/*.md` (implementers read the relevant file first).
Worktree `../dnd-tracker-p12`, branch `feat/ability-coverage-p12`. Sonnet implementers write tests but do not run them (only eslint on touched files); the controller runs tests once at the end; every task updates `verdicts.json` for its rows and the content source (overrides / template data / i18n uk+en where texts change). One commit per task.

## Dispatches

**D1 — T1 monster data/verdicts (XS)**: captains-charm, enthralling-panache, consume-memories, mummy dreadful-glare, ghost horrific-visage → verdict only; corrupting-touch (600 rounds), nalfeshnee (`breakOnDamage`, `endsOn:['outOfSight']`), cloaker (24 h immunity), dretch (poisoned + linked grant: action-or-bonus, no reaction), harpy luring-song (charmed saveEnds + linked grant: blocks + `forced('approach')` + damage repeat save + 24 h immunity + Humanoid/Giant filter, one save). Tests: override shape tests in `scripts/srd/overrides/__tests__`, one engine test for harpy approach.

**D2 — T2 + T3 (S)**
- T2 `saveEnds.when:'trigger'` (skip end-of-turn save, keep repeat-on-damage, `end-effects.ts:80`) + `charm.linkedToCondition` with side restore when charmed is removed mid-turn. Apply: aboleth dominate-mind, dominate person/beast/monster. Tests: damage triggers save; no end-of-turn save; side restored on early removal.
- T3 `spellFailure.verbalOnly` (100 %, 422 in cast preflight before slot spend, linked to grappled). Apply: invisible-stalker vortex (+ `tick:'sourceTurnStart'`), Silence. Tests: verbal blocked / somatic-only allowed / no slot spent.

**D3 — T4 REGURGITATE (M)**: `leaveMap.regurgitate {damage, dc, feet}` + per-turn damage-from-inside counter on host (reset at host turn start, checked at host turn end → Con save or release all held, prone, adjacent cells); `leaveMap.dot.tick`, `leaveMap.conditions` (blinded, restrained), `leaveMap.maxHeld`. Apply: behir, kraken, purple-worm, remorhaz, tarrasque swallow; gelatinous-cube, shambling-mound engulf (conditions). Snapshot writes include `snapshotHash`. Tests: threshold met + fail → released prone; under threshold → nothing; capacity; conditions on swallowed.

**D4 — T5 + T6 (M + S)**
- T5 `applyCondition.breakable {ac, hp, vulnerable?, immune?}` + core `breakFree` attack action against the pool; `endsOn:'sourceDown'`. Apply: giant-spider web, ettercap web-strand, erinyes rope (AC 20/HP 90, drop non-RAW DC 16). UI: target the restraint in the attack picker (reuse existing target UI, minimal).
- T6 `dot.endCheck {skill, dc}` + stanch action (generalise `study`), healed-trigger ends the wound. Apply: horned-devil infernal-tail. Kraken fling (data: grappled ≤Large, push ≤60 ft to chosen cell, damage, prone).

**D5 — T7 + T8 (SRD spells)**
- T7 dream → utility (`sheet(1,'day',[flag noRestBenefit])`, `askDm`); `summonInline.upcastCount` (animate-dead 2) + `summonInline.speed` (fill for the 24 inline-summon rows from their stat text); enthrall `when not actorIsEnemy`.
- T8 zone-trigger `upcastDice` scaled in `registerZone` (conjure-celestial); `tally.onFail` `{leaveMap:'banish'}` (prismatic-spray violet).

**D6 — T9 HOMM**: `castSpellOnHit.chance` + compensation list (single-target enemy spells, circle 1–3, all schools, 25 %); `summon-chosen-elemental` (PERSONAL, `chooseOne` of 4) granted by chosen-elemental + `extraSummons`; double-shot: don't bake `attackKind` maxTargets effects, add per-kind bonus in `attackMaxTargets` (test: attack with own maxTargets keeps +1; melee unaffected); personal-zehir text reword + regrade.

**D7 — T10 + T11 (Grim)**
- T10 bone-binding `chooseOne` (mire-skeleton | barrow-shambler); validator allows map effects on native rows (`spells.ts:727`); scout-sight/prowler-sight native + timed blinded `lock:true` for FB rounds.
- T11 `stats.diseases` in WFRP snapshot (+ hash) and cure cap in `body-effects.ts`, restore `casterCost` (draw-the-poison); hearth-cheer native self grant `wpb*6` rounds, `wfrpTestMod` aura + `conditionImmunity` for Hatred/Animosity.

**D8 — T12 (Grim)**: `QualityRef.minSl` (temper-bands ally ≤5 ft, choice base+quality); `teleportSelf.departCondition` applied to adjacent hostiles before `teleportTo` (dark-door → surprised; validator allows it only there); `wfrpBackfire {damage, plusSl}` as choice option (cold-verdict). Cleansing-burn zone side `all`; key renames for elemental-exhale/pack-frenzy/huntmaster-trail.

## After implementation (controller)

1. `pnpm content:coverage` for SRD, Grim, HOMM → before/after table; fix verdicts.json drift.
2. One Opus final review of the branch → one Sonnet fix wave → `/simplify` (1 agent).
3. Gates sequentially: `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`, `pnpm cycles`, `pnpm test:ratchets`, full `pnpm test:run` once, `pnpm lint:dirs --changed main`. New budgets (OpenAPI, toolResultChars, scope-size) only with owner «так».
4. Docs: `docs/architecture/{abilities,battle}.md` (new primitives), `docs/STATUS.md`, epic plan `2026-11-28-ability-coverage-epic.md`.
5. Owner «так» → merge to local main in a temp worktree; `git mv` spec/plan/SDD reports to `docs/archive/superpowers/`.
