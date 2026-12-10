# P12 recount: SRD 5.2 monster actions (rows A + B)

Read-only check against the code in `feat/ability-coverage-p12`. Verdicts are manual: `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json` → `srd-5.2.monsterActions`. Data comes from `scripts/srd/overrides/monster-actions.ts` (MO) and the generated `data/templates/srd-5.2/spells.json` (group `Monster Actions`). The SRD text below is taken from the `description` of the template row.

**Baseline** (`pnpm content:coverage --template srd-5.2`, 2026-12-10):
`monsterActions | 159 | FULL 132 | PARTIAL 27 | NONE 0 | NARRATIVE 0 | 83.0%`.
Top keys: REGURGITATE_ON_DAMAGE 5, CHARM_NO_MECHANICS 3, FEAR_INCOMPLETE 3, BREAKABLE_RESTRAINT 2, CONDITION_END_BY_OBJECT_OR_ACTION 2, plus 1 each for the rest.

**Forecast.** Verdict/data-only XS rows give 9 → **141/18 (88.7%)**. Adding harpy, vortex, kraken fling and infernal tail (S) gives **145/14**. Aboleth gives **146/13**. REGURGITATE (M) gives **151/8**. BREAKABLE_RESTRAINT plus the rope gives **154/5**. Five PARTIAL rows stay outside P12: djinni create-whirlwind, wight life-drain, ghost possession, solar radiant-teleport, centaur trampling-charge.

Key primitives that already exist (reuse):
- immunity after a save: `resolution.immunityAfterSave` → `markSaveImmunity` `lib/utils/battle/spell/cast/outcome-save.ts:258` (spellId + caster, i.e. "this monster's X").
- frightened is complete: `seesFrightSource` `lib/utils/battle/conditions/frightened.ts`; attack disadvantage `lib/utils/battle/attack/bonus-math.ts:212`; no approach `lib/utils/battle/grid/path.ts:365` (`directionalMoveBlock`).
- charmed has engine mechanics: no attacking the charmer `lib/utils/battle/attack/assert-allowed.ts:31`; no hostile spell at the charmer `lib/utils/battle/spell/targeting/resolve.ts:282`; no OA at the charmer `systems/opportunity/rules/opportunity.ts:55`. The social advantage is deliberately not modelled (abilities.md, "charmed").
- `applyCondition` fields: `saveEnds {ability, tally, when:'noSightOfSource', by:'action'}`, `breakOnDamage`, `escapeDc`, `endsOn: ['allyHelp'|'ownAction'|'outOfSight']` (max 1), `endsMinFeet`, `cureSave`. Schema: `lib/utils/abilities/schema/effects-condition.ts`. `outOfSight` is removed at the end of the bearer's turn: `lib/utils/battle/turn/out-of-sight.ts:14` ← `end-turn-cleanup.ts:60`.
- `saveEnds` skip at turn end: `waitsOutsideTurnEnd` `systems/d20/rules/saves/save-ends.ts:270`. `rollEffectEnds` (`:234`) ignores `by`/`when`.
- `repeatSaveOnDamage` `scripts/srd/overrides/grants.ts:5` → `applyRepeatSave` `lib/utils/abilities/registry/effects/end-effects.ts:57`. **It rolls only effects that have `saveEnds`** (`:80`; test `lib/utils/abilities/__tests__/repeat-save.test.ts:58`).
- `linkedToCondition` on `dot`, `flag`/`modifyStat` (`flag-base.ts`) and `grantAbility` (`schema-grants.ts:100`); anchor lookup `linkAnchor` `lib/utils/abilities/registry/effects/linked-condition.ts:21`; cascade in `removeEffects` (`conditions/query.ts:125`). **Not on `applyCondition`, `charm` or `leaveMap`.**
- `grantAbility.markers` (SKIP_ACTION, NO_BONUS_ACTION, NO_REACTION, ACTION_OR_BONUS, ONE_ATTACK).
- `forcedAction` `lib/utils/abilities/registry/effects/forced.ts:42`: `approach`/`flee` use `sourceId = grantedBy.casterId`, spend the action and bonus action, and block movement the other way. It only fires from `turnStart` of the bearer's grant. Precedent: fear `scripts/srd/overrides/spells-riders.ts:350`, suggestion `spells.ts:69`.
- `leaveMap engulfed` `lib/utils/abilities/registry/effects/leave-map.ts:40`; returns via `settleReturns` and `dropOrphanedEngulf` `lib/utils/battle/participant/settle-returns.ts:23,43`; schema `lib/utils/abilities/schema/effects.ts:538` (`dot` has no `tick`).
- `dot.tick: 'sourceTurnStart'` → `tickSourceDots` `lib/utils/battle/turn/dot-tick.ts:103`.
- `spellFailure {percent, somaticOnly}` `lib/utils/abilities/schema/flags-spell.ts:14` → `spellGesturesFail` `lib/utils/battle/spell/cast/spell-failure.ts:7` (rolled after the cost is paid). The `components {v,s,m}` of the castable come from `componentFlags` (`to-castable.ts:13`). The `disable_spell_casting` marker → 422 in `lib/server/battles/mutations/spell/cast-preflight.ts:173`.
- push `mode: 'toCell'` + `teleport` (`effects.ts:500`), aim via `SET_CELL`/`targetCell`.
- core d20 actions `freeAlly` / `saveAgain` / `study` `systems/d20/rules/actions/run/handlers.ts:163,192,291`; `study` removes a `dotDamage.studyDc` through an Investigation check (precedent for "an action plus a check ends a DoT").

