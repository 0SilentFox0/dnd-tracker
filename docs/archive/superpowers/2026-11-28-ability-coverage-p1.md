# Покриття здібностей, частина 1 — `grantAbility` Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax. **Agents do NOT run tests** (owner rule): write tests, run only `pnpm exec tsc --noEmit` scoped sanity if needed and `pnpm exec eslint --fix <touched files>`. One full `pnpm test:run` at the end of the part by the controller.

**Goal:** a spell can attach a full ability `{trigger, condition, effects, limits}` to its targets for N rounds; the ability vanishes with its `ActiveEffect`; a new trigger `effectExpired` fires when such a grant ends.

**Architecture:** new spell-only effect `grantAbility` → `upsertTimedEffect` with a `granted` payload (hitRider pattern, so concentration tagging is automatic) → `resolvedAbilitiesOf` merges granted abilities of live effects (deduped by key) → every engine reader picks them up. Expiry is detected once, in a post-mutation step that diffs `granted` effects before/after.

**Tech Stack:** TypeScript strict, Zod, Vitest, React 19, next-intl.

**Spec:** `docs/archive/superpowers/2026-11-28-ability-coverage-p1-grant-ability.md` (read it first). Epic: `docs/superpowers/plans/2026-11-28-ability-coverage-epic.md`.

## Global Constraints

- Core never names a system/module (no `=== 'wfrp'`); no new entries in `ratchets/system-*-exempt.json`.
- Engine reads effects only via `collectModifiers`/`runAbilities`; the `abilities` column only via `lib/utils/abilities/read.ts`.
- New effect/trigger kind = Zod schema + registry + editor + `uk` and `en` i18n keys + human description (`describe-spell-only.ts` / `summary.ts`).
- Battle state changes only through `runBattleMutation`; granted abilities are NEVER written into `battleData.resolvedAbilities` (snapshot); they live in `activeEffects` (mutable state).
- New JSONB fields optional only; no DB migration in this part.
- Data fixes go into template sources (`scripts/srd/overrides/*`, `scripts/templates/grim-d100/`), never into prod campaigns.
- Comments English, minimal. No Cyrillic in code (i18n ESLint). Imports via `@/`.

## Review Focus

1. Old spells/effects without `granted`/`grantAbility` behave exactly as before (schema parse + engine) — pinned in Task 1 and Task 2 tests.
2. A granted ability never outlives its source: concentration drop, duration end, dispel, rollback (rollback must NOT fire `effectExpired`) — Task 2/Task 3 tests.
3. Players must not see secret flags of granted abilities (redaction of `activeEffects[].granted`) — Task 2 test.
4. Two casts of the same spell on one target → one ability, one usage counter — Task 2 test.
5. A d20 campaign never runs WFRP module effects inside a granted ability and vice versa (`isEffectInSystem` still applies) — Task 2 test.

---

### Task 1: Schema, types, trigger `effectExpired`

**Files:**
- Modify: `lib/utils/spells/model/schema.ts` (new `GrantAbilitySchema` in `SPELL_ONLY_EFFECTS`, export `GrantAbilityEffect`)
- Modify: `lib/utils/battle/spell/cast/state.ts` (`SPELL_ONLY_KINDS` + `grantAbilitiesOf(effects)` helper, same shape as `hitRidersOf`)
- Modify: `types/battle.ts` (`ActiveEffect.granted?`)
- Modify: `types/abilities.ts` (`CoreAbilitySourceType` += `'effect'`; `AbilityEvent` += `{ type: 'effectExpired'; actorId: string; effectId: string }`)
- Modify: `lib/utils/abilities/schema/triggers.ts` (+ `z.object({ event: z.literal('effectExpired') })`)
- Modify: `lib/utils/abilities/registry/triggers.ts` (row `effectExpired`, group `'incoming'`, `fields: []`, `matches: (_t, e, o) => e.type === 'effectExpired' && e.actorId === id(o)`)
- Modify: i18n `messages/{uk,en}/*.json` — wherever trigger labels and ability source labels live (grep the `lethalDamage` label key and the `'feat'` source label; add siblings).
- Modify: `lib/utils/abilities/summary.ts` if it switches on trigger events (add `effectExpired` phrase: uk «коли ефект закінчується», en "when the effect ends").
- Test: `lib/utils/spells/model/__tests__/grant-ability-schema.test.ts`, `lib/utils/abilities/registry/__tests__/trigger-effect-expired.test.ts`

