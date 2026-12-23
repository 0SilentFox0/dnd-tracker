# Квіз створення персонажа — етап 1: каркас + d20/HOMM для DM

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax. Implementers — Sonnet; один фінальний рев'ю — Opus (CLAUDE.md, «Model per role»). Агенти не запускають повний `test:run`; лише `pnpm test:run <file>` / `pnpm test:related`.

**Goal:** Замінити 4 таби форми `NewCharacterForm` (DM) квізом: степпер, нумеровані питання, плитки, жива картка героя справа, режими Quick/Advanced, Back/Continue; каркас системо-нейтральний.

**Architecture:** Чиста логіка кроків/питань у `lib/utils/characters/quiz/`, хук `useCharacterQuiz` у `lib/hooks/characters/`, UI-примітиви в новій L3-теці `components/quiz/`, композиція `CharacterQuizForm` над наявним `useCharacterForm` (серверні контракти не змінюються). Типовий квіз будується зі `statColumnsOf(system)`, ядро не називає систем.

**Tech Stack:** Next 16, React 19, next-intl, Vitest (+happy-dom), TanStack Query, TS strict.

**Spec:** `docs/archive/superpowers/specs/2026-12-22-character-quiz-design.md`

## Поза цим планом (окремі плани далі)

Етап 2 — гравець (`PlayerDraftForm`, крок «Історія», `draft-tabs`→кроки). Етап 3 — дашборд «Вибір» (плитки категорій, `DetailPanel`, ключові фічі картки; закрити відкриті питання 1–3 спеки). Етап 4 — WFRP на каркас (+ додати примітиви до `SYSTEM_UI_KIT`) і `whats-new`, докс, STATUS. Етап 1 лишає `CharacterChoicesTab` у кроці «Вибір» як є (без рестайлу).

## Global Constraints