---

## A. Regrade / data

### A1. pirate-captain captains-charm (`srd-2024_pirate-captain_captains-charm`)
- **SRD:** Wis DC 14, one creature within 30 ft; Charmed until the start of the pirate's next turn.
- **Now:** PARTIAL `CHARM_NO_MECHANICS`; data `charmed` rounds 1 (converter, no override).
- **Primitives:** charmed mechanics (see above). The key is stale: in p7a/p11d charmed got its checks, and charm-person/charm-monster/animal-friendship are already FULL.
- **Change:** verdict only → FULL. Duration "until the start of the next turn" as rounds 1 follows the accepted precedent (mummy-lord dreadful-glare FULL).
- **Size:** XS · **Risk:** none · **After:** FULL.

### A2. pirate enthralling-panache
Same as A1 (DC 12, action). Verdict only → **FULL**, XS.

### A3. lamia corrupting-touch
- **SRD:** Wis DC 13, 5 ft; 3d8 psychic, and the target is cursed for **1 hour**: Charmed + Poisoned.
- **Now:** PARTIAL `CHARM_NO_MECHANICS`; data has `charmed` and `poisoned` with **rounds 99** (converter default, about 10 minutes instead of an hour).
- **Change:** MO override: `strike('psychic')`, `cond('charmed', HOUR)`, `cond('poisoned', HOUR)` (600; pseudodragon already uses 600). Optionally both linked into one "curse" (two separate conditions without saveEnds are fine, they have no separate exit).
- **Size:** XS · **After:** FULL. Ending the curse with Remove Curse: `cleanse` ends conditions anyway, so no extra work.

### A4. aboleth dominate-mind — **bigger than it looks**
- **SRD:** Wis DC 16, 30 ft; Charmed until the aboleth dies or is on another plane. While charmed, the target **acts as the aboleth's ally and is under its control** within 60 ft; telepathy. It repeats the save **only** when it takes damage (and every 24 h at 1+ mile, which is narrative).
- **Now:** PARTIAL (note: an extra end-of-turn save). MO:354 = `charmed` + `saveEnds: wisdom` + `repeatSaveOnDamage(99)`.
- **Facts:**
  1. Simply removing `saveEnds` (as the task suggested) **breaks** the on-damage repeat: `applyRepeatSave` skips effects without `saveEnds` (`end-effects.ts:80`). A "roll only by trigger" mode is needed.
  2. There is no control: plain `charmed` only forbids attacking the aboleth. RAW says "acts as an ally, under its control", so the side swap `charm` is needed (as in dominate-person, `spells.ts:2202`).
  3. If `charm` is added: `charm` is a separate ActiveEffect with `charmOrigin` and no `linkedTo`. When `charmed` comes off through a repeat save mid-turn, the side swap is **not restored**: `restoreCharm` only works on duration expiry (`end-turn-cleanup.ts:84-107`) and on `cleanse` (`state/index.ts:367`).