**Interfaces — Produces:**
```ts
// lib/utils/spells/model/schema.ts
const GrantAbilitySchema = z.object({
    kind: z.literal('grantAbility'),
    ability: AbilitySchema,              // from '@/lib/utils/abilities/schema'
    target: z.enum(['self', 'targets']),
    duration: DurationSchema,
    useCasterDc: z.literal(true).optional(),
    consumeOnUse: z.literal(true).optional(),
}).superRefine(...);
export type GrantAbilityEffect = z.infer<typeof GrantAbilitySchema>;

// types/battle.ts
granted?: {
    abilities: ResolvedAbility[];
    casterId: string;
    consumeOnUse?: true;
};

// lib/utils/battle/spell/cast/state.ts
export function grantAbilitiesOf(effects: SpellEffect[]): Array<{ effect: GrantAbilityEffect; index: number }>;
```
`superRefine` rules (issue keys from `lib/constants/api-errors.ts`; add new keys with uk/en texts if no fitting one):
- nested `ability.effects` must not contain `kind: 'grantAbility'` (AbilitySchema can't contain it anyway — assert anyway via a test that a spell-level nested object is rejected);
- if `ability.trigger.event === 'passive'`, every `modifyStat` stat must not be baked — use `isBakedStat` from `lib/utils/abilities/schema/effects.ts` (reject `isBakedStat(stat) && !TIMED_STATS.includes(stat)`; check the exact semantics of both exports before use).

If `discriminatedUnion` refuses a `ZodEffects` member (superRefine), put the refinement on `SpellEffectSchema`'s consumer instead: add a `.superRefine` on the spell schema that walks `grantAbility` effects. Pick whichever compiles; test the behavior, not the location.

- [ ] Step 1: write tests — parse OK: Death Ward shaped effect (`trigger lethalDamage`, `heal {amount:1, revive:true}`, `target:'targets'`, `duration {rounds: 80}` capped to `MAX_DURATION_ROUNDS` if lower, `consumeOnUse`); reject: unknown target, passive `modifyStat` on a baked stat (e.g. `maxHp`), missing duration; an old spell fixture without `grantAbility` still parses unchanged. Trigger: `triggerMatches({event:'effectExpired'}, {type:'effectExpired', actorId:'a', effectId:'x'}, owner a)` → true; owner b → false; `{type:'turnEnd', actorId:'a'}` → false.
- [ ] Step 2: implement schema/types/trigger/i18n/summary.
- [ ] Step 3: `pnpm exec tsc --noEmit` (fix every new exhaustiveness error: switches over `SpellEffect['kind']`, `AbilityEvent['type']`, `TriggerEvent`, `CoreAbilitySourceType` label maps — add `grantAbility`/`effectExpired`/`effect` cases; describe rows may be a temporary minimal text, Task 4 finishes them).
- [ ] Step 4: eslint touched files; commit `feat(abilities): grantAbility spell effect schema + effectExpired trigger`.

---

### Task 2: Engine — grant on cast, read, consume, redaction

**Files:**
- Create: `lib/utils/battle/spell/cast/grant-ability.ts` (`applyGrantAbilities`)
- Modify: `lib/utils/battle/spell/cast/index.ts` (call after `applyHitRiders`, before `sustain.tag`, same arguments style)
- Modify: `lib/utils/abilities/engine/effects/timed-effects.ts` (`TimedEffectInput.granted?` → copied into the built `ActiveEffect`)
- Modify: `lib/utils/abilities/engine/core/participants.ts` (`resolvedAbilitiesOf`, new `grantedAbilitiesOf`)
- Modify: `lib/utils/abilities/engine/core/run-abilities.ts` (`consumeOnUse` after an ability fires)
- Modify: `lib/utils/battle/pipeline/ability-use.ts:112`, `lib/utils/battle/view/turn-exhausted.ts:24` → use `resolvedAbilitiesOf`
- Modify: `lib/utils/battle/view/redact-participants.ts` (redact `activeEffects[].granted.abilities` with the existing `redactAbilities` wherever `resolvedAbilities` is redacted, lines ~188 and ~326)
- Test: `lib/utils/battle/spell/cast/__tests__/grant-ability.test.ts`, `lib/utils/abilities/engine/core/__tests__/granted-abilities.test.ts`, extend the existing redact test file in `lib/utils/battle/view/__tests__/`

**Interfaces — Consumes:** Task 1 types, `grantAbilitiesOf`. **Produces:**
```ts
// participants.ts
export function grantedAbilitiesOf(p: BattleParticipant): ResolvedAbility[];
// = activeEffects with `granted`, skipping effects whose duration <= 0 and not permanent
//   (mirror the liveness filter `liveActiveEffects` in collect-modifiers.ts — reuse it if it is importable without a cycle; run `pnpm cycles`)
//   flatMap granted.abilities; dedupe by `key`, LAST effect in the array wins (newest upsert).
export function resolvedAbilitiesOf(p: BattleParticipant): ResolvedAbility[];
// = [...(p.battleData.resolvedAbilities ?? []), ...grantedAbilitiesOf(p)]

// grant-ability.ts
export function applyGrantAbilities(input: {
    flow: ActionFlow; effects: SpellEffect[]; casterId: string; targetIds: string[];
    ability: ResolvedAbility;   // the spell pseudo-ability (key `spell:<id>`)
    saveDc: number | undefined; round: number;
}): void;
```
`applyGrantAbilities` per `{effect, index}` and per holder (`'self'` → `[casterId]`, `'targets'` → `targetIds`):
```ts
const grantKey = `grant:${ability.key}#${index}:${effect.ability.id ?? index}`; // check the Ability id field name in AbilitySchema; fall back to index
const granted: ResolvedAbility = {
    ...withCasterDc(effect.ability, effect.useCasterDc ? saveDc : undefined),
    key: grantKey,
    source: { type: 'effect', id: `${ability.key}#${index}@${casterId}`, name: ability.name, icon: ability.source.icon ?? null },
};
upsertTimedEffect(holder, {
    timedKey: `${ability.key}#${index}@${casterId}`,   // `#` prefix → sustain.tag links concentration
    name: ability.name, type: 'buff', rounds: effect.duration.rounds, stackable: false,
    source: effectSource(owner, ability),
    granted: { abilities: [granted], casterId, ...(effect.consumeOnUse && { consumeOnUse: true }) },
}, round);
```
`withCasterDc(a, dc)` replaces `a.save.dc` when both exist (pure, same file). Keep the key caster-free (dedupe across casters), the timedKey caster-bound (concentration per caster).

`consumeOnUse` in `runAbilities`: right after `recordUse`/`fired.push`, if `ability.source.type === 'effect'`, find on the owner the effect whose `granted` contains `ability.key` and has `consumeOnUse` → `removeEffects(owner, (e) => e === thatEffect)` (import from `lib/utils/battle/conditions/query.ts`; if that import creates a cycle, filter `activeEffects` directly via `withActiveEffects`). Do it AFTER the ability's effects are applied (Death Ward must heal first): collect ids in a local array, strip after the effects loop for that ability.

- [ ] Step 1: tests (build participants with the existing fixtures in `lib/utils/abilities/__tests__/fixtures.ts` / battle test helpers — grep for `makeParticipant`):
  - Death Ward: target with granted `lethalDamage → heal 1 revive`, `consumeOnUse`; `resolveDowned` after lethal damage → HP 1, ACTIVE, the grant effect is gone.
  - Blink: granted `turnEnd`, `limits.chance 50`, effect `note` or `applyCondition`; rng 0.2 → fires; rng 0.8 → not.
  - Fire Shield: holder with granted `{event:'hit', role:'target', attackKind:'melee'}` → `dealDamage 2d8 fire` on `eventActor`; melee hit event → attacker HP drops; ranged → unchanged.
  - Hex: caster with granted `{event:'hit', role:'attacker'}` + condition `hasMark` (mark id of the spell) → `dealDamage 1d6 necrotic` on `eventTarget`; marked target damaged, unmarked not.
  - Concentration: cast with concentration → `resolvedAbilitiesOf(target)` has the grant; `stripConcentration(ps, casterId)` → it is gone.
  - Two casts (two casters, same spell) on one target → `resolvedAbilitiesOf` has the grant once; firing it twice in one round with `perRound: 1` → second is blocked (single counter).
  - `useCasterDc`: granted ability `save.dc` equals the cast `saveDc`.
  - Old participant without granted effects → `resolvedAbilitiesOf` returns exactly `resolvedAbilities`.
  - Snapshot: `splitParticipant` (`lib/utils/battle/store/split-participant.ts`) snapshot part (and its hash) identical before/after applying a grant.
  - System filter: granted passive with a WFRP module effect on a d20 participant → `collectModifiers` ignores it (same as an owned ability would); and a WFRP participant's `traitEffects(resolvedAbilitiesOf(p))` (systems/wfrp/rules/traits/read.ts) sees a granted `wfrpArmour` passive. Put the WFRP case in `systems/wfrp/__tests__/` to keep core free of system names.
  - Redaction: player view of an enemy with a granted ability → the granted ability is redacted the same way `resolvedAbilities` are.
- [ ] Step 2: implement.
- [ ] Step 3: `pnpm exec tsc --noEmit`, `pnpm cycles`, eslint touched files; commit `feat(abilities): spells grant timed abilities via active effects`.

---

### Task 3: `effectExpired` — post-mutation diff

**Files:**
- Create: `lib/utils/battle/pipeline/grant-expiry.ts`
- Modify: `lib/utils/battle/pipeline/run-battle-mutation.ts` (call `withGrantExpiry` next to the other post steps — `withVictory` etc. — BEFORE `withVictory` so a lethargy/heal can affect victory; skip when the operation is rollback: find how the pipeline knows the op name/kind and pass a flag)
- Test: `lib/utils/battle/pipeline/__tests__/grant-expiry.test.ts`

**Interfaces — Produces:**
```ts
export function endedGrants(before: BattleParticipant[], after: BattleParticipant[]):
    Array<{ holderId: string; effect: ActiveEffect }>;
// effects with `granted` present in `before` (by id) and absent in `after` on the same holder;
// holders missing from `after` or not active are skipped.

export function withGrantExpiry(
    before: BattleParticipant[], result: MutationResult,
    ctx: { round: number; rules: Ruleset; rng: Rng; map?: BattleMapConfig | null; skip?: boolean }
): MutationResult;
// for each ended grant: abilities = effect.granted.abilities.filter(a => a.trigger.event === 'effectExpired');
// run them on the holder only: temporarily expose them via a holder copy whose activeEffects include the ended effect
// with a marker, OR (simpler) call a small exported helper from run-abilities that runs a given ability list for one owner:
//   runAbilityList(ps, ownerId, abilities, event, ctx)  — extract it from the inner loop of runAbilities so both share one code path.
// event = { type: 'effectExpired', actorId: holderId, effectId: effect.id }.
// Append messages as log events the same way other post steps add log lines (look at how run-battle-mutation turns AbilityRunResult.messages into events).
```
Extraction of `runAbilityList` must keep `runAbilities` behavior byte-identical (existing tests guard it). `runAbilities` = `applyUsageResets` + loop `participants` → `runAbilityList(ps, ownerId, resolvedAbilitiesOf(owner), event, ctx, acc)` + downed resolution.

- [ ] Step 1: tests — Haste-shaped grant (`effectExpired` → `applyCondition incapacitated` 1 round + `modifyStat speed` −100% or the existing speed-zero idiom; grep the SRD overrides for how speed 0 is expressed) on a holder:
  - natural expiry: `before` has the effect, `after` lacks it → holder gets incapacitated;
  - concentration drop (`stripConcentration` between before/after) → fires;
  - `skip: true` (rollback) → nothing;
  - holder removed from `after` → nothing;
  - ended effect without `effectExpired` abilities → result unchanged (same reference);
  - grant still present → nothing.
- [ ] Step 2: implement; wire into the pipeline.
- [ ] Step 3: tsc, cycles, eslint; commit `feat(battle): effectExpired fires when a granted ability ends`.

---

### Task 4: Editor, descriptions, Grim validator, coverage classifier

**Files:**
- Create: `components/spells/form/effects/editors/GrantAbilityEditor.tsx` (template: `HitRiderEditor.tsx`)
- Modify: `components/spells/form/effects/spell-only-editors.ts`, `lib/utils/spells/editor/spell-only.ts` (`DEFAULTS.grantAbility`: `{ kind:'grantAbility', target:'targets', duration:{rounds:10}, ability: <minimal valid ability: trigger passive, effects [] or a note> }`)
- Modify: `lib/utils/abilities/registry/effects/describe-spell-only.ts` (text: uk «Надає «{name}» ({targets|self}) на {rounds} р.: {abilityText}», en "Grants "{name}" to {…} for {rounds} rounds: {abilityText}"; `abilityText` from the existing ability summary in `lib/utils/abilities/summary.ts`)
- Modify: the spell editor props chain to pass `campaignId` down to `GrantAbilityEditor` (it embeds `AbilityListEditor` from `components/abilities/editor/AbilityListEditor.tsx` with `value={[effect.ability]}` and `onChange={(list) => onChange({...effect, ability: list[0] ?? effect.ability})}`; hide add/remove if the component supports it, otherwise ignore extra items beyond the first)
- Modify: the participant effect chip tooltip (find where `ActiveEffect.description`/`hitRider` is shown in `components/battle/`) to list granted ability descriptions — reuse the same summary function
- Modify: Grim pack validator (grep `scripts/templates/grim-d100` and `systems/wfrp` for the validator widened in part 0 — commit 94c3ed4f4) to accept `grantAbility` with WFRP trait effects inside the nested ability
- Modify: `scripts/content/` classifier (part 0, `scripts/content/ability-coverage.ts` + `lib/`) — a spell whose `grantAbility.ability.effects` are all `note` counts as note-only; otherwise structured
- i18n: all new keys in `messages/uk/*` and `messages/en/*`
- Test: describe golden/unit test in `lib/utils/abilities/__tests__/describe-spell-only.test.ts` (extend), editor smoke test `components/spells/form/effects/editors/__tests__/GrantAbilityEditor.test.tsx` (`// @vitest-environment happy-dom`: renders, changing duration calls onChange with new rounds), classifier fixture row in the part-0 coverage test.

- [ ] Step 1: tests. - [ ] Step 2: implement. - [ ] Step 3: tsc, eslint per touched folder; commit `feat(spells): grantAbility editor, descriptions, Grim validator, coverage`.

---

### Task 5: Content data + metrics + docs

**Files:** `scripts/srd/overrides/spells.ts` (+ `spells-riders.ts` where riders live), Grim spell sources in `scripts/templates/grim-d100/`, `docs/superpowers/research/2026-11-28-content-gaps/{verdicts.json,coverage-after.md}`, `docs/STATUS.md`, `docs/architecture/abilities.md`.

- [ ] Step 0 (controller, before Task 1 ideally — already captured): `pnpm content:coverage --template srd-5.2` / `grim-d100` baseline = part-0 "after" numbers in STATUS.
- [ ] Step 1: SRD rows (each as a `grantAbility` override):
  - Death Ward: `target:'targets'`, rounds = `MAX_DURATION_ROUNDS`, ability `{trigger lethalDamage, effects [heal {amount 1, revive true}]}`, `consumeOnUse`.
  - Fire Shield: inside each existing `chooseOne` option add a `grantAbility` `self`, 10 rounds, `{trigger hit role target attackKind melee, effects [dealDamage 2d8 fire|cold target eventActor]}`; remove any `thorns` flag that duplicates it.
  - Armor of Agathys: check current data; if it uses a flag already, leave.
  - Hex / Hunter's Mark: `grantAbility` `self` (concentration via spell), `{trigger hit role attacker, condition hasMark <the spell's mark id>, effects [dealDamage 1d6 necrotic|force target eventTarget]}`; keep the existing `mark`.
  - Haste: `grantAbility` on targets with `{trigger effectExpired, effects [applyCondition incapacitated 1 round, speed-zero idiom]}`.
  - Blink: `grantAbility` self, `{trigger turnEnd, limits chance 50, effects [<closest existing: note "phased out">]}` — verdict stays PARTIAL (PHASE_OUT).
  - Holy Aura / Dispel Evil and Good / Conjure Minor Elementals: express what fits (e.g. Holy Aura: `hit role target attackKind melee` → `applyCondition blinded` on `eventActor` with `save` + `useCasterDc`); skip a row if not expressible and say so in the report.
  - Finger of Death / Wight Life Drain: only if `kill` + existing `summon`/`raiseDead` works for the victim; otherwise leave.
- [ ] Step 2: Grim TT rows (24 spells listed under key `TT` in `verdicts.json`): replace manual/note with `grantAbility` holding the WFRP trait effects described in `gap-grim.md` row TT (AP via `wfrpArmour`, `wfrpWard`, Fear/Terror via `wfrpPsychology`, etc.), target per spell text (self / targets), duration per spell.
- [ ] Step 3: `pnpm srd:build` (and the Grim template build script if separate — see `package.json`), then `pnpm content:coverage --template srd-5.2` and `--template grim-d100`; update `verdicts.json` for closed rows (remove `TIMED_TRIGGERED_ABILITY`/`TT`/`SPELL_END_TRIGGER` keys; verdict FULL when nothing else remains); write `coverage-after.md`.
- [ ] Step 4: docs — `docs/architecture/abilities.md` section «Надані здібності (`grantAbility`)» (носій, ключі, дедуп, `effectExpired`, `useCasterDc`, обмеження: формули від носія, ability-effect відкладено); STATUS block «Покриття здібностей, частина 1» with FULL/PARTIAL/NONE delta, open items, «шаблони НЕ опубліковано».
- [ ] Step 5: commit `feat(content): grantAbility data for SRD + Grim, coverage after part 1`.

---

### Final (controller)

- [ ] `pnpm test:run` (full, once), `pnpm exec tsc --noEmit`, `pnpm cycles`, `pnpm lint:dirs --changed main`.
- [ ] One Opus review of the branch diff against spec + Review Focus; fix.
- [ ] Owner «так» → merge, push, `pnpm constructor:srd-template`, `pnpm constructor:grim-template`.
