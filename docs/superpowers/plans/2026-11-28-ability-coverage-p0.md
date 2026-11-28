# Ability coverage — Part 0 (metric + data fix pass) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Implementers = Sonnet, no per-task review, one final Opus review. **Agents never run tests** (`pnpm test:run`/vitest); they may run `pnpm exec tsc --noEmit -p tsconfig.scripts.json`-style type checks, `pnpm template validate <key>`, `pnpm srd:build` and the coverage script itself. One full test run at the end of the part (controller).

**Goal:** a read-only coverage metric (`pnpm content:coverage`) and a data-only fix pass over SRD, Grim and HOMM5 template sources that raises FULL by ≥ +60 (SRD) and ≥ +40 (Grim).

**Architecture:** the script reads template packs from `data/templates/<key>/*.json` (or a campaign from the DB), classifies every row with a pure function, merges manual verdicts from `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json`, prints a table. Data fixes go only into template sources; engine code is not changed.

**Spec:** `docs/superpowers/plans/2026-11-28-ability-coverage-epic.md` (sections «Глобальні обмеження», «Що перевикористовуємо», «Частина 0») + reports `docs/superpowers/research/2026-11-28-content-gaps/gap-*.md`.

## Global Constraints

- Engine (`lib/utils/**`, `systems/**`, `lib/server/**` except `lib/server/compendium-import/adapters/spell-patterns/`) is NOT changed. If a fix needs engine work → leave the row, record the key in verdicts.json.
- Data sources: SRD — `scripts/srd/overrides/{spells,spells-utility,feats,units}.ts` (+ import patterns), then `pnpm srd:build` regenerates `data/templates/srd-5.2/*.json`; Grim — `data/templates/grim-d100/{spells,feats}.json` (hand-maintained, must pass `pnpm template validate grim-d100`); HOMM5 — `data/templates/heroes-homm/{spells,skills}.json` (`pnpm template validate heroes-homm`).
- Every effect must validate against the existing Zod schemas (`lib/utils/abilities/schema`, `lib/utils/spells/model/schema.ts`); reuse `chooseOne`, `template.zone`, `anchoredZone`, `dot.linkedToCondition`, `hitRider`, `charm`, `applyCondition.saveEnds/escapeDc`, `modifyStat` timed, `push`, `targeting.filter.creatureTypes`.
- Verdict honesty: a row becomes `FULL` in verdicts.json only if all combat-relevant mechanics are covered; otherwise `PARTIAL` with the remaining keys. Never upgrade a row you did not change.
- Comments in English, minimal. No new ratchet entries. DB columns `spellEnhancement*` etc. stay.
- Commit after each task; messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. A fixed spell still validates and casts: zone spells keep `concentration`, friendly-fire list, upcast; `pnpm srd:build` output diff touches only intended slugs.
2. Grim rows switched `manual` → native satisfy `assertManualActivation` (cost, dice, targeting, resolution, spellEffects all explicit).
3. Metric baseline ≈ report totals (SRD real 65/163/112, monster 75/84/0, feats 5/6/10, Grim 41/28/183 + 24/6/216, HOMM 51/3/1 + 116/2/2); large drift = classifier or verdict-key bug.
4. Auto class overrides an optimistic verdict (verdict FULL + row now `noteOnly` → NONE), so regressions show up.
5. Slugs in verdicts.json that no longer exist in the pack are reported, not silently dropped.

---

### Task 1: verdicts.json from the four reports (parser agent)

**Files:** Create `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json`, `scripts/srd/build-coverage-verdicts.ts` (one-off, kept for reproducibility).