- **Change:** (a) `saveEnds.when: 'trigger'` (new literal; `waitsOutsideTurnEnd` returns true; `rollEffectEnds` already rolls it), XS–S; (b) `charm.linkedToCondition` + restore the side when removed through `removeEffects` (a shared hook "charmOrigin removed → restoreCharm"), S; (c) MO: `{...cond('charmed', 99), saveEnds: {ability:'wisdom', when:'trigger'}}`, `{kind:'charm', duration:99, affectsHeroes:true, linkedToCondition:'charmed'}`, `repeatSaveOnDamage(99)`.
- **Size:** S–M · **Risk:** medium (charm/side swap, Pusher deltas of side) · **After:** FULL (the 60-ft range and the "24 h at a mile" rule are narrative).
- **Owner question:** should Dominate Mind swap sides (full control, as Dominate Person does) or stay "charmed only"? Without (b) the honest result stays PARTIAL with a new key `CHARM_CONTROL`.
- **Side bug (spells, not this row):** dominate-person/-beast/-monster (FULL) have `charmed` **without** `saveEnds` + `repeatSaveOnDamage()`, so the repeat-on-damage is inert. With (a)+(b) they get fixed by the same pass. They should be regraded honestly or fixed in P12.

### A5. harpy luring-song
- **SRD:** concentration; Wis DC 11, Humanoid/Giant within a 300-ft emanation; Charmed until the song ends, repeat at the end of each of its turns. While charmed it is **Incapacitated**, moves toward the harpy by the shortest route (does not avoid OA), and repeats the save before damaging terrain and **when it takes damage from anyone other than the harpy**. Success: immune to this harpy's song for 24 h.
- **Now:** PARTIAL `FORCED_BEHAVIOR`. MO:360 = `charmed`+saveEnds and `incapacitated`+saveEnds as **two separate saves** (they desync: `rollSaveEnds` rolls each effect separately, `save-ends.ts:310`). No creature-type filter, no approach, no immunity, no repeat on damage.
- **Primitives:** fear precedent (`spells-riders.ts:350`): grant `linkedToCondition` + `turnStart` → `forced('approach')` (the source is the harpy through `grantedBy.casterId`); `repeatSaveOnDamage`; `immunityAfterSave`; filter `creatureTypes: ['humanoid','giant']`.
- **Change (data only):**
  - `filter: { creatureTypes: ['humanoid', 'giant'] }`, `resolution: fearImmunity`;
  - `cond('charmed', 99, { saveEnds: 'wisdom' })`;
  - grant `{ linkedToCondition: 'charmed', markers: [SKIP_ACTION, NO_BONUS_ACTION, NO_REACTION], ability: turnStart → forcedAction approach }` in place of a separate `incapacitated`;
  - `repeatSaveOnDamage(99)`.
- **Caveat:** markers ≠ the real `incapacitated` condition. Concentration break (`d20/rules/concentration/sustain.ts:248`), legendary actions, evasion and initiative swap read `hasCondition('incapacitated')`. Fully honest needs a small primitive, `applyCondition.linkedToCondition` (anchor through `linkAnchor`, as for a dot), S. Then keep `incapacitated` linked to `charmed`.
- **Known simplifications:** damage from the harpy itself also triggers the repeat save (there is no "actor ≠ grantSource" condition; it would be XS: `{type:'actorIsGrantSource'}` under `not`). No save before damaging terrain. "Ignores other harpies" is not modelled. Approach does not force movement; it forbids moving away, like command/suggestion `approach` (FULL).
- **Size:** XS (markers) / S (+ linked incapacitated, + actorIsGrantSource) · **After:** FULL with the simplifications listed.
- **Owner question:** are markers enough instead of a real `incapacitated` (the charmed target usually is not concentrating), or should we pay S for `applyCondition.linkedToCondition`?

