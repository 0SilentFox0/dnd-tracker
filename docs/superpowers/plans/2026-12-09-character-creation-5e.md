# Створення персонажа 5e: план реалізації

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Кроки з чекбоксами. Виконавці — Sonnet; один фінальний Opus-рев'ю на всю гілку.

**Goal:** на кроці створення (чернетка гравця й DM-форма) дати кидки 4d6, saves за класом, зведений облік навичок із рівнями володіння та модифікаторами, і власні бекграунди для DM.

**Architecture:** чиста логіка в `lib/utils/characters/{generate,skills}`; хуки в `lib/hooks/characters`; компоненти лише рендерять. Рівень навички виводиться (`skillLedger`), ручне значення DM — число `0|0.5|1|2` у наявному JSON `characters.skills`. Правило «половинне володіння» повертає реєстр системи (d20), ядро не називає фічі.

**Tech Stack:** Next.js 16, React 19, TS strict, Zod, TanStack Query, next-intl, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-09-character-creation-5e-design.md` (читати перед задачею).

**Worktree:** `/Users/silentfox/Work/dnd-tracker-char-creation`, гілка `feat/character-creation-5e`. Без `git push`.

## Global Constraints

- Мова доків і i18n-ключів `uk`+`en` (`messages/{uk,en}/*.json`); в коді кирилиці нема (ESLint), нові коментарі англійською, мінімум (один рядок, лише «чому»).
- Імпорти `@/…`, не `../../`; хуки домену імпортуються з `index.ts` папки; query keys лише з `keys.ts`.
- Компоненти й `app/**` не імпортують `@/lib/api/*` і не викликають `fetch`.
- Ядро не називає систему/фічу (`=== 'dnd5e'`, «Jack of All Trades»): лише `ruleSystemOf(rules)`.
- Тести: `pnpm test:run <file>`/`pnpm test:related <files>`; повний `pnpm test:run` не запускати між задачами. Lint: `pnpm exec eslint --fix <touched files>`. Не запускати важкі процеси паралельно.
- Коміт після кожної задачі, закінчувати повідомлення рядком `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Reuse: перед новим кодом перевірити `lib/utils`, `lib/hooks`, `components/common|ui|hud` (список у spec).
- Контент Tasha's/Xanathar's у репозиторій не додавати.

## Review Focus

1. `skills` зі старим `true`/`false`/відсутнім ключем читається так само, як раніше (нормалізатор у кожному читачі).
2. Rolled: значення поза 3–18, не-цілі, масив не з кинутих — відхиляються; `NaN`/`null` не проходять.
3. Мультиклас: saves беруться лише з першого класу; зміна класу не стирає ручні saves.
4. Половинне ніколи не знижує володіння/експертизу; на скілі без джерел дає `floor(prof/2)`; при `prof` непарному округлення вниз.
5. Персонаж без класу/раси/бекграунда (порожні джерела) не ламає ledger; `skillChoices.count = 0` не показує «0 з 0».
6. Гравець у чернетці не бачить «Створити власний»; DM бачить, і створений бекграунд одразу обраний.

---

## Частина A: характеристики

### Task A1: метод `rolled` (чиста логіка, валідація)

**Files:** Modify `lib/utils/characters/generate/abilities.ts`; Test `lib/utils/characters/generate/__tests__/abilities-rolled.test.ts`; Modify схему чернетки (знайти `grep -rn "'pointBuy'" lib app --include="*.ts"` — Zod-enum методу й серверний виклик `validateAbilityScores`).

**Interfaces — Produces:**
```ts
export type AbilityMethod = 'standard' | 'pointBuy' | 'rolled';
export interface AbilityRoll { dice: [number, number, number, number]; total: number }
export function rollAbilityArray(rng: () => number): AbilityRoll[]; // 6 items, total = sum of 3 highest dice
export const ROLLED_MIN = 3; export const ROLLED_MAX = 18;
// validateAbilityScores(scores, 'rolled') => every value integer in [3,18]
```

- [ ] Тести: `rollAbilityArray` з детермінованим `rng` (послідовність → відомі dice/total); 6 елементів; кожен `total` ∈ [3,18]; найменший дайс відкинуто. `validateAbilityScores`: `rolled` приймає 3 і 18, відхиляє 2, 19, 10.5, `NaN`.
- [ ] Запустити — FAIL. Реалізувати (`rng` з `./rng`; кубик `Math.floor(rng()*6)+1`; для `rolled` у `validateAbilityScores` лише діапазон/цілість). Додати `'rolled'` у Zod-enum методу чернетки, якщо він там є.
- [ ] `pnpm test:run lib/utils/characters/generate` — PASS. Commit `feat(characters): rolled ability method`.

### Task A2: спільний хук і picker (кидки + розподіл)

**Files:** Create `lib/hooks/characters/useAbilityMethod.ts`, `components/characters/abilities/AbilityMethodPicker.tsx`; Modify `lib/hooks/characters/usePlayerDraftForm.ts` (винести `setScore`/`setMethod`/`scoreStatus`), `components/characters/player-draft/AbilityScoresPicker.tsx` (стає тонкою обгорткою або видаляється, імпорти оновити), `lib/hooks/characters/index.ts`; Test `lib/hooks/characters/__tests__/useAbilityMethod.test.tsx`, наявні тести `usePlayerDraftForm`/`AbilityScoresPicker` мають лишитись зеленими.

**Interfaces — Produces:**
```ts
interface UseAbilityMethodArgs {
  scores: AbilityScores; setScores: (next: Partial<AbilityScores>) => void;
  initialMethod?: AbilityMethod; priority?: readonly AbilityKey[] | null; // for recommendedScores on 'standard'
  validate?: boolean; // false for DM: status always valid
}
function useAbilityMethod(a: UseAbilityMethodArgs): {
  method: AbilityMethod; setMethod(m: AbilityMethod): void; setScore(k: AbilityKey, v: number): void;
  rolls: AbilityRoll[] | null; roll(): void; // fills `rolls`, does not touch scores until assigned
  status: { valid: boolean; spent?: number };
}
```
- Правило `rolled`: після `roll()` значення призначаються по порядку REST_ORDER за спаданням; `setScore` у режимі rolled міняє значення місцями з власником (як у standard), тож набір кинутих лишається незмінним. Перекидати можна без обмеження.
- Picker (`AbilityMethodPicker`): `HudChipTabs` із трьох методів; у `rolled` кнопка «Кинути» + анімація `useRollReveal` (наявна, Esc пропускає) + `SelectField` з кинутих значень; `standard`/`pointBuy` — поточна розмітка без змін.

- [ ] Тест хука: `roll()` дає 6 значень; після призначення набір у `scores` = набір `rolls[].total`; `setScore` міняє місцями (набір незмінний); `setMethod('pointBuy')` скидає все в 8; `validate:false` → `status.valid === true`.
- [ ] Винести логіку з `usePlayerDraftForm` у хук (поведінка standard/pointBuy 1:1), `usePlayerDraftForm` використовує `useAbilityMethod`.
- [ ] `pnpm test:related lib/hooks/characters/useAbilityMethod.ts lib/hooks/characters/usePlayerDraftForm.ts components/characters` — PASS. i18n-ключі `characters.draft.scores.{rolled,roll,rerolled}` в `messages/{uk,en}/characters.json`. Commit `feat(characters): shared ability method picker with 4d6 rolls`.

### Task A3: DM-форма використовує picker

**Files:** Modify `systems/d20/ui/stats/CharacterAbilityScores.tsx`; `scripts/shared/ui-layers.mjs` (додати `characters/abilities/AbilityMethodPicker` у `SYSTEM_UI_KIT`) і рядок у `docs/architecture/ui-layers.md`; Test `systems/d20/ui/stats/__tests__/CharacterAbilityScores.test.tsx`.

- [ ] Тест: DM-форма показує три методи; кидок і standard записують бали через `abilityScores.set`; ручне введення в `AbilityScoresGrid` лишається (вільні числа, без валідації).
- [ ] Підключити `useAbilityMethod({ validate: false, … })` + `AbilityMethodPicker` над `AbilityScoresGrid`; priority з класу, якщо є (`recommendedPriority`, як у `withRecommendedScores`).
- [ ] `pnpm test:related systems/d20/ui/stats lib/__tests__/ui-layers.test.ts` — PASS. Commit `feat(characters): ability methods in DM creation form`.

## Частина B: saves за класом

### Task B1: `classSaves` і форма

**Files:** Create `lib/utils/characters/classes/saves.ts`; Modify `components/characters/skills/CharacterSkillsSection.tsx`, `lib/utils/characters/form/bindings.ts` (дані `classSaves` у `skills` біндінгу), `lib/hooks/characters/useCharacterForm.ts`; Test `lib/utils/characters/classes/__tests__/saves.test.ts`, `components/characters/skills/__tests__/CharacterSkillsSection.test.tsx`.

**Interfaces — Produces:** `classSaves(classes: readonly Pick<ResolvedClassEntry,'class'>[] | readonly GameClassData[]): AbilityKey[]` — `savingThrows` першого класу (порядок ABILITY_KEYS), `[]` якщо класів нема.

- [ ] Тести: один клас → його saves; мультиклас → лише перший; порожній → `[]`. Компонент: клас-saves відмічені, `disabled`, підпис «від класу»; ручний save клікається й пишеться в `savingThrows`; зміна класу змінює відмічені, ручні лишаються.
- [ ] Реалізація: `checked = classSaves.includes(a) || data.savingThrows[a]`; клас-saves disabled. i18n `characters.form.sections.fromClass`.
- [ ] `pnpm test:related …` PASS. Commit `feat(characters): class saving throws preselected in form`.

## Частина C: навички

### Task C1: числовий рівень `skills` + нормалізація в усіх читачах

**Files:** Create `lib/utils/characters/skills/level.ts`; Modify типи `types/characters.ts` (`skills: Record<string, SkillLevel>` у `CharacterFormData` і `Character`), `lib/server/characters/core/{create,update}-character-schema.ts` (`z.record(z.string(), z.union([z.boolean(), z.literal(0), z.literal(0.5), z.literal(1), z.literal(2)]))`, нормалізація на вході), `lib/server/characters/operations/create.ts:198`, `lib/utils/characters/choices/walk.ts:302` (`skillFlags`), `lib/server/battles/participant/from-character/stats.ts:53`, `systems/d20/rules/sheet/block.ts`, `lib/utils/characters/character-form.ts`, `lib/hooks/characters/useCharacterForm.ts` (`toggleSkill` → `setSkillLevel`), `lib/server/demo/seed/heroes.ts` (типи), ще читачі, що знайде `grep -rn "\.skills\b\|skills:" lib systems --include="*.ts"` (імпорти/експорти героя). Test `lib/utils/characters/skills/__tests__/level.test.ts` + оновлення тестів читачів.

**Interfaces — Produces:**
```ts
export type SkillLevel = 0 | 0.5 | 1 | 2;
export function skillLevelOf(raw: unknown): SkillLevel | null; // true→1, false/undefined/invalid→null, 0.5|1|2→itself, 0→null
export function readSkillLevels(raw: unknown): Partial<Record<DndSkill, SkillLevel>>;
export const proficientSkills = (raw: unknown): DndSkill[]; // level>=1
```
- [ ] Тести `level.test.ts`: `true→1`, `false→null`, `0→null`, `0.5/1/2` без змін, `3`/`'x'`/`null`/масив → `null`/`{}`; `readSkillLevels` ігнорує невідомі ключі.
- [ ] Замінити всі `=== true` на `proficientSkills`/`readSkillLevels`; `d20SheetBlock`: `ручне 2` теж дає експертизу (`expertise = level===2 || choices.expertise`), `ручне 0.5` дає половинне (див. C2 для формули). Сервер на запис зберігає числа (старі `true` теж приймає).
- [ ] `pnpm test:related lib/utils/characters lib/server/characters lib/server/battles/participant systems/d20` — PASS. Commit `refactor(characters): numeric skill levels with legacy boolean read`.

### Task C2: правило половинного володіння

**Files:** Modify `types/classes.ts` (`GameClassData.halfProficiency?: boolean`), схему/форму класу (знайти `grep -rn "multiclassProficiencies" lib components --include="*.ts*"` — body-схема класу в `lib/server/content/resources/` і форма класу; додати чекбокс «Половинне володіння навичками»), `lib/utils/rules/systems/types.ts` (`sheet?: { blocks; halfProficiency?(classes: readonly ResolvedClassEntry[]): boolean }`), `systems/d20/index.ts`/`rules` (реалізація: `classes.some(e => e.class?.halfProficiency)`), SRD-дані Bard (`scripts/srd/…` знайти клас Bard і виставити `halfProficiency: true`); `messages/*/classes.json`. Test `systems/d20/rules/__tests__/half-proficiency.test.ts`.

- [ ] Тести: клас із прапором → `true`; без → `false`; порожній список → `false`; `ruleSystemOf` без `sheet.halfProficiency` (інша система) → ledger трактує як `false`.
- [ ] Реалізація й схема (прапор опційний, зворотно сумісний). Commit `feat(rules): half-proficiency hook and class flag`.

### Task C3: `skillLedger` і `skillBudget` (чисті)

**Files:** Create `lib/utils/characters/skills/ledger.ts`, `lib/utils/characters/skills/index.ts`; Test `lib/utils/characters/skills/__tests__/ledger.test.ts`.

**Interfaces — Produces:**
```ts
export type SkillSourceKind = 'background' | 'class' | 'race' | 'choice' | 'manual' | 'half';
export interface SkillSource { kind: SkillSourceKind; label?: string }
export interface SkillRow { skill: DndSkill; ability: AbilityKey; mod: number; level: SkillLevel; bonus: number; sources: SkillSource[] }
export interface SkillLedgerInput {
  scores: Record<AbilityKey, number>; proficiency: number;
  background: readonly DndSkill[]; classPicked: readonly DndSkill[]; racePicked: readonly DndSkill[];
  expertise: readonly DndSkill[]; manual: unknown; // raw `skills` JSON
  halfProficiency: boolean;
}
export function skillLedger(i: SkillLedgerInput): SkillRow[]; // one row per DND_SKILLS, in order
export interface SkillBudgetRow { source: 'background' | 'class' | 'race'; picked: number; allowed: number }
export function skillBudget(i: { background: readonly DndSkill[]; backgroundAllowed: number; classPicked: readonly DndSkill[]; classAllowed: number; racePicked: readonly DndSkill[]; raceAllowed: number }): SkillBudgetRow[]; // omits rows with allowed 0
```
- `level = max(1 if any of background/classPicked/racePicked/choice sources, 2 if expertise (only if ≥1), manual level, 0.5 if halfProficiency)`; `bonus = mod + floor(proficiency * level)` з `mod = getAbilityModifier(scores[ability])`, ability з `DND_SKILL_META`.

- [ ] Тести: мод наживо (змінити score → змінюється bonus); володіння+експертиза = `2×`; half без інших джерел = `floor(prof/2)` (prof 3 → 1; prof 2 → 1; prof 4 → 2); half + володіння = володіння; ручне 2 без джерел = експертиза; порожні джерела → усі `level 0`, `bonus = mod`; `expertise` без володіння не піднімає вище 1 (джерела-обмеження лишаються тест-кейсом: expertise-only → level 2 лише якщо є володіння з будь-якого джерела); `skillBudget` пропускає `allowed 0`.
- [ ] Реалізація, `pnpm test:run lib/utils/characters/skills` — PASS. Commit `feat(characters): skill ledger and budget`.

### Task C4: хук і UI-блок «Навички» (обидві форми)

**Files:** Create `lib/hooks/characters/useSkillLedger.ts` (збирає `SkillLedgerInput` із форми: scores, level→`proficiencyBonus` через `ruleSystemOf(rules).progression.proficiency`, клас(и), вибори, `halfProficiency`), `components/characters/skills/SkillsLedger.tsx`, `components/characters/skills/SkillLevelControl.tsx`; Modify `components/characters/skills/CharacterSkillsSection.tsx` (замінити перелік чекбоксів скілів на `SkillsLedger`; saves лишаються з B1), `components/characters/player-draft/PlayerDraftForm.tsx` (блок після виборів, лише читання, без ручної правки); Test `lib/hooks/characters/__tests__/useSkillLedger.test.tsx`, `components/characters/skills/__tests__/SkillsLedger.test.tsx`.

- Рядок: `{назва} · {АББР} {+mod} · {рівень}` + бейджі джерел; заголовок бюджету «Обрано N з M» по джерелах з `skillBudget` (`allowed` з `skillChoices.count`/`resolveChoiceCount`, background = довжина `skillProficiencies`, раса — з виборів раси або 0). Для DM клік на рівні циклічно ставить ручне `0.5→1→2→(видалити ключ)`; для гравця read-only.
- [ ] Тести: рядок «Перцепція · МУД +3 · володіння» при `wisdom 14, prof 2, background має perception`; оновлюється при зміні `wisdom`; DM змінює рівень → `skills.perception === 2` у formData; гравець не бачить контролів; `allowed 0` не показує джерело.
- [ ] i18n `characters.skills.{budget,level.0|half|1|2,source.*}`, `gameTerms` існуючі. `pnpm test:related …` PASS. Commit `feat(characters): skills ledger block in creation forms`.

## Частина D: бекграунди

### Task D1: «Створити власний» (лише DM)

**Files:** Create `components/choices/picker/CustomBackgroundDialog.tsx`, `lib/hooks/backgrounds/useCreateBackgroundForm.ts` (на `useCreateBackground` + стан як `useBackgroundForm`, але без навігації: `onCreated(background)`); Modify `components/choices/picker/BackgroundPicker.tsx` (пропси `canCreate?: boolean`, `onCreate?`/кнопка, порожній стан із підказкою про імпорт і посиланням на сторінку імпорту), `components/choices/picker/ChoiceWizard.tsx` та місця, що рендерять `BackgroundPicker` (передати `canCreate = isDM`, `campaignId`); Test `components/choices/picker/__tests__/BackgroundPicker.test.tsx`, `lib/hooks/backgrounds/__tests__/useCreateBackgroundForm.test.tsx`.

- Діалог — `components/common/dialogs/FormDialog` (reuse) з наявним `BackgroundForm` полями; після створення кеш `backgroundKeys.list` оновлюється (invalidate у `useCreateBackground`) і `onChange(newId)`.
- [ ] Тести: `canCreate=false` — кнопки нема; `true` — є; після `onCreated` викликається `onChange(id)`; порожній список показує підказку імпорту; гравець (canCreate false) підказку бачить без кнопки створення.
- [ ] Commit `feat(choices): DM can create a custom background from the picker`.

### Task D2: покриття імпорту бекграундів

**Files:** Read `lib/server/compendium-import/adapters/characters.ts` та `lib/utils/content/import/kinds.ts`; Test додати кейс у `lib/server/compendium-import/__tests__/` (знайти наявний тест адаптера характерів).

- [ ] Написати тест: фікстура бекграунда зі своїми навичками/інструментами/origin feat → адаптер повертає `skillProficiencies`, `toolProficiencies`, `originFeatId` (або діагностику, якщо feat не знайдено). Якщо проходить — задача завершена без змін коду; якщо ні — виправити адаптер мінімально.
- [ ] Commit `test(import): background fields coverage`.

## Частина E: завершення

### Task E1: i18n, whats-new, доки, перевірка

**Files:** `lib/onboarding/whats-new.ts` + `whatsNew.characterCreation5e` у `messages/{uk,en}/whatsNew.json`; `docs/architecture/characters.md` (розділ «Створення 5e»: rolled, class saves, ledger, числові `skills`, власний бекграунд), `docs/architecture/rule-systems.md` (`sheet.halfProficiency`), `docs/STATUS.md`; Test: наявні i18n-тести ключів.

- [ ] Додати запис і ключі; `pnpm test:related` по i18n; `pnpm exec eslint` на торкнутих файлах; `pnpm cycles`.
- [ ] Один повний `pnpm test:run` (перевіряє ratchets); `pnpm exec tsc --noEmit`.
- [ ] `/simplify` по diff гілки (1–2 агенти).
- [ ] Жива перевірка на dev-стенді в браузері (через Sonnet-субагента): DM — створити героя (кидки, saves клас-прапор, ledger з ручним рівнем, власний бекграунд); гравець — чернетка (кидки, ledger read-only, немає «Створити власний»); перевірити лист героя (бонуси скілів збігаються з ledger). Якщо стенд недоступний, прямо сказати.
- [ ] Один фінальний Opus-рев'ю гілки. Merge у локальний `main` у окремому worktree; `git push` лише за явним «так».
- [ ] Commit `docs: character creation 5e architecture and status`.