**Produces:**
```ts
type VerdictFile = Record<'srd-5.2' | 'grim-d100' | 'heroes-homm',
  Record<string /* slug */, { verdict: 'FULL'|'PARTIAL'|'NONE'; keys: string[]; set: CoverageSet }>>;
type CoverageSet = 'spells' | 'monsterActions' | 'feats' | 'talents' | 'skills';
```
- Parse §4 of `gap-srd-al.md`/`gap-srd-mz.md` (`- Name (Lx) - VERDICT - KEYS`, `[mon]` → `monsterActions`, `[data]` marker ignored), §4 of `gap-grim.md` (grouped lines `STATUS | keys | fill` + `; `-separated names, SPELLS → spells, TALENTS → talents), §5a/5b/5c of `gap-homm.md` (`F`, `F*` → FULL, `P`, `N`; 5c feats are SRD → `srd-5.2` set `feats`; skills by `#N Name`).
- Match names → slugs against `data/templates/<key>/{spells,feats,skills}.json` by exact `name`, then case/space-insensitive. Print unmatched names; target 0 unmatched (fix by hand in the script's alias map).
- [ ] Write script, run `pnpm exec tsx scripts/srd/build-coverage-verdicts.ts`, check totals per set equal the report tables, commit both files.

### Task 2: coverage script + test

**Files:** Create `scripts/content/lib/classify.ts`, `scripts/content/lib/load.ts`, `scripts/content/lib/report.ts`, `scripts/content/ability-coverage.ts`, `lib/__tests__/ability-coverage-classify.test.ts` (vitest only includes `lib/**`, `systems/**`, `app/api/**`); modify `package.json` (`"content:coverage": "tsx --env-file-if-exists=.env.local --tsconfig tsconfig.scripts.json scripts/content/ability-coverage.ts"`).

**Consumes:** `VerdictFile` (Task 1).

**Produces:**
```ts
export type AutoClass = 'manual' | 'empty' | 'noteOnly' | 'markUnread' | 'flagUnread' | 'structured';
export interface CoverageRow { slug: string; name: string; set: CoverageSet; executionMode?: string;
  effects: { kind: string; markId?: string; key?: string }[];           // spellEffects + all ability effects, flattened (chooseOne/randomOf options included)
  readsMarks: string[]; hasAttribute: boolean; }                         // hasMark / perMark ids this row reads; Grim casting.magic.attribute
export function classifyRow(row: CoverageRow, markReaders: ReadonlySet<string>): AutoClass;
export function finalVerdict(auto: AutoClass, manual?: Verdict): Verdict | 'UNREVIEWED';
export const UNREAD_FLAG_KEYS: ReadonlySet<string>;
```
Rules (in order): `executionMode === 'manual'` → manual; no effects and not `hasAttribute` → empty; all effects `note` → noteOnly; every non-note effect is a `mark` whose id is not in `markReaders` (union of `readsMarks` over the whole loaded set) → markUnread; every non-note effect is a `flag` with key in `UNREAD_FLAG_KEYS` → flagUnread; else structured. `UNREAD_FLAG_KEYS`: build it by grepping each flag key of the flag schema for a runtime consumer outside schema/describe/editor/i18n; list with a one-line comment (expected small or empty).
`finalVerdict`: manual/empty/noteOnly/markUnread → NONE; flagUnread → min(PARTIAL, manual); structured → manual verdict, or `UNREVIEWED` if none (printed as its own column).
Loading: `--template <key>` reads packs (SRD spells: slug with two `_` = `monsterActions`, else `spells`; SRD/Grim `feats.json` → `feats`/`talents`; HOMM `skills.json`; units' `abilities` → set `units`, auto class only). `--campaign <id>` reads the same kinds via `prisma` from `@/lib/db` (read-only, `findMany` by `campaignId`), verdict key from `campaign.templateKey`. Report: per set FULL/PARTIAL/NONE/UNREVIEWED + auto-class counts + top 15 keys of non-FULL rows + stale verdict slugs; `--json` prints the same as JSON.
- [ ] Test (fixture of 6 rows, one per AutoClass, incl. a mark that IS read elsewhere → structured, and a Grim row with only `attribute` → structured; `finalVerdict` cases: noteOnly+FULL→NONE, structured+PARTIAL→PARTIAL, structured+none→UNREVIEWED).
- [ ] Implement, run `pnpm content:coverage --template srd-5.2` (and grim, homm); save outputs to `docs/superpowers/research/2026-11-28-content-gaps/coverage-before.md`. Commit.

### Task 3: SRD — zones, multi-target, choose-at-cast, point bugs

**Files:** `scripts/srd/overrides/spells.ts`, `spells-utility.ts`, maybe `lib/server/compendium-import/adapters/spell-patterns/*`; regenerated `data/templates/srd-5.2/*`; verdicts.json.
Rows: Moonbeam, Web, Stinking Cloud, Sleet Storm, Grease, Entangle, Black Tentacles, Blade Barrier, Wall of Ice/Thorns/Wind, Conjure Woodland Beings, Faithful Hound, Gust of Wind, Ice Storm (zone+cold), Earthquake (zone prone) → `template.zone`/`anchoredZone`/`summonInline.aura`; Protection from Energy, Resistance (only the choice part), Blindness/Deafness, Enlarge/Reduce, Enhance Ability → `chooseOne`; Mass Healing Word (area ally maxTargets 6), Mass Suggestion (area, `charm`); Mass Heal, Vitriolic Sphere (`onSuccess` half + dot), Ray of Enfeeblement (Con save), Nightmare, Hex/Hunter's Mark (`damageBonus.perMark` avg + mark read); Flame Strike/Meteor Swarm second damage; Dominate Person/Beast/Monster → `charm`; Animal Friendship/Charm Person/Hold Person creature-type filters; Acid Arrow dot; Barkskin `atLeast 17`; Haste speed ×2; Heal cleanse.
- [ ] Edit overrides, `pnpm srd:build`, inspect `git diff --stat data/templates/srd-5.2`, update verdicts.json for changed slugs, commit.

### Task 4: SRD — monster action riders + remaining «data bugs»

Same files as Task 3 (+ `scripts/srd/overrides/units.ts` / converter of monster actions if riders are generated there).
Rows: every monster row in §3 of both SRD reports (push Cold Gale/Repulsion Breath ≤30/Whirlwind, speed/AC riders: Freezing Burst, Noxious Miasma, Scorching Sands, Steam Breath, Ray of Frost; conditions: Paralyzing Tentacles, Luring Song, Cacophony; `dot.linkedToCondition`: Spores, Vortex, Whelm, Swallow ×5, Engulf ×2, Infernal Tail, Create Whirlwind; `escapeDc`: Quick Grapple, Vortex; vampire bites second damage + lifesteal; Constrict ×6 second damage), plus the remaining spell rows of §3 that the report marks expressible (Searing/Ensnaring/Shining Smite via `hitRider`, Sunburst/Sunbeam/Weird/Phantasmal Killer `saveEnds`, Silence, Shield, Warding Bond, Mind Blank, Slow, Vicious Mockery, Befuddlement, Gaseous Form, Freedom of Movement, Fire Shield thorns, Arcane Hand dice, Bestow Curse, Conjure Celestial, Goodberry, Geas, Contact Other Plane, Sequester, Protection from Poison, Power Word Stun saveEnds, Flesh to Stone, Divine Word tier).
- [ ] Edit, `pnpm srd:build`, update verdicts.json, commit. Rows needing engine work stay, with keys.

### Task 5: Grim

**Files:** `data/templates/grim-d100/spells.json`, `feats.json`, verdicts.json.
- 21 «Self …» spells with `targeting.kind: enemy` → `self` (find by description starting `Self`).
- `gap-grim.md` §3: y spells (Gloom Sight, Owl Eyes, Shrug It Off Boon, Quick Wits Boon, Short Step) and all p spells listed there (+ any other `p` in §4) → native with explicit cost/dice/targeting/resolution/spellEffects; y/p talents (Bitter Grudge ×3, Simmering Fury, Swift Stride, Telling Shot, Heavy Hitter, Reckless Rush, Dread Aspect, Deep Sight, Twilight Eyes) → abilities. Where a p row's riders are pure flavour (no combat mechanic), mark FULL; otherwise PARTIAL with keys.
- [ ] Edit, `pnpm template validate grim-d100`, update verdicts.json, commit.

### Task 6: HOMM5 + SRD feats

**Files:** `data/templates/heroes-homm/{spells,skills}.json`, `scripts/srd/overrides/feats.ts`, verdicts.json.
- Корені + `applyCondition immobilized`; Ляльковод/Шал `affectsHeroes: false` (description is canon); Магічний імунітет → `conditionImmunity` with the control list only (charmed, frightened, paralyzed, stunned, incapacitated, berserk-type keys present in the registry).
- Feats: Boon of Truesight → flag `sense truesight 60`; Boon of Spell Recall → `spellCast` (levels 1–4) + `chance 25` + `restoreSpellSlot` (PARTIAL: lowest slot); Overwhelming Strike → `hit` + `critical` + `dealDamage`; remove the 18 placeholder notes (text == feat name) and the duplicate Alert/Inspiring Leader note abilities.
- Dead skill fields: confirm `spellEnhancement*`/`spellEffectIncrease`/`spellTargetChange`/`spellAdditionalModifier` are absent from forms/types/pack JSON (`lib/__tests__/removed-spell-fields.test.ts` already guards code); strip them from `data/templates/heroes-homm/skills.json` if present. Prisma columns untouched.
- [ ] Edit, `pnpm srd:build` (feats), `pnpm template validate heroes-homm`, update verdicts.json, commit.

### Task 7 (controller): gates + docs

- [ ] `pnpm exec tsc --noEmit`; `pnpm exec eslint --fix` on changed `scripts/content`, `scripts/srd/overrides`, `lib/__tests__` files; `pnpm test:run` once.
- [ ] `pnpm content:coverage` per template → `coverage-after.md`; delta in `docs/STATUS.md`; `docs/architecture/abilities.md` only if behaviour changed (expected: a line about the metric script).
- [ ] Final Opus review of the branch diff; fix findings.
- [ ] Stop: template publish (`constructor:srd-template`, `constructor:grim-template`), merge, push — only after the owner's «так».