### A6. mummy dreadful-glare
- **SRD:** Wis DC 11, 60 ft; Frightened until the end of the mummy's next turn. Success: immune for 24 h.
- **Now:** PARTIAL `FEAR_INCOMPLETE`. MO:292 already has `cond('frightened', 1)` + `immunityAfterSave 24h`.
- **Key is stale:** FEAR_INCOMPLETE meant "frightened gives only checkDisadvantage", but since p7a there are attack disadvantage and no-approach while the source is visible.
- **Do not** add flee or noSightOfSource as the task suggested: SRD 5.2 has neither (it is only "Frightened for 1 round"). Flee and the LOS save belong only to the Fear spell.
- **Change:** verdict only → FULL. XS.

### A7. ghost horrific-visage
- **SRD:** Wis DC 13, 60-ft cone, can see the ghost, not Undead; 2d6+3 psychic + Frightened until the start of the ghost's next turn; success means 24 h immunity.
- **Now:** PARTIAL `FEAR_INCOMPLETE`. MO:287 already has `excludeCreatureTypes: undead`, `requiresLineOfSight`, `immunityAfterSave`, damage and frightened 1.
- **Change:** verdict only → FULL (same as A6; no flee). XS.

### A8. nalfeshnee horror-nimbus
- **SRD:** Wis DC 15, 15-ft emanation; 8d6 psychic + Frightened for 1 minute, **until it takes damage**, or **until it ends its turn with the nalfeshnee out of line of sight**. Success: 24 h immunity.
- **Now:** PARTIAL `FEAR_INCOMPLETE, CONDITION_END_BY_LOS`. MO:296 = damage + `cond('frightened', 10)` + immunity.
- **Change (data):** `{...cond('frightened', 10), breakOnDamage: true, endsOn: ['outOfSight']}`. `outOfSight` is checked exactly at the end of the bearer's turn (`out-of-sight.ts`); `endsMinFeet` is not needed.
- **Size:** XS · **After:** FULL.

### A9. cloaker moan
- **SRD:** Wis DC 13, 60-ft emanation; Frightened until the end of the cloaker's next turn; success means 24 h immunity.
- **Now:** PARTIAL `SAVE_SUCCESS_IMMUNITY`; no override; `immunityAfterSave` is missing.
- **Change:** MO `'srd-2024_cloaker_moan': { resolution: fearImmunity, spellEffects: [cond('frightened', 1)] }`.
- **Size:** XS · **After:** FULL.

### A10. aboleth consume-memories
- **SRD:** Int DC 16, 30 ft, a target charmed or grappled by the aboleth; 3d6 psychic, half on success; it gains memories if a Humanoid drops to 0.
- **Now:** PARTIAL `NARRATIVE_UTILITY`. MO:279 already has the filter (`charmed` | `grappledByCaster`) and the damage.
- **Change:** verdict only → FULL (the memories have no combat effect). XS.
- **Note:** `filter.conditions: ['charmed', …]` does not check that the aboleth is the charmer (`charmed` without `bySelf`). Check whether `SpellTargetFilter.conditions` supports "by self"; if not, accept it as a minor inaccuracy.

### A11. invisible-stalker vortex
- **SRD:** Con DC 14, a ≤Large creature in its space; 1d8+3 thunder + Grappled (escape DC 13); until the grapple ends, it **can't cast spells with a Verbal component** and takes 2d6 thunder at the start of each of the stalker's turns.
- **Now:** PARTIAL `VERBAL_CASTING_BLOCK`. MO:384 = damage + `grappleDc(13)` + `dot('2d6','thunder')` linked to grappled.
- **The `disable_spell_casting` approximation is not honest.** (1) It is a condition marker that `applyCondition` cannot link to grappled: after escaping, the block would stay for 99 rounds. (2) It blocks every spell, not only V spells. The `spellFailure {percent:100, linkedToCondition:'grappled'}` variant links correctly, but it also blocks every spell and only "fails" after the cost is paid. Both stay PARTIAL.
- **Honest change (S):** `spellFailure.verbalOnly: true` (filter `spell.components?.v`, next to `somaticOnly`); plus a 422 in `cast-preflight.ts` when the flag is `percent: 100` and the spell is V, so the spell cannot be cast at all and no slot is spent; optionally gray it out in `useSpellBook`. Data: `{kind:'flag', flag:'spellFailure', percent:100, verbalOnly:true, duration:{rounds:99}, linkedToCondition:'grappled'}`.
- **Timing:** the DoT should tick at the start of the **stalker's** turn. Now it ticks on the bearer's turn; fix with `tick: 'sourceTurnStart'` in the `dot` helper (XS).
- **Size:** S · **Risk:** low · **After:** FULL.
- **Side note:** Silence (spell, FULL) uses `disable_spell_casting` for all spells, but RAW only blocks V spells. The same `verbalOnly` primitive closes it honestly.

