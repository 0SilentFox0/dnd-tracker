# P12 recount: SRD 5.2 spells (C) + HOMM skills (D)

Branch `feat/ability-coverage-p12` @ `fbe896c86`. Read-only recount from code; no tests run.
Sources reused: `docs/superpowers/research/2026-12-09-p11d-srd-spells-recount/` (groups A/B/C),
`docs/archive/superpowers/reports/2026-12-09-ability-coverage-p11d/` (task-3-4, task-13-14, task-15, task-18-19,
fix-wave, fix-wave-11d2, final-review-11d1/11d2), `docs/superpowers/research/2026-11-28-content-gaps/gap-homm.md`.
Verdicts: `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json`.

## Baseline metric (`pnpm content:coverage`, 2026-12-10)

| template | set | total | FULL | PARTIAL | NONE | NARR | FULL% |
|---|---|---|---|---|---|---|---|
| srd-5.2 | spells | 340 | 274 | 50 | 0 | 16 | 84.6% |
| heroes-homm | skills | 120 | 116 | 2 | 2 | 0 | 96.7% |
| heroes-homm | spells | 54 | 54 | 0 | 0 | 0 | 100% |

The four non-FULL HOMM skills are exactly the four D rows (double-shot P, personal-zehir P, compensation N,
chosen-elemental N). If every row below lands: SRD spells 282/42/0/16 (87.0%), HOMM skills 120/0/0 (100%).

Current verdict keys (verdicts.json): dream `REST_DENIAL`, animate-dead `UPCAST_SUMMON_COUNT`, enthrall
`ENTHRALL_FIGHTING_AUTOSUCCEED`, wall-of-ice `WALL_DESTROYED_ZONE`, conjure-celestial `UPCAST_FIXED_DICE`,
prismatic-spray `PRISM_VIOLET_TRANSPORT`, reverse-gravity `FALL_DAMAGE_BY_HEIGHT`, animate-objects
`ANIMATED_OBJECT_STATS`; HOMM rows have no keys.

## Cross-cutting finding (not in the row list)

**Inline summons cannot move.** `inlineUnitRow` writes `speed: 0` and `statblock.movement.walk: 0`
(`lib/utils/battle/summon/inline-summon.ts:49,69`); d20 has no `combat.baseStats` override
(`lib/utils/battle/participant/from-unit.ts:282` falls back to `unit.speed`). It was built for immobile
"objects" (commit c7f654aba) but 24 SRD rows now use `summonInline` for creatures (skeleton/zombie,
animated objects, insects, draconic spirit …). Skeletons and animated objects are stationary turrets.
Cheap fix: optional `speed` (feet, 0–120, multipleOf 5) on `SummonInlineSchema` (`lib/utils/spells/model/schema.ts:282`),
read in `inlineUnitRow`; data for animate-dead (Skeleton 30, Zombie 20) and animate-objects (30). XS–S.
**Owner:** fold into P12 with animate-dead/animate-objects (and audit the other 22 inline-summon rows later),
or accept the turret approximation for FULL?

---

## C. SRD 5.2 spells

### C1. dream (L5 Illusion, 1 min, Special range, 8 h)

- **Rule:** messenger enters the target's dreams; a terrifying messenger forces a Wis save; on a failure the
  target gains no benefit from its rest and takes 3d6 psychic when it wakes.
- **Now: PARTIAL `REST_DENIAL`.** `scripts/srd/overrides/spells.ts:2501-2519` is a native battle spell:
  `enemy range 600`, Wis save, `dealDamage spellRoll 100` (3d6 psychic at cast time), battle `flag noRestBenefit`
  (1 day), note. The flag is read only by the rest handler from `characters.sheetEffects`
  (`lib/utils/characters/sheet-effects/rest-denial.ts:21-31`, `lib/server/characters/core/rest-handler.ts:113-127`).
  Nothing writes a battle flag to the sheet, so the denial is unreachable (final-review-11d2 I2).
  `sheetEffect` is utility-only (`lib/utils/spells/model/utility-effects.ts:25-36`), and the utility handler
  reads it only when `executionMode === 'utility'` (`lib/server/characters/core/utility-cast-handler.ts:72`).