- Тексти лише через i18n (`uk` і `en`), без кирилиці в коді; нові коментарі лише англійською й лише за потреби.
- Шари UI (`docs/architecture/ui-layers.md`): `components/quiz` — L3 (імпортує `ui`, `hud`, `common`, інші домени); `lib/**` не імпортує `components/**`; ядро не називає систем (`=== "wfrp"`, `kind` — заборонено).
- Компоненти не імпортують `@/lib/api/*` і не викликають `fetch`; завантаження й логіка — у хуках.
- Імпорт тільки через `@/…`; хуки з барелів (`@/lib/hooks/characters`); типи — `@/types/<domain>`.
- Egress: жодних нових запитів у формі; портрети й списки з вже існуючих хуків (`useRaces`, `useClassMode`, `useDraftPortraits`).
- Нова i18n-теки: неймспейс додається у route-scopes з бюджетами (`docs/architecture/i18n.md`), тест ключів `messages/*/keys.test.ts` має проходити.
- Серверні схеми/міграції не чіпаємо.
- Перед кожним комітом: `pnpm exec eslint --fix <touched files>`; коміти англійською, з рядком `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Reuse (не писати заново): `useCharacterForm`, `useChoiceRefs`, `useSkillLedger`, `useRaces`, `useClassMode`, `statColumnsOf`, `AbilityMethodPicker`/`CharacterAbilitiesSection`, `CharacterBasicInfo`, `CharacterSkillsSection`, `CharacterChoicesTab`, `SystemFormFields`, `HudChipTabs`/`HudTabs`, наявний localStorage-хук у `lib/hooks/common` (знайти grep-ом `localStorage` перед написанням власного).

## Review Focus

1. Обов'язкове питання, приховане режимом/роллю, не блокує «Створити» (Task 1, тест `missingRequired`).
2. Кампанія без рас/класів: крок не падає, «Створити» заблоковано з причиною (Task 5, DOM-тест).
3. Зміна класу після ручних правок балів не перезаписує їх (Task 5, регресійний тест; логіка вже в `useCharacterForm`).
4. Перемикання Quick→Advanced→Quick зберігає введене; якщо поточний крок зник — перехід до найближчого видимого (Task 2).
5. `localStorage` недоступний/кидає — дефолт Quick без помилки (Task 2).
6. Система без рас/класів (HOMM: archetype) — немає порожніх кроків і плиток (Task 1 + Task 5).

---

## File Structure

| Файл | Відповідальність |
|---|---|
| `types/quiz.ts` | `QuizDef`, `QuizStep`, `QuizQuestion`, `QuizMode`, `QuizRole`, `QuizContext`, `HeroPreview` |
| `lib/utils/characters/quiz/steps.ts` | `visibleQuestions`, `visibleSteps`, `missingRequired`, `stepProgress` |
| `lib/utils/characters/quiz/preview.ts` | `buildHeroPreview` |
| `lib/utils/characters/quiz/default-quiz.ts` | `buildDefaultQuiz(caps)` — d20/HOMM типовий квіз зі stat-columns |
| `lib/hooks/characters/useCharacterQuiz.ts` | навігація, режим, прогрес |
| `components/quiz/*` | `QuizShell`, `QuizStepper`, `QuizQuestion`, `NameQuestion`, `TileQuestion`, `SelectQuestion`, `HeroPreviewCard`, `quiz.css` |
| `components/characters/quiz/CharacterQuizForm.tsx` | композиція для DM: форма + def + питання |
| `messages/{uk,en}/characterQuiz.json` | тексти |
| `lib/i18n/route-scopes.ts` | неймспейс для `[id]/dm/characters/new` |
| `app/(app)/campaigns/[id]/dm/characters/new/page.tsx` | підміна `NewCharacterForm` на квіз |

---

### Task 1: Типи й чиста логіка кроків

**Files:**
- Create: `types/quiz.ts`, `lib/utils/characters/quiz/steps.ts`, `lib/utils/characters/quiz/default-quiz.ts`
- Test: `lib/utils/characters/quiz/__tests__/steps.test.ts`, `…/default-quiz.test.ts`

**Interfaces:**
- Produces:

```ts
// types/quiz.ts
export type QuizMode = 'quick' | 'advanced';
export type QuizRole = 'dm' | 'player';
export type QuizKind = 'name'|'tiles'|'select'|'abilities'|'skills'|'choices'|'custom';
export interface QuizContext<V> { mode: QuizMode; role: QuizRole; values: V }
export interface QuizQuestion<V> {
  id: string; titleKey: string; hintKey?: string; kind: QuizKind;
  advanced?: boolean; dmOnly?: boolean;
  required?: boolean; isFilled?: (v: V) => boolean;
  visible?: (ctx: QuizContext<V>) => boolean;
}
export interface QuizStep<V> { id: string; titleKey: string; questions: QuizQuestion<V>[] }
export interface QuizDef<V> { steps: QuizStep<V>[] }
// steps.ts
visibleQuestions<V>(step, ctx): QuizQuestion<V>[]
visibleSteps<V>(def, ctx): QuizStep<V>[]
missingRequired<V>(def, ctx): { stepId: string; questionId: string }[]
stepProgress<V>(step, ctx): { filled: number; total: number }
// default-quiz.ts
interface QuizCaps { lineage: boolean; classes: boolean; archetype: boolean; alignments: boolean }
buildDefaultQuiz(caps: QuizCaps): QuizDef<CharacterFormData>
```

Рішення: `QuizQuestion` не містить React-компонентів — вони зіставляються за `id` у композиції (`CharacterQuizForm`), тож типи й логіка лишаються чистими. `isFilled` відсутній → питання вважається заповненим. `required` без `isFilled` — помилка типів не потрібна, просто не блокує.

Типовий квіз (`id` стабільні, `titleKey` у `characterQuiz.json`): кроки `basics` (`name` required; `race` tiles required якщо `caps.lineage`; `class` tiles required якщо `caps.classes`; `archetype` select якщо `caps.archetype`; `background` select; `details` custom advanced — решта полів `CharacterBasicInfo`, DM-поля `dmOnly`), `combat` (`combatFields` custom advanced), `abilities` (`scores` abilities required; `skills` custom advanced), `choices` (`choices` custom).

- [ ] **Step 1: Failing tests** (`steps.test.ts`)

```ts
const def: QuizDef<{ n: string }> = { steps: [
  { id: 'a', titleKey: 'a', questions: [
    { id: 'q1', titleKey: 'q1', kind: 'name', required: true, isFilled: v => !!v.n },
    { id: 'q2', titleKey: 'q2', kind: 'custom', advanced: true, required: true, isFilled: () => false },
  ]},
  { id: 'b', titleKey: 'b', questions: [
    { id: 'q3', titleKey: 'q3', kind: 'custom', dmOnly: true },
  ]},
]};
const ctx = (over = {}) => ({ mode: 'quick', role: 'dm', values: { n: '' }, ...over }) as const;

it('hides advanced questions in quick mode', () =>
  expect(visibleQuestions(def.steps[0], ctx()).map(q => q.id)).toEqual(['q1']));
it('hides dmOnly for player and drops the empty step', () =>
  expect(visibleSteps(def, ctx({ role: 'player' })).map(s => s.id)).toEqual(['a']));
it('hidden required question does not block (Review Focus 1)', () =>
  expect(missingRequired(def, ctx({ values: { n: 'X' } }))).toEqual([]));
it('advanced exposes the hidden required one, in step order', () =>
  expect(missingRequired(def, ctx({ mode: 'advanced', values: { n: '' } }))
    .map(m => m.questionId)).toEqual(['q1', 'q2']));
it('stepProgress counts only visible questions', () =>
  expect(stepProgress(def.steps[0], ctx())).toEqual({ filled: 0, total: 1 }));
```

`default-quiz.test.ts`: `buildDefaultQuiz({lineage:false,classes:false,archetype:true,alignments:false})` не містить питань `race`/`class`, містить `archetype`; жоден видимий крок не порожній (`visibleSteps` у quick/advanced × dm/player); з усіма caps — є `race`, `class`, `alignment` (advanced).

- [ ] **Step 2:** `pnpm test:run lib/utils/characters/quiz` → FAIL (модулів нема).
- [ ] **Step 3:** Реалізувати `types/quiz.ts`, `steps.ts`, `default-quiz.ts` за підписами вище.
- [ ] **Step 4:** `pnpm test:run lib/utils/characters/quiz` → PASS.
- [ ] **Step 5:** eslint по файлах; commit `feat(quiz): quiz types and pure step logic`.

---

### Task 2: Хук `useCharacterQuiz`

**Files:**
- Create: `lib/hooks/characters/useCharacterQuiz.ts`; додати експорт у `lib/hooks/characters/index.ts`
- Test: `lib/hooks/characters/__tests__/useCharacterQuiz.test.tsx`

**Interfaces:**
- Consumes: `QuizDef`, `visibleSteps`, `missingRequired`, `stepProgress` (Task 1).
- Produces:

```ts
interface UseCharacterQuizInput<V> { def: QuizDef<V>; values: V; role: QuizRole; storageKey: string }
useCharacterQuiz<V>(i): {
  mode: QuizMode; setMode(m: QuizMode): void;
  steps: QuizStep<V>[]; stepIndex: number; step: QuizStep<V>;
  goTo(id: string): void; next(): void; back(): void;
  isFirst: boolean; isLast: boolean;
  missing: { stepId: string; questionId: string }[]; canCreate: boolean;
  progress: Record<string, { filled: number; total: number }>;
  goToFirstMissing(): void;
}
```

Рішення: стан — `currentId` (id кроку), а не індекс, щоб перемикання режиму не зсувало крок; якщо `currentId` зник із `steps` — береться найближчий **наступний** видимий, інакше останній. Режим читається з `localStorage[storageKey]` у `try/catch`, запис теж; невалідне значення → `quick`. Знайти й використати наявний localStorage-хук у `lib/hooks/common`, якщо підходить.

- [ ] **Step 1: Failing tests** (`renderHook`): дефолт `quick`; `setMode('advanced')` додає крок/питання й `steps` довшає; перемикання назад при поточному кроці, що зник, переходить до наступного видимого (Review Focus 4); `next/back` не виходять за межі й **не** вимагають заповнених полів; `canCreate` = `missing.length===0`; `goToFirstMissing` ставить `step` у крок першої відсутньої; `localStorage.getItem` що кидає → `mode==='quick'` без винятку (`vi.spyOn(Storage.prototype,'getItem').mockImplementation(()=>{throw new Error()})`) (Review Focus 5). Файл починається з `// @vitest-environment happy-dom`.
- [ ] **Step 2:** `pnpm test:run lib/hooks/characters/__tests__/useCharacterQuiz.test.tsx` → FAIL.
- [ ] **Step 3:** Реалізувати хук.
- [ ] **Step 4:** тест → PASS.
- [ ] **Step 5:** eslint; commit `feat(quiz): useCharacterQuiz navigation and mode`.

---

### Task 3: Картка героя (чиста логіка) і i18n

**Files:**
- Create: `lib/utils/characters/quiz/preview.ts`, `messages/uk/characterQuiz.json`, `messages/en/characterQuiz.json`
- Modify: `lib/i18n/route-scopes.ts` (рядок `'[id]/dm/characters/new': []` → додати `'characterQuiz'`, перевірити бюджети/тести з `docs/architecture/i18n.md`), `lib/i18n/config.ts` (реєстр неймспейсів — за зразком наявних)
- Test: `lib/utils/characters/quiz/__tests__/preview.test.ts`, наявні `messages/keys.test.ts`, тести route-scopes

**Interfaces:**
- Produces:

```ts
interface HeroPreview {
  name: string; race: string; className: string; background: string;
  scores: { key: AbilityKey; value: number; mod: number }[];
}
buildHeroPreview(data: CharacterFormData, opts: { classNames: Record<string, string> }): HeroPreview
```

`mod` — через наявну `getAbilityModifier` (знайти grep-ом в `lib/utils`). Назва класу: перший `classes[].classId` → `classNames`, інакше `basicInfo.class`. Порожні рядки лишаються порожніми (UI показує плейсхолдер). Ключові фічі — Етап 3, тут їх нема (YAGNI).

Ключі `characterQuiz.json` (uk+en, однаковий набір): `title`, `subtitle`, `mode.quick`, `mode.advanced`, `step.{basics,combat,abilities,choices}`, `q.{name,race,class,archetype,background,details,combatFields,scores,skills,choices}.title|hint`, `generateName`, `more`, `back`, `continue`, `create`, `quickHint`, `missing.{race,class,name,scores}`, `preview.{empty,edit}`.

- [ ] **Step 1: Failing test** `preview.test.ts`: бали 16/14/10 → `mod` 3/2/0; порожня форма → порожні рядки та 6 балів; клас береться з `classNames` за `classId`.
- [ ] **Step 2:** FAIL. **Step 3:** реалізація + json + route-scopes. **Step 4:** `pnpm test:run lib/utils/characters/quiz messages lib/i18n` → PASS.
- [ ] **Step 5:** commit `feat(quiz): hero preview logic and i18n namespace`.

---

### Task 4: UI-примітиви `components/quiz`

**Files:**
- Create: `components/quiz/{QuizShell,QuizStepper,QuizQuestion,NameQuestion,TileQuestion,SelectQuestion,HeroPreviewCard}.tsx`, `components/quiz/quiz.css`, `components/quiz/index.ts` (лише якщо в repo є аналоги barrel у `components/*`; інакше прямі імпорти)
- Modify: `scripts/shared/ui-layers.mjs` (зареєструвати `components/quiz` як L3-домен за зразком `components/characters`)
- Test: `components/quiz/__tests__/*.test.tsx` (`// @vitest-environment happy-dom`), `lib/__tests__/ui-layers.test.ts`

**Interfaces (props, усі без знання систем):**

```ts
QuizShell: { header: ReactNode; stepper: ReactNode; preview: ReactNode; footer: ReactNode; children: ReactNode }
QuizStepper: { steps: { id: string; label: string; done: boolean }[]; currentId: string; onSelect(id: string): void }
QuizQuestion: { index: number; title: string; hint?: string; invalid?: boolean; children: ReactNode }
NameQuestion: { value: string; onChange(v: string): void; onGenerate?: () => void; labels: { placeholder: string; generate: string } }
interface Tile { id: string; label: string; image?: string; icon?: string; summary?: string }
TileQuestion: { tiles: Tile[]; value: string | null; onPick(id: string): void; moreLabel?: string; onMore?: () => void; emptyLabel: string }
SelectQuestion: { options: { id: string; label: string; image?: string }[]; value: string; onChange(id: string): void; description?: string; placeholder: string }
HeroPreviewCard: { preview: HeroPreview; portrait?: string; placeholders: { name: string; empty: string }; onEdit?: () => void }
```

Рішення: орнаментні рамки (кутові вузлики, свічення вибраного, фон-градієнт «сутінки») — CSS + inline SVG у `quiz.css`, без растрів; кольори лише з токенів, обидві теми; зображення тільки через `next/image`. Розкладка: сітка `minmax(0,1fr) 320px`, картка липка (`position: sticky`); `<1024px` картка згортається в смужку над контентом (портрет, ім'я, 6 характеристик). Плитки: `role="radio"` у `role="radiogroup"`, стрілки/Enter, видимий focus ring; `emptyLabel` коли `tiles.length===0` (Review Focus 2). Крок без вибору не ламає розкладку.

- [ ] **Step 1: Failing tests:** `TileQuestion` — клік/Enter викликають `onPick`, вибрана плитка має `aria-checked=true`, порожній список рендерить `emptyLabel`; `QuizStepper` — `onSelect` по кліку, поточний `aria-current="step"`, `done` показує галочку; `NameQuestion` — кнопка «generate» лише коли є `onGenerate`; `HeroPreviewCard` — порожнє ім'я показує плейсхолдер, 6 характеристик з модифікаторами.
- [ ] **Step 2:** `pnpm test:run components/quiz` → FAIL.
- [ ] **Step 3:** Реалізувати компоненти й CSS; зареєструвати шар; `pnpm test:run lib/__tests__/ui-layers.test.ts`.
- [ ] **Step 4:** тести → PASS.
- [ ] **Step 5:** eslint; commit `feat(quiz): quiz shell and question primitives`.

---

### Task 5: `CharacterQuizForm` для DM і підміна сторінки

**Files:**
- Create: `components/characters/quiz/CharacterQuizForm.tsx` (+ за потреби `QuizCombatQuestion.tsx`, `QuizSkillsQuestion.tsx`, `QuizDetailsQuestion.tsx` — обгортки наявних секцій)
- Modify: `app/(app)/campaigns/[id]/dm/characters/new/page.tsx` (`NewCharacterForm` → `CharacterQuizForm`, ті ж пропси), `components/characters/skeleton/CharacterFormSkeleton.tsx` (під нову розкладку, якщо імпортує старі таби), `components/characters/basic/CharacterBasicInfo.tsx` (додати `hide`-ключі `name`/`lineage`/`class`, щоб «details» не дублювало питання квізу)
- Delete (після зеленого прогону): `components/characters/NewCharacterForm.tsx`, `components/characters/character-form-tabs.ts`, `components/characters/__tests__/NewCharacterForm.test.tsx`; видалити `CHARACTER_FORM_TAB`, якщо більше ніде не використовується (grep)
- Test: `components/characters/quiz/__tests__/CharacterQuizForm.test.tsx` (перенести сценарії зі старого `NewCharacterForm.test.tsx`)

**Interfaces:**
- Consumes: `useCharacterForm`, `useCreateCharacter`, `useChoiceRefs`, `useRaces`, `useClassMode`, `useCampaignSystem`, `systemUiOf`, `statColumnsOf`, `buildDefaultQuiz`, `useCharacterQuiz`, `buildHeroPreview`, примітиви Task 4.
- Produces: `CharacterQuizForm({ campaignId, characterType, systemKey })` — той самий контракт, що мав `NewCharacterForm`.

Рішення:
- Логіка сабміту (`create.mutateAsync`, `pruneFormChoices`, `kitSkipped`/`openSpells` повідомлення, редирект на `/dm/characters?type=…`) **переноситься без змін** зі старого файлу.
- Мапінг питань на компоненти — таблиця `id → render` усередині форми: `name`→`NameQuestion`, `race`/`class`→`TileQuestion` (плитки з `races[]`/`classMode.classes`, `image` = `icon`), `archetype`/`background`→`SelectQuestion`, `scores`→`CharacterAbilitiesSection`, решта `custom` — вміст відповідних старих табів (combat→слот `Ui`, skills→`CharacterSkillsSection`, choices→`CharacterChoicesTab`, details→`CharacterBasicInfo`).
- Caps: `{ lineage: system.lineage, classes: hasClasses, archetype: statColumnsOf(system).has('archetype'), alignments: !!system.identity.alignments }`.
- Кнопка «Створити»: `canCreate` → submit; інакше `goToFirstMissing()` і підсвітка `invalid` питання; помилки сервера й `error` форми показуються над футером.
- `HeroPreviewCard` отримує `buildHeroPreview(formData, { classNames })` на кожен рендер (чиста, без запитів).

- [ ] **Step 1: Failing tests:** (a) quick: заповнити ім'я, раса, клас → «Створити» активна, клік викликає `POST` (мок `useCreateCharacter`); (b) без імені «Створити» веде до кроку «Основи» й питання `name` має `aria-invalid`; (c) кампанія без рас → `emptyLabel` у питанні раси, «Створити» заблоковано, без винятку (Review Focus 2); (d) вибір класу ставить рекомендовані бали; ручна зміна бала, потім інший клас — бал не перезаписується (Review Focus 3); (e) система без `lineage`/`classes` (HOMM-мок) — немає плиток рас/класів і немає порожніх кроків у степпері (Review Focus 6); (f) Advanced показує `details` і DM-поля, Quick — ні, введене ім'я зберігається при перемиканні.
- [ ] **Step 2:** `pnpm test:run components/characters/quiz` → FAIL.
- [ ] **Step 3:** Реалізувати форму; підмінити сторінку.
- [ ] **Step 4:** `pnpm test:run components/characters components/quiz lib/hooks/characters lib/utils/characters/quiz` → PASS; `pnpm test:related components/characters/quiz/CharacterQuizForm.tsx`; `pnpm cycles`; `pnpm exec tsc --noEmit -p .` (або наявний `pnpm typecheck`).
- [ ] **Step 5:** Видалити старі файли, `pnpm exec eslint --fix` по зміненому; commit `feat(quiz): DM character creation as a quiz`.

---

### Task 6: Живий прогін і документи (Sonnet, окремий субагент)

- [ ] **Step 1:** Запустити `pnpm build && pnpm start` (не dev; правило memory «next start, not dev»), підняти локальну БД за `docs/STATUS.md`/memory `project-infra`.
- [ ] **Step 2:** У браузері (Chrome-інструменти; DM-акаунт із `reference-test-accounts`, тестова кампанія 5e) пройти: Quick створення героя (ім'я, раса, клас, бекграунд → «Створити» → герой у `/dm/characters`); Advanced (вільні бали, навички, DM-поля); кампанія HOMM (archetype, без плиток); вузьке вікно (картка згортається); тема світла/темна. Скріншоти порівняти з референсом `~/Downloads/Dark Fantasy Character Creator UI.png` (картка справа).
- [ ] **Step 3:** Видалити створених тестових героїв. Звіт: що пройдено, що ні; без live-підтвердження етап не «готовий».
- [ ] **Step 4:** Оновити `docs/architecture/characters.md` (розділ про створення DM → квіз, `creationQuiz` ще не в `SystemUi` — додається на етапі 4), `docs/STATUS.md`; commit `docs: character quiz stage 1`.
- [ ] **Step 5:** Один фінальний Opus-рев'ю всієї гілки; повний `pnpm test:run` один раз перед мерджем; `git push` гілки — лише після питання про preview (правило CLAUDE.md).