---

## B. Monster S–M

### B1. REGURGITATE — behir / kraken / purple-worm / remorhaz / tarrasque swallow (5 rows)
- **SRD (pattern):** swallowed = Blinded + Restrained, total cover, acid (remorhaz acid+fire) **at the start of the host's turn** (kraken: at the start of **its own** turn). If the host takes ≥X damage in one turn from a creature inside it, it makes a Con save DC Y at the end of that turn or regurgitates **all** swallowed creatures within N ft, Prone. If the host dies, they get out (15/20 ft of movement). Thresholds: behir 30/DC14/10 ft (only 1 at a time); kraken 50/DC25/10 ft (up to 4); purple worm 30/DC21/5 ft (up to 3); remorhaz 30/DC15/5 ft (up to 2); tarrasque 60/DC20/10 ft (up to 6, can't teleport).
- **Now:** PARTIAL `REGURGITATE_ON_DAMAGE`. MO:118 `swallow()` → `leaveMap engulfed` + dot (filter grappledByCaster + ≤Large). Death or departure of the host is handled by `dropOrphanedEngulf`; the return next to the host by `settleReturns`.
- **Additional gaps the verdict does not mention:**
  - (a) the swallowed creature has neither Blinded nor Restrained (no attack disadvantage against the host from inside). The same applies to gelatinous-cube engulf and shambling-mound engulf, which are graded **FULL**;
  - (b) the DoT ticks at the start of the bearer's turn, but RAW (4 of 5) says at the start of the host's turn;
  - (c) the capacity limit (1/2/3/4/6) is missing;
  - (d) leaving the grapple on swallow: make sure `releaseInvalidGrapples` removes the grapple when the target goes off the map (I did not check).
- **There is no existing per-turn sum of damage by source.** The `damageTaken.minAmount` trigger is per hit, not per turn. `markGuardedDamage` (`lib/utils/battle/damage/regen-guard.ts`) is a precedent for per-turn tracking, but `DamageConsequencesInput` has no attacker id.
- **New primitive (M):** see "New primitives" (P1). Plus the riders: `leaveMap.dot.tick` (XS) and `leaveMap.conditions` (S).
- **Size:** M (core + d20 save through `savesOf(rules).roll`, turn loop, placement + prone, log, i18n uk/en, tests) · **Risk:** medium (turn loop / `run-advance-turn-loop.ts`, deltas) · **After:** FULL for all 5 (with capacity → FULL without caveats).
- **Owner question:** M for 5 boss rows (CR 9–30) where a PC inside is rare. Do it in P12 or defer to a separate small epic? The XS riders (b) can be done now regardless: they are honest and cheap. (a) is S, and it also affects the 2 FULL engulf rows.