- **Primitives:** `utility(targeting, extra)` (`scripts/srd/overrides/spells-utility.ts:118`),
  `sheet(amount, unit, modifiers)` (`:106`), `askDm()` (`:116`); sheet modifiers accept `flag`
  (`lib/utils/characters/sheet-effects/modifier-schema.ts:14-19`); `restDenial` consumes it on the next rest.
- **Proposed (option A, recommended): switch mode, data-only.** Move the row to `spells-utility.ts`:
  `utility({kind:'enemy', range:600}, [sheet(1,'day',[{kind:'flag',flag:'noRestBenefit'}]), askDm(), note(…Wis save; 3d6 psychic on waking…)])`.
  The DM confirms the save through `askDm`; the 3d6 on waking stays a note. Cast from the sheet (out of combat),
  which is where dream is canonically used (1-minute cast, sleeping target). Remove the stale uk key
  `spells/srd-2024_dream/spellEffects[2].text` and add the new note key. Update
  `scripts/srd/__tests__/spell-overrides-p11d-ab.test.ts` / `…-p11d2-sight.test.ts` (both mention dream).
  Option B (a real battle/utility split: allow `sheetEffect` on native spells and write it when cast out of combat)
  is M and has no second consumer.
- **Size:** XS (data + i18n + test). **Risk:** low; dream disappears from the battle spell list (it was a
  non-canonical instant 3d6 nuke anyway). Utility targets are campaign characters only
  (`resolveCastTargets`), so a dream on an NPC is DM-adjudicated.
- **After:** FULL (askDm precedent: hallucinatory-terrain, mirage-arcane are FULL with `askDm`).
- **Owner:** OK to drop dream from battle (utility only) and count the save + 3d6 as DM-adjudicated (askDm) for FULL?

### C2. animate-dead (L3 Necromancy)

- **Rule:** one Skeleton or Zombie; upcast: animate or reassert control over **two** additional undead per slot level above 3.
- **Now: PARTIAL `UPCAST_SUMMON_COUNT`.** `spells-utility.ts:900-945`: `chooseOne` of `undeadForm` (Skeleton/Zombie)
  with `upcastEvery: 1` (`:418`), i.e. +1 per level. `inlineSummonRequests` computes
  `extra = floor((castLevel - level) / upcastEvery)` (`lib/utils/battle/spell/cast/summon-inline.ts:65-67`); no multiplier field.
- **Primitives:** `SummonInlineSchema.upcastEvery` (`lib/utils/spells/model/schema.ts:292`), count bounds
  `SUMMON_COUNT_BOUNDS = [1,10]` (`lib/constants/spells.ts:88`; slot 9 → 1+2·6 = 13 would exceed 10 if the total
  were clamped — it is not clamped for the `extra` part today), describe line `describe-spell-only.ts:243`.
- **Proposed:** new optional `upcastCount: z.number().int().min(1).max(4)` on `SummonInlineSchema`;
  `extra = floor(steps / upcastEvery) * (upcastCount ?? 1)`; describe string + editor field (SummonInlineEditor),
  OpenAPI regen; data `upcastCount: 2` in `undeadForm`. Compendium import (`summon-transform.ts:90`) unchanged.
  Optionally cap the total at 10 (or not — 13 skeletons at slot 9 is canon).
- **Size:** XS–S (1 schema field, 1 line engine, editor/describe/i18n, OpenAPI budget). **Risk:** low.
- **After:** FULL (with the speed caveat above).
- **Owner:** clamp the total to `SUMMON_COUNT_BOUNDS[1]` (10) or allow 13 at slot 9? Add `speed` (cross-cutting finding)?

### C3. enthrall (L2 Enchantment, 60 ft, conc. 1 min)

- **Rule:** creatures of your choice make a Wis save; **any creature you or your companions are fighting
  automatically succeeds**; on a failure −10 to Perception and Passive Perception.
- **Now: PARTIAL `ENTHRALL_FIGHTING_AUTOSUCCEED`.** `spells-utility.ts:1394-1402`:
  `hostileSave(area('enemy',20,60),'wisdom',[modifyStat checkBonus perception −10])`. In a battle every hostile
  is being fought, so canon gives them no effect; the model debuffs them (final-review-11d1 I4).
  `SaveModeIfSchema` modes are only `advantage | disadvantage | autoFail`
  (`lib/utils/spells/model/schema-targeting.ts:106-114`); read at `lib/utils/battle/spell/cast/outcome-save.ts:112-133`
  and `lib/utils/battle/attack/process/hit-rider.ts:145-168`. Only two sides exist, so "not fought" = own side.