### B2. BREAKABLE_RESTRAINT — giant-spider web, ettercap web-strand
- **SRD:** spider: Dex DC 13, 60 ft; Restrained until the web is destroyed (AC 10, HP 5, vulnerable to fire, immune to poison and psychic). Ettercap: Dex DC 12, ≤Large within 30 ft; same, plus immune to bludgeoning. There is **no** escape check in 5.2: the only way out is to destroy the web.
- **Now:** PARTIAL `BREAKABLE_RESTRAINT`. The spider has no override; the converter gives `restrained` 99 with no exit. Ettercap MO:255 = filter ≤Large + `cond('restrained')`. The only way out today is through the DM.
- **What exists:** spell objects as participants (`battleData.object`, `summonInline` with `hp: null` = indestructible, `lib/utils/battle/summon/inline-summon.ts:150`, `objects-near.ts`). That path to a web object (a participant with AC/HP on the target's cell) is heavy (occupancy, victory, initiative filters). In p8b `restraint.objectHp` was explicitly deferred (`docs/archive/superpowers/specs/2026-12-03-ability-coverage-p8b-movement.md:10`).
- **Proposal (M):** P2 `applyCondition.breakable { ac, hp, vulnerable?, immune? }` → `ActiveEffect.breakable { ac, hp, … }`, plus a core d20 action `breakFree` (cost: action, target self or an adjacent ally carrying a `breakable` effect). It rolls an attack with the chosen weapon vs AC, deals damage applying vulnerable/immune, and removes the effect at hp ≤ 0. Spell damage to the web (fire bolt at the web) is not modelled; that is a simplification.
- **Cheap alternative (XS):** `escapeDc: 10/12` (an Athletics check), **not RAW**, honest PARTIAL with the same key. This is not recommended as FULL.
- **Size:** M · **After:** FULL (with the "only by attacking the web" simplification).
- **Owner question:** is M worth it for 2 rows (+1 with the rope B3)? Or defer it together with REGURGITATE into a "monster mechanics" tail?

### B3. erinyes entangling-rope
- **SRD:** Str DC 16, 120 ft; 4d6 force + Restrained until the rope is destroyed, the erinyes releases it as a BA, or uses Entangling Rope again. The Magic Rope trait (units.json): **AC 20, HP 90**, immune to poison and psychic; turns to dust if the erinyes dies.
- **Now:** PARTIAL `CONDITION_END_BY_OBJECT_OR_ACTION`. MO:485 = damage + `restrained` with `escapeDc: 16`. **The escape is not RAW** (5.2 has no escape check); it is a playable approximation that favours the PCs.
- **Change:** with P2: `breakable {ac:20, hp:90, immune:['poison','psychic']}` + a new `endsOn: 'sourceDown'` (the effect ends when the source dies; check whether `dropOrphaned*` already does this for conditions, I did not see it) + reuse ends the previous one (`stackable:false` keyed by source, across targets: S). BA release = DM through `ConditionsDialog`.
- **Size:** S on top of P2 · **After:** FULL. Without P2: leave PARTIAL (escapeDc 16 is a deliberate approximation).
- **Owner question:** keep `escapeDc 16` (the rope with HP 90 cannot realistically be destroyed in a fight, so in practice RAW is "until the erinyes dies") or switch to RAW?

### B4. horned-devil infernal-tail
- **SRD:** Dex DC 17, 10 ft; 1d8+6 necrotic + an infernal wound (if it has none): loses 3d6 HP at the start of each of its turns. It closes after 1 minute, after **a spell restores HP**, or after **an action by the target or a creature within 5 ft with a DC 17 Wisdom (Medicine) check**.
- **Now:** PARTIAL `CONDITION_END_BY_OBJECT_OR_ACTION`. MO:437 = damage + `dot('3d6','necrotic', false)` (10 rounds, not linked).
- **Primitives:** heal → end: a grant `{trigger: {event:'healed', role:'target'}, effects:[endEffect match:'grant']}` (`endsOn` helper in `grants.ts:17`). `match:'grant'` catches the DoT of the same cast (`effect-match.ts`). The action + check: the precedent is `study` (removes `dotDamage.studyDc` through Investigation), but it is self-only and uses a fixed skill.
- **Change:** P3 `dot.endCheck { skill: 'medicine', dc: 17 }` → `dotDamage.endCheck`, plus a new core action `stanch` (or generalize `study`: skill and dc taken from the effect, target self or an adjacent ally). Data: dot + healed grant.
- **Simplification:** `healed` reacts to any healing, not only spells (potion, Second Wind). There is no heal-source filter; an XS `healed.fromSpell` could be added later.
- **Size:** S (new action key, availability, UI button, i18n uk/en) · **After:** FULL.

### B5. kraken fling
- **SRD:** throws a ≤Large creature Grappled by the kraken to a visible ground space within 60 ft; Dex DC 25 for the thrown creature **and everyone in the destination space**; fail: 4d8 bludgeoning + Prone; success: half.
- **Now:** PARTIAL `TARGET_SIZE_FILTER`. The converter gives `targeting.kind: 'area'` (20 targets, 60 ft) + damage + prone: no grapple/size filter and no movement of the thrown creature.
- **Change (data, S):** `targeting {kind:'enemy', range:10, filter: grappledBy + sizedTo('large')}`, effects `push {mode:'toCell', feet:60, teleport:true}`, `strike('bludgeoning')`, `cond('prone')`. The grapple should end once the target is out of reach (check `releaseInvalidGrapples`).
- **Simplification:** the occupant of the destination cell is not hit (`teleport` needs a free cell; there is no "creature in the aimed cell" targeting). `toCell` counts `feet` from the thrown creature, not from the kraken (the difference is ≤ reach).
- **Size:** S (check that `SET_CELL`/`targetCell` comes through for a monster action with a creature target) · **After:** FULL with the "no collateral" caveat, or PARTIAL `FLING_COLLATERAL`.
- **Owner question:** accept losing the second target as FULL?

### B6. dretch fetid-cloud
- **SRD:** Con DC 11, 10-ft emanation; Poisoned until the end of its next turn; while Poisoned it can take **either an action or a Bonus Action**, not both, and **no Reactions**.
- **Now:** PARTIAL `CUSTOM_CONDITION_VARIANT`; data `poisoned` rounds 1.
- **Change (data, XS):** keep the standard `poisoned` (so `conditionImmunity: poisoned` keeps working; a custom key would not see it, see abilities.md:45) plus a grant `{linkedToCondition:'poisoned', markers:[ACTION_OR_BONUS, NO_REACTION], duration:1, ability: passive note}`. A custom condition (`custom:fetid`) is not needed. It would require entries in `systems/dnd5e/rules/rules-preset.ts` + both `rules.json` + the golden file, and it would lose poisoned immunity.
- **Size:** XS · **After:** FULL. Check that a grant with a passive trigger + markers + linked passes `GrantAbilitySchema.superRefine` (for passive the effects must be static; a `note` is fine).

---

## New primitives (proposals)

| # | Primitive | Shape | Where it plugs in | Rows | Size |
|---|---|---|---|---|---|
| P0 | `saveEnds.when: 'trigger'` | `when?: 'noSightOfSource' \| 'trigger'` in `ApplyConditionSchema.saveEnds` + `ActiveEffect.saveEnds.when` | `waitsOutsideTurnEnd` (`save-ends.ts:270`) → `true`; `rollEffectEnds` is unchanged; copied in `registry/effects/state/index.ts:110` | aboleth; dominate ×3 (spells) | XS |
| P0b | `charm.linkedToCondition` + restore side on removal | `CharmSchema.linkedToCondition?: LinkedToCondition`; `removeEffects` / an `onRemoved` hook: a removed `charmOrigin` → `restoreCharm` | `registry/effects/control.ts:143`, `engine/effects/charm.ts`, `conditions/query.ts:125` | aboleth; dominate ×3 | S |
| P0c | `spellFailure.verbalOnly` | `verbalOnly?: true` (mutually exclusive with `somaticOnly`) | `spell-failure.ts:19` filter `components?.v`; `cast-preflight.ts:173` 422 at percent 100 | vortex; Silence (spell) | S |
| P0d | `applyCondition.linkedToCondition` (optional) | the same `LinkedToConditionSchema` | condition apply in `registry/effects/state/index.ts` via `linkAnchor` → `linkedTo` | harpy (real incapacitated); chuul/vrock-style pairs | S |
| P1 | `leaveMap.regurgitate` | `regurgitate?: { damage: number; dc: number; ability?: 'constitution'; feet: 5 \| 10 }` on `leaveMap` (mode engulfed) → `offMap.regurgitate`; host counter `battleData.swallowDamage?: { turnKey: string; amount: number }` | accumulate: the core `damageTaken` handler (depth 0, `actorId` = a swallowed creature with `offMap.hostId === targetId`), next to `emitAndSettle`; check: the turn loop after `finishTurnEffects` of the current actor (`run-advance-turn-loop.ts`) → `savesOf(rules).roll({target: host, ability, dc})` → `removeEffects(offMap.hostId === host)` on every swallowed creature + `applyCondition prone`; placement through the existing `settleReturns` | 5 swallow | M |
| P1b | `leaveMap.dot.tick` | `dot.tick?: 'sourceTurnStart'` → `dotDamage.tick` | `leave-map.ts:110`; ticks are already in `tickSourceDots` | behir, worm, remorhaz, tarrasque (+ gelatinous cube) | XS |
| P1c | `leaveMap.conditions` | `conditions?: ('blinded' \| 'restrained')[]` → the offMap ActiveEffect carries `effects: [{type}]` + condition flags (through `conditionSet.effectInput`), removed together with offMap | `leave-map.ts` | 5 swallow + gelatinous-cube/shambling-mound engulf (now FULL, overstated) | S |
| P1d | capacity | `leaveMap.maxHeld?: number` (1–6) → reject when the host already holds N | `leave-map.ts` (count `offMap.hostId === owner`) | 5 swallow | XS |
| P2 | `applyCondition.breakable` + action `breakFree` | `breakable?: { ac: number; hp: number; vulnerable?: string[]; immune?: string[] }` → `ActiveEffect.breakable`; core d20 action key `breakFree` (target self / allyAdjacent) | schema `effects-condition.ts`; action `systems/d20/rules/actions/{keys,registry,availability,run/handlers}.ts`; damage through `applyResistance`-like vuln/immune | web, web-strand, entangling-rope | M |
| P2b | `endsOn: 'sourceDown'` | add to `CONDITION_ENDS_ON` (max 1 → 2 for the rope) | sweep in `withPlacement`, like `dropOrphanedEngulf` | rope | XS–S |
| P3 | `dot.endCheck` + action `stanch` | `endCheck?: { skill: DndSkill; dc: number }` → `dotDamage.endCheck`; action target self / adjacent ally | generalizes `study` (`handlers.ts:291`, `study.ts`) | infernal tail | S |
| P4 | condition `actorIsGrantSource` (optional) | `{ type: 'actorIsGrantSource' }`, used under `not` | `schema/conditions.ts` + evaluator | harpy ("damage from a source other than the harpy") | XS |

The rule-systems rule holds: P1/P2/P3 are core primitives. The save and check go through `savesOf(rules)` / the system's check, and the actions live in `systems/d20/rules/actions` (WFRP gets no-op/none).

## Drop / defer
- **Defer P1 (REGURGITATE, 5 rows, M)** and **P2 (BREAKABLE, 3 rows, M)** to a separate "monster mechanics" mini-epic if P12 = "cheap wins". In P12 only take the honest XS riders P1b (+P1d) and record keys in verdicts.json (they stay PARTIAL).
- **Do not do** the "flee + noSightOfSource" approach for mummy/ghost/nalfeshnee: it is not in the 5.2 text.
- **Do not do** `disable_spell_casting` for vortex: not honest (see A11).
- Out of P12 scope (PARTIAL stays): djinni create-whirlwind (FORCED_MOVE_PULL_THROW), wight life-drain (ON_KILL_SUMMON), ghost possession (POSSESSION_BODY_SWAP), solar radiant-teleport (TELEPORT_THEN_AREA), centaur trampling-charge (MOVE_PATH_AREA).

## Owner questions (summary)
1. Aboleth Dominate Mind: swap sides (control), as Dominate Person does? This also drives the dominate ×3 bug fix (P0 + P0b).
2. Harpy: `incapacitated` as markers (XS) or real, linked (P0d, S)? Is FULL acceptable with the simplifications (the harpy's own damage also triggers a save; no save before terrain)?
3. REGURGITATE (M, 5 rows) and BREAKABLE_RESTRAINT (M, 2–3 rows): P12 or defer?
4. Erinyes rope: keep `escapeDc 16` (not RAW, playable) or switch to RAW (P2 + sourceDown)?
5. Kraken fling without hitting the destination-cell occupant: FULL or PARTIAL?
6. Regrade the overstated FULL rows honestly: dominate-person/-beast/-monster (repeat-on-damage is inert), Silence (blocks every spell, not just V), gelatinous-cube/shambling-mound engulf (no Blinded/Restrained)? Fix them in P12 (P0/P0b, P0c, P1c) or regrade them down to PARTIAL?