- **Primitives:** `actorIsEnemy` condition (`lib/utils/abilities/registry/conditions.ts:479`), with a null event
  the target stands as the actor (`lib/utils/abilities/engine/core/when.ts:11-19`); `not` condition;
  precedent `FIGHTING_ADVANTAGE_SAVE` (`scripts/srd/overrides/spells.ts:87-92`).
- **Options:**
  - **(a) autoSuccess mode, S.** Add `'autoSuccess'` to `SaveModeIfSchema`; in `rollTargetSave` short-circuit to a
    synthetic success (`total = dc`, `success: true`, log line) before `saves.roll`; same in `hit-rider.ts`.
    Core-only (no system code), + editor label, i18n, OpenAPI. Data: `saveModeIf:[{if:{type:'actorIsEnemy'},mode:'autoSuccess'}]`.
    Then FULL — and the spell does exactly nothing to enemies, which is canon. Reusable by other "fighting →
    auto-succeed" texts (none else in SRD today; charm-person/modify-memory use advantage).
  - **(b) data-only XS:** wrap the effect in `when {not actorIsEnemy}`; enemies still roll a pointless save
    (log noise). Same play result as (a).
  - **(c) regrade NARRATIVE, XS:** `utility()` + note (social out-of-combat spell; NPCs have no sheet). FULL count
    unchanged, denominator −1 (FULL% 84.6 → 84.8).
- **Size:** (a) S, (b)/(c) XS. **Risk:** low.
- **After:** (a)/(b) FULL; (c) NARRATIVE.
- **Owner:** pick (a) primitive, (b) data-only `when`, or (c) NARRATIVE. Recommendation: (c) or (b) — (a) adds a
  save mode for one row whose battle effect is "nothing".

### C4. wall-of-ice (L6 Evocation, conc. 10 min)

- **Rule:** wall/dome; 10d6 cold on appearance (Dex half); 10-ft sections AC 12, 30 HP, vulnerable fire, immune
  cold/poison/psychic. A destroyed section leaves **frigid air**: a creature moving through it for the first time
  on a turn makes a Con save, 5d6 cold (half on success). Upcast: wall +2d6, frigid air +1d6 per level above 6.
- **Now: PARTIAL `WALL_DESTROYED_ZONE`.** `scripts/srd/overrides/spells.ts:2076-2101` (line + `createTerrain wall`
  with `segment {feet 10, ac 12, hp 30, vulnerable fire, immune …}`). A destroyed segment deletes its terrain
  (`withoutSegment`, `lib/utils/battle/grid/wall-segments.ts:54-60,152`). Only `attackSegment` damages segments
  (`lib/server/battles/mutations/attack/attack-mutation.ts:231`). Dome/sphere shape choice (CAST-VARIANT) is the
  other half of the 11d key — out of scope here.
- **Primitives:** segment slicing + concentration zone registration in `spellTerrainEffects`
  (`lib/utils/battle/spell/zone-hazard.ts:397-450`; the zone is registered with `triggers: {}`, `side: 'enemies'`,
  no `dice`); zone triggers fire on cells carrying `zoneId` (`zone-triggers.ts:42,146`); zone rolls `src.dice`
  per trigger and halves it on a successful save (`zone-fire.ts:327-336`). Spell dice already include upcast
  (`lib/utils/spells/model/dice.ts:72-77`), so `dealDamage {spellRoll: 50}` on the wall's 10d6+2d6/level gives
  exactly 5d6+1d6/level on average.
- **Proposed (SEGMENT-REMNANT):** `createTerrain.segment.remnant?: ZoneTrigger`
  (`lib/utils/spells/model/schema.ts:198`); in `zone-hazard.ts` register the zone whenever `remnant` is set (not only
  under concentration), with `side:'all'`, `dice`, `triggers.onEnter = remnant`, and mark `WallSegment.remnant: true`
  (`types/battle-grid.ts:254`); `withoutSegment` keeps the cells as `{kind:'hazard', label, zoneId, untilRound}`
  instead of deleting them when `remnant` is set. Pass `dice` from `cast-execute.ts:375` into
  `spellTerrainEffects`. Zone expiry/concentration already removes it with the wall. Data:
  `remnant: { save:{ability:'constitution'}, saveHalf:true, effects:[{kind:'dealDamage',amount:{spellRoll:50},damageType:'cold'}] }`.
  "First time on a turn" ≈ `onEnter` (check whether zone onEnter already dedupes per turn).
- **Size: S+ (bigger than it looks)** — schema, `zone-hazard`, `wall-segments`, `cast-execute` plumbing, WallSegment
  type, client map render of the leftover hazard cells, editor field, i18n, OpenAPI. **Risk:** medium (map
  delta/terrain merge paths, `merge-header.ts`, `apply-delta.ts`).
- **After:** still PARTIAL unless the dome/sphere variant is accepted as out of scope.
- **Owner:** count the panel-only shape as FULL once frigid air works (drop the CAST-VARIANT half), or keep
  PARTIAL and defer the row to the CAST-VARIANT tail? If the shape half stays required, **defer** this row.

### C5. conjure-celestial (L7 Conjuration, conc. 10 min)

- **Rule:** 10-ft cylinder; per creature Healing 4d12 + spell mod, or Searing Dex save 6d12 radiant (half);
  moves 30 ft; triggers on enter/end of turn; upcast +1d12 to both per level above 7.
- **Now: PARTIAL `UPCAST_FIXED_DICE`.** `scripts/srd/overrides/spells-riders.ts:718-740` + `celestialZone`
  (`:174-186`): Dex save; foes `searing('fail','6d12')` / `searing('success','3d12')` (`:158-171`), allies
  `heal '4d12'` (no mod, no upcast). Spell row dice 4d12, `upcastDice: 1` (`data/templates/srd-5.2/spells.json`),
  so the zone's `dice` is already (4+s)d12. Allies also roll the incidental Dex save and the zone halves
  `roll` on a success (`zone-fire.ts:335`), so a heal via `spellRoll` would be halved for allies who pass.
- **Primitives:** zone `dice` with upcast (`dice.ts:72-77`), `{spellRoll: P}` amounts, `when saveResult`,
  `heal` amount `{formula}` rolls dice (`lib/utils/abilities/engine/core/amount.ts:61-73`); d20 formula vars have
  `prof` and `*_mod` but no spellcasting mod (`systems/d20/rules/ability-variables.ts:10-27`); summon scaling has
  `spellAttack` (`lib/utils/battle/summon/scaling.ts:31-38`) — not visible to `formulaContext`.
- **Proposed (data + one variable):**
  - searing fail: `dealDamage {spellRoll:100}` + `dealDamage '2d12'` → (6+s)d12; success: `{spellRoll:100}` (already
    halved) + `'1d12'` → half on average. Two damage instances (two concentration checks on the victim) — note it.
  - heal: `when not-enemy & fail → heal {spellRoll:100}`, `when not-enemy & success → heal {spellRoll:200}`
    (undoes the halving, ±1), plus `heal {formula:'spell_mod'}`.
  - new d20 formula variable `spell_mod` (`systems/d20/rules/ability-variables.ts`): caster's spellcasting-ability
    modifier (reuse `castingAbilityOf`, `lib/utils/battle/spell/save-dc.ts:11`). Also useful for animate-objects (C8).
  - Alternative primitive (cleaner, S): `upcastDice` on dice-string `dealDamage`/`heal` inside zone triggers, scaled
    once in `registerZone` using `castLevel` (already passed to `spellZoneHazard`, `zone-hazard.ts:168`) — mirrors
    `burst.upcastDice` (`lib/utils/battle/spell/cast/burst.ts:69`) and `hitRider.upcastDice` (`hit-rider.ts:36-40`).
- **Size:** XS data + XS `spell_mod` (variable + i18n of the formula-var list); S for the alternative. **Risk:** low.
- **After:** FULL.
- **Owner:** accept the split-damage trick (two hits, avg-exact) or build zone-trigger `upcastDice` (S)?

### C6 (optional). prismatic-spray (L7 Evocation)

- **Rule:** 60-ft cone, Dex save, d8 per target: 1–5 12d6 damage types; 6 Indigo restrained → 3 Con saves → petrified;
  7 Violet blinded, Wis save at the start of your next turn; success ends, **failure → transported to another plane**
  (no longer blinded); 8 two rays.
- **Now: PARTIAL `PRISM_VIOLET_TRANSPORT`.** `scripts/srd/overrides/spells.ts:632-673`: `randomOf perTarget`,
  violet = `blinded` 2 rounds `saveEnds wis`; ray 8 = uniform pick over 1–7 (owner-approved in 11d).
- **Primitives:** `SaveTallySchema.onFail` takes only conditions (`lib/utils/abilities/schema/effects-condition.ts:21-41`),
  applied in `systems/d20/rules/saves/save-ends.ts:154-170`; `leaveMap {mode:'banish'}` (`lib/utils/abilities/schema/effects.ts:538`).
- **Proposed:** `tally.onFail[]` item union += `{ leaveMap: 'banish', rounds? }` applied through the registry
  `leaveMap` effect in `save-ends.ts`; data violet: `saveEnds {ability:'wisdom', tally:{successes:1, failures:1, onFail:[{leaveMap:'banish'}]}}`.
  Timing is the target's save-ends timing, not "start of caster's next turn" (approximation).
- **Size:** S (schema + d20 save-ends + describe/i18n + OpenAPI). **Risk:** low–medium (banish of a PC removes the token
  until the DM returns it).
- **After:** FULL (with the accepted ray-8 approximation).
- **Owner:** is permanent `leaveMap banish` (DM returns manually) acceptable for "transported to another plane"?

### C7 (optional). reverse-gravity (L7 Transmutation, conc. 1 min)

- **Rule:** 50-ft radius, 100-ft cylinder; creatures fall upward; hitting a ceiling = normal fall damage (1d6/10 ft);
  no ceiling → they hover at the top; when the spell ends they fall down.
- **Now: PARTIAL `FALL_DAMAGE_BY_HEIGHT`.** `spells-utility.ts:1505-1552`: `inputDice` "Ceiling height (tens of feet)" max 10,
  `dealDamage spellRoll 100 fall:true` (Nd6 up), `immobilized`, grant `effectExpired` → fixed `'10d6' fall:true`.
  The fall back is always 10d6, regardless of the ceiling (11d task-3-4 note).
- **Primitives:** `inputDiceOf` (`lib/utils/battle/spell/cast/state.ts:290`); grants are frozen at cast through
  `freezeCastValues` (`lib/utils/battle/spell/cast/grant-ability.ts:83-95`) but `{spellRoll}` inside a granted ability
  resolves against the expiry event (no roll → 0, `amount.ts:76-82`); grant expiry fires on any removal incl.
  concentration (`lib/utils/battle/pipeline/grant-expiry.ts:14-44`).
- **Proposed:** freeze `{spellRoll: P}` amounts inside granted abilities into the cast's dice string
  (`${diceCount}d${sides}`, scaled by P) in `applyGrantAbilities`; data fall-back `amount:{spellRoll:100}`.
- **Size:** S. **Risk:** low (no other grant uses `spellRoll` today — verify with grep before changing semantics).
- **After:** FULL only if the owner accepts the input semantics (below).
- **Owner:** "no ceiling" case = 0 up + 10d6 down, which a single input cannot express. Accept "input = ceiling
  height; 10 = no ceiling, both falls 10d6" (wrong upward damage in the open), or add a second input? Otherwise defer.

### C8 (optional). animate-objects (L5 Transmutation, conc. 1 min)

- **Rule (5.2):** max objects = spellcasting mod; Medium-or-smaller counts 1, Large 2, **Huge 3**. Animated Object stat
  block: AC 15; HP 10 (≤Medium) / 20 (Large) / 40 (Huge); speed 30; immune poison/psychic + conditions; Slam bonus =
  your spell attack modifier; damage 1d4+3 (≤Medium) / 2d6+3+mod (Large) / 2d12+3+mod (Huge); upcast +1d4/+1d6/+1d12 per
  level above 5 (the upcast line is in the repo text; the stat block is **not** in the repo — quoted from the SRD 5.2.1
  PDF from memory; verify before data).
- **Now: PARTIAL `ANIMATED_OBJECT_STATS`.** `spells-utility.ts:966-1010` uses the 2014 table (`objectForm`, `:384-408`:
  Tiny AC18/HP20/+8 1d4+4 … Large AC10/HP50), plus non-canon `multiattack: 2` and `scaling.attacks floor(slotLevel/2)`;
  Large fixed count 2; Huge "not modelled".
- **Primitives:** `count: {ability:'spellcasting'}` clamp 1..10 (`summon-inline.ts:32-42`); `scaling.{attackBonus,damage}`
  formulas with `spellAttack`, `slotLevel`, `prof` (`scaling.ts:31-38`, damage = flat bonus `:99-101`);
  `SUMMON_INLINE_SIZES` = tiny…large (`schema.ts:228`), `GRID_SIZE` (`inline-summon.ts:18-23`).
- **Proposed:** one ≤Medium form (AC 15, HP 10, `scaling.attackBonus:'spellAttack'`, `1d4+3`, `damage:'floor(2.5*(slotLevel-5))'`),
  Large (HP 20, `2d6+3`, `damage:'spellAttack - prof + floor(3.5*(slotLevel-5))'` or `spell_mod` from C5), Huge
  (HP 40, `2d12+3`, `+6.5/level`); drop `multiattack`/`scaling.attacks`. Count divisor: `count: {ability, per?: 2|3}`
  (S) — or keep Large fixed at 2 / Huge at 1. Huge needs `'huge'` in `SUMMON_INLINE_SIZES` + `GRID_SIZE huge: 3` +
  editor option. Plus `speed` (cross-cutting).
- **Size:** S–M (data rewrite + `per` divisor + huge size + speed). **Risk:** low–medium (stat-block values unverified).
- **After:** FULL.
- **Owner:** provide/confirm the 5.2 Animated Object stat block; accept fixed Large/Huge counts or add the divisor?

---

## D. HOMM (heroes-homm skills)

Source of truth: `data/library/*.ts` → template JSON (`data/templates/heroes-homm/skills.json`); templates are
published once at epic end.

### D1. compensation (Darkness spare)

- **Data:** "During an attack, a random level 1–3 spell sometimes triggers" — currently a `note` only
  (`data/library/branches.ts:1231-1246`). **Now: NONE.**
- **Primitives:** flag `castSpellOnHit {spellIds, attackKind?}` (`lib/utils/abilities/schema/effects.ts:232-237`);
  consumer `castHitSpell` picks one id at random on **every hit** (`lib/utils/battle/attack/process/hit-spell.ts:35-44`,
  called from `hit.ts:241`); spells loaded by `loadHitSpells` (`attack-mutation.ts:134-158`), template slugs remapped on
  import. Precedent: Mistress `hitSpell('Тіньове прокляття', MISTRESS_SPELLS)` (`data/library/unit-abilities.ts:532`,
  `data/library/units/dark-elves.ts:19-27`): weakness, slow, frailty, plague, confusion, suffering, sorrow (all
  Darkness L1–3, single-target `enemy`). No chance field exists.
- **Proposed:** data `flag castSpellOnHit spellIds:[…]`. "Sometimes" needs `chance?: number (1–100)` on the flag
  (schema + one `rng` check in `castHitSpell` + editor field + describe/i18n + OpenAPI) — XS code. Use only
  single-target `enemy` spells: template-shaped ones (fireball, circle-of-winter, stone-spikes, wasp-swarm,
  fire-wall, entangle) cast via `castSpell` with `targetIds:[target]` and no cells — avoid them.
  Candidate lists: (i) Darkness only = `MISTRESS_SPELLS` (export and reuse); (ii) all-school attacking L1–3:
  + eldritch-arrow, ice-bolt, lightning-bolt, moonbeam, roots, thorny-vines (13 spells).
- **Size:** XS (data) + XS (chance). **Risk:** low. **After:** FULL.
- **Owner:** spell list (Darkness-only vs all schools) and the proc chance (e.g. 25%), or every hit like the Mistress?

### D2. chosen-elemental (Nature spare)

- **Data:** "Grants the spell to summon the chosen elemental (not in the library; DM adds it)" — `note` only
  (`branches.ts:1694-1710`). **Now: NONE.** The library now has the four spells
  (`data/library/spells.ts:972-1031`: summon-fire/water/air/earth-elemental, Nature L3, FULL).
- **Primitives:** skill `grantedSpellKey` → `grantedSpellId`, one spell, added by `learnedSpellIdsFromNodes`
  (`systems/skilltrees/rules/spells/spell-learning-from-tree.ts:41-45`); no skill-level choice mechanism;
  spell `chooseOne` accepts plain `summon` options (`lib/utils/spells/model/schema.ts:365-385`,
  `expandChosen` `cast/state.ts:329`); `extraSummons` of eternal-warriors lists the four ids (`branches.ts:1736-1745`).
  Note: Nature at advanced already unlocks all L3 Nature spells (levels 1–4, `spell-learning-internals.ts:14-26`),
  so the skill matters only below Nature advanced.
- **Options:** (a) data-only XS–S: new library spell `summon-chosen-elemental` (L3, school `PERSONAL`/none so the
  Nature tree does not auto-unlock it, `chooseOne` over the four `summon` units), `grantedSpellKey` on the skill,
  add its id to eternal-warriors `extraSummons.spellIds`; icon reuse `call-of-the-beast`; uk/en strings. The
  element is picked per cast (looser than a one-time pact). (b) `grantedSpellKey: 'summon-fire-elemental'`
  (fixed; the DM switches `grantedSpellId` per campaign in the skill editor). (c) one-time choice on learning — no
  mechanism, M+, not cheap.
- **Size:** (a) S (new spell row + template + i18n + test that chooseOne+summon resolves the unit after bundle
  import), (b) XS. **Risk:** low; verify `import-bundle` remaps `unitId` inside `chooseOne` options.
- **After:** FULL.
- **Owner:** per-cast choice (a) or fixed element + DM edit (b)?

### D3. double-shot (Ranged branch)

- **Data:** `modifyStat maxTargets flat 1 attackKind 'ranged'` (`branches.ts:494-512`). **Now: PARTIAL.**
- **Bug confirmed by reading:**
  1. `maxTargets` is a baked stat (`lib/utils/abilities/schema/kinds.ts:131-140`); `bakeOne` adds `flat` to
     `combatStats.maxTargets` and ignores `attackKind` (`lib/utils/abilities/build/bake.ts:52-57`).
  2. `attackMaxTargets` ranged branch: `attack.maxTargets ?? attacker.combatStats.maxTargets ?? 1`
     (`lib/utils/battle/attack/max-targets.ts:29-32`). When the attack has its own `maxTargets` — weapon modifier
     `MAX_TARGETS` (`lib/utils/battle/participant/extract-attacks.ts:313-320`) or unit attack (`from-unit.ts:201`) —
     the +1 is lost.
  3. Side effects: AoE attacks without their own `maxTargets` also get +1 (`max-targets.ts:22`); melee is not
     affected (`:24-25`, the gap doc's "melee too" worry is false). In shipped HOMM content no hero weapon sets
     `MAX_TARGETS` (heroes-homm `artifacts.json` has only Unicorn Horn Bow's ability `modifyStat maxTargets +1`,
     `data/library/artifacts.ts:81`), so the skill works for template heroes; the bug bites custom weapons.
- **Fix (S):** stop baking `maxTargets/minTargets` effects that carry `attackKind` (skip in `bakedEffects`,
  `bake.ts:141-156`), and in `attackMaxTargets` add a per-kind bonus:
  `base = attack.maxTargets ?? combatStats.maxTargets ?? 1; extra = Σ flat of self passive modifyStat maxTargets with attackKind === kind`.
  `collectModifiers` cannot be reused as is: its `stat` query also matches effects **without** `attackKind`
  (`collect-modifiers.ts:117-127`), which are already baked → double count; add an `attackKindOnly` query flag or a
  tiny filter over `resolvedAbilities`. Both callers (`attack-phase/targets.ts:139`, `useAttackActions.ts:58`) pass the
  attacker. Sheet "max targets" (`build-sheet.ts:236`) would no longer show the ranged-only bonus — show it via
  `sheet-bonuses.ts` or accept. Optional: a validator rejecting `attackKind` on other baked stats.
- **Size:** S. **Risk:** low–medium (targets UI + server must agree; add tests for own-maxTargets ranged attack,
  AoE unaffected, melee unaffected).
- **After:** FULL.
- **Owner:** none beyond review; confirm the sheet display choice.

### D4. personal-zehir (Personal)

- **Data:** four first-cast-per-school +15% `damageBonus` (FULL), `spellSlots` +2 L3 / +1 L4 from level 4 (FULL,
  `data/library/__tests__/personal-zehir.test.ts`), and "can learn spells of all schools (DM unlocks them in the tree)"
  as a `note` (`data/library/personal.ts:261-297`). **Now: PARTIAL** (only the unlock clause).
- **Primitives:** school access comes only from tree nodes: branch levels and a learned skill's single
  `spellGroupId` raised to `basic` (`spell-learning-from-tree.ts:36-45`, levels 1–2/1–4/1–5 at
  basic/advanced/expert); the DM can always add spells by hand — `baseKnownSpells` is merged with the tree result
  (`systems/skilltrees/server/participant/learned-spells.ts:122-142`).
- **Option 1 — `unlockSchool` (S–M):** ability flag `unlockSchools {groups:'all', level: BranchLevel}`; the
  skilltrees server reads learned skills' abilities and raises every school group to `level` inside
  `learnedSpellIdsFromNodes` (new ctx field). Touches the skilltrees system (schema row, registry describe, editor,
  i18n, OpenAPI, `learned-spells.ts` query selects `abilities`). Mastery dice for unlocked schools stay "none"
  unless `schoolMasteryFromLearned` is also taught. Needs an owner decision on the level: `basic` (L1–2) does not
  fit the L3/L4 slots the same skill grants; `advanced` (L1–4) makes Zehir learn every L1–4 spell of four schools.
- **Option 2 — honest regrade (XS):** reword the description/note to the real workflow ("the DM adds spells of
  other schools to Zehir's known spells") and grade FULL as a DM-workflow clause (like `askDm`), or simply drop the
  clause (the hero keeps the per-school bonus and slots). Data + uk/en strings only.
- **After:** FULL either way.
- **Owner:** Option 1 (engine unlock, which level?) or Option 2 (reword/drop the clause)? Recommendation: Option 2
  for P12; Option 1 only if another personal skill needs multi-school access.

---

## Summary table

| row | now | change | size | after | new primitive |
|---|---|---|---|---|---|
| dream | P | utility mode + sheet flag + askDm | XS | F | — |
| animate-dead | P | `summonInline.upcastCount` | XS–S | F | `upcastCount` |
| enthrall | P | (a) autoSuccess / (b) `when` / (c) NARR | S / XS / XS | F / F / NARR | (a) `saveModeIf.mode 'autoSuccess'` |
| wall-of-ice | P | `segment.remnant` zone | S+ | F only if dome variant waived | `createTerrain.segment.remnant` |
| conjure-celestial | P | split damage + `spell_mod` var | XS (+S alt) | F | `spell_mod` (alt: zone-trigger `upcastDice`) |
| prismatic-spray (opt) | P | `tally.onFail leaveMap` | S | F | tally `onFail[].leaveMap` |
| reverse-gravity (opt) | P | freeze `spellRoll` in grants | S | F if input semantics OK | freeze `{spellRoll}` in grants |
| animate-objects (opt) | P | 5.2 stats, huge, count divisor | S–M | F | `count.per`, size `huge`, `speed` |
| compensation | N | `castSpellOnHit` + `chance` | XS | F | `castSpellOnHit.chance` |
| chosen-elemental | N | chooseOne spell or fixed grant | S / XS | F | — |
| double-shot | P | ranged-kind bonus in `attackMaxTargets` | S | F | per-kind maxTargets bonus |
| personal-zehir | P | reword (or `unlockSchools`) | XS (S–M) | F | (opt.) `unlockSchools` |

Defer candidates: wall-of-ice (unless the dome variant is waived), reverse-gravity (no-ceiling semantics),
animate-objects (stat block unverified). Cross-cutting: inline-summon `speed`.
