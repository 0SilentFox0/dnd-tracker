# Квіз створення героя, етап 4 (WFRP) — план

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (або superpowers:subagent-driven-development), задача за задачею; кроки — чекбокси.

**Goal:** майстер WFRP працює у спільному каркасі квізу: шість вільних кроків, кожен в один екран.

**Architecture:** `WfrpDraftForm` лишається у слоті `SystemUi.DraftForm`; усередині `useWfrpDraftForm` (стан, кидки, відправка) + `useCharacterQuiz` з описом `buildWfrpQuiz` + `QuizShell`. Нейтральні частини квізу переїжджають у `components/quiz/` і входять у `SYSTEM_UI_KIT`.

**Tech Stack:** Next.js 16, React 19, TypeScript, TanStack Query, next-intl, Vitest + happy-dom.

**Spec:** `docs/superpowers/specs/2026-12-22-character-quiz-design.md`, розділ 4. Макет: `docs/superpowers/specs/assets/wfrp-quiz/` (`stats.webp`, `career.webp`, код `mockup.tsx.txt`, розміри `mockup.css.txt`; код макета — зразок вигляду, не для копіювання).

## Global Constraints

- Кидки (`rules/creation/roll.ts`), `planDraft`, `canon.ts`, схеми, маршрути, БД **не змінюються**.
- ≥768px: крок в один екран без прокрутки сторінки; прокручуються лише списки в панелях. Телефон може прокручуватись.
- Стиль: невибрані рамки `--quiz-edge`, золота лише вибрана; без галочок на плитках, без сторінок усередині кроку. Розміри через `--u`.
- Компоненти не викликають `fetch`/`@/lib/api`; логіка в хуках і чистих функціях.
- Без кирилиці в коді й коментарях; тексти в `messages/{uk,en}`. Коментарі лише для неочевидного.
- Core не називає системи; `systems/wfrp/ui` бере з core тільки дозволене в `ui-layers.mjs`.
- Тести: лише файли, названі в задачі. Повний `pnpm test:run` один раз, у задачі 5. Два важкі процеси паралельно не запускати.
- Коміти локальні; без push, merge і preview.

## Review Focus

1. Користувач прибрав ціль, яку додав квіз, і тисне «Створити»: ціль **не** повертається (задача 2).
2. Клік по вже вибраному (в т.ч. стартовому) виду після кидків: нічого не скидається й не перепитується (задача 2).
3. Кар'єри ще нема: «Навички» й «Таланти» не позначені готовими, хоча планувальник зупинився на `CAREER_UNKNOWN` і їхніх помилок не повернув (задача 2).
4. Бонус 6 розподілено у «Кидку», далі «Кидок і перестановка» (ліміт 3): видно «6 / 3», мінус працює, крок не готовий (задача 3).
5. «Створити» під час анімації кидка або подвійний клік: один запит, не більше (задача 4).

## Файли

| Файл | Доля |
|---|---|
| `components/quiz/{QuizHeader,QuizFooter,QuizPortraitDialog}.tsx`, `components/quiz/board/{BoardPanel,BoardSection,BoardEmpty}.tsx` | `git mv` з `components/characters/quiz/…` |
| `components/quiz/HeroPreviewCard.tsx`, `types/quiz.ts` | довільні характеристики |
| `systems/wfrp/rules/creation/quiz.ts` | новий: `buildWfrpQuiz`, `wfrpFilled`, `questionOfError` |
| `systems/wfrp/rules/creation/story/resolve.ts` | новий: `resolveStoryIdentity` |
| `systems/wfrp/hooks/{useWfrpDraftForm,useWfrpDraftModel,useWfrpDraftPicks,useWfrpIdentityDraft,draft-form-helpers,draft-form-view}.ts` | навігація через квіз |
| `systems/wfrp/ui/creation/quiz/*` | новий: екрани, картка героя, `wfrp-quiz.css` |
| `systems/wfrp/ui/creation/WfrpDraftForm.tsx` | складання |
| `systems/wfrp/ui/creation/{SpeciesStep,CareerStep,StatsStep,StatRow,TalentsStep,StoryStep,IdentityStep,CanonPanels,WizardActions}.tsx` | видалити; `IdentityGoals` лишається |

---

### Task 0: гілка

- [ ] `git status --short`. Правки в `global.d.ts` і `components/world/__tests__/world-intl.test.tsx` (лише порядок імпортів) прибирати тільки зі згоди власника. `public/scenario/*` збігається з файлами в `main`.
- [ ] `git switch feat/character-quiz-wfrp`; `git log --oneline main..` показує лише коміти документів. Якщо `main` пішов уперед — `git merge main`.

### Task 1: спільні частини квізу для систем

**Produces:**
```ts
// types/quiz.ts
interface HeroPreview<K extends string = AbilityKey> { /* як є */ scores: { key: K; value: number; mod?: number }[] }
// HeroPreviewCard<K extends string = AbilityKey>: abilityLabel: (key: K) => string; без mod рядок модифікатора не малюється;
// scores.length > 6 -> data-many на .quiz-scores (5 колонок)
// components/quiz/QuizFooter
interface QuizNav { isFirst: boolean; isLast: boolean; canCreate: boolean; back(): void; next(): void }
interface QuizFooterProps { nav: QuizNav; missing: string; revealed: boolean; error?; notice?; action: QuizFooterAction; cancelHref: string; extras? }
```

Рішення: `missing` — готовий текст від форми (d20 збирає його з `characterQuiz.missing.*` маленькою функцією `missingText(quiz, t)` поруч зі своїми формами), щоб футер не знав ключів. Решта API не змінюється.

- [ ] Тести спершу, у `components/quiz/__tests__/`: `HeroPreviewCard` з 10 характеристиками без `mod` (10 `quiz-score`, немає `+`, є `data-many`); `QuizFooter` на `isLast` з `canCreate: false` (`aria-disabled="true"`, текст `missing` видно) і на першому кроці (посилання `cancelHref`).
- [ ] `git mv`, оновити імпорти d20-форм і тестів; `QuizPortraitDialog.test.tsx` переїжджає разом із файлом.
- [ ] Додати в `SYSTEM_UI_KIT` кожен шлях, який бере WFRP: `quiz/{QuizShell,QuizStepper,QuizBusyGuard,QuizHeader,QuizFooter,QuizPortraitDialog,HeroPreviewCard,NameQuestion,TileQuestion,QuizIcons}`, `quiz/board/{BoardPanel,BoardSection,BoardEmpty}`; той самий перелік рядком у `docs/architecture/ui-layers.md`.
- [ ] `quiz.css`: `.quiz-scores[data-many]` — 5 колонок; у смужці планшета (768–1023px) під 10 значень дати щонайменше 45% ширини, щоб числа не торкались; `.quiz-step[aria-current] .quiz-step-label` не обрізати.
- [ ] `pnpm test:run components/quiz components/characters/quiz components/characters/player-draft`; `pnpm exec eslint --fix <змінені>`; `pnpm exec tsc --noEmit`.
- [ ] Коміт `refactor(quiz): share quiz shell parts with rule systems`.

### Task 2: опис квізу й стан WFRP

**Consumes:** `useCharacterQuiz`, `QuizDef` (`@/types/quiz`).
**Produces:**
```ts
// rules/creation/quiz.ts
export type WfrpQuizStepId = 'species' | 'career' | 'stats' | 'skills' | 'talents' | 'story' | 'identity';
export type WfrpQuestionId =
  | 'name' | 'player' | 'species' | 'career' | 'stats'
  | 'speciesSkills' | 'careerSkills'
  | 'speciesTalents' | 'randomTalents' | 'careerTalent' | 'story';
export interface WfrpQuizValues { filled: Record<WfrpQuestionId, boolean> }
export function buildWfrpQuiz(o: { canon: boolean; needsPlayer: boolean; identityOnly: boolean }): QuizDef<WfrpQuizValues>;
export function questionOfError(code: string): WfrpQuestionId | undefined;
export function wfrpFilled(input: WfrpFilledInput): Record<WfrpQuestionId, boolean>;
// rules/creation/story/resolve.ts
export function resolveStoryIdentity(i: { identity: WfrpDraftIdentityInput; composed: ComposedStory; bgTouched: boolean; quizGoals: string[] }):
  { identity: WfrpDraftIdentityInput; quizGoals: string[] };
// useWfrpDraftForm: замість `step`
quiz: CharacterQuizView<WfrpQuizValues>; species.hasRolls: boolean; story.leave(): void; submit.onCreate(): void; revealed: boolean
```

Рішення:
- Кроки: species(`name`,`player`,`species`) → career → stats → skills(`speciesSkills`,`careerSkills`; лише `canon`) → talents(`speciesTalents`,`randomTalents`,`careerTalent`; перший і третій лише `canon`) → story (не `required`). `identityOnly` → один крок `identity` з `name`. `kind: 'board'` усюди; питання `visible` без умов — набір визначає `buildWfrpQuiz`.
- `wfrpFilled` рахує вибори напряму, а не «помилки нема»: `speciesSkills` = вибрано рівно `count`; `speciesTalents` = вибір у кожній групі; `randomTalents` = `rolled.length === talentCount`; `careerSkills`, `careerTalent` = є кар'єра, є `preview`, нема відповідного коду (`CAREER_SKILLS`/`SKILL_CAP`, `TALENT_CAREER`); `stats` = є кинуті значення (або `free`) і нема `STATS_*`/`POINTS_*`; `career` = `careerPickValid` і нема `CAREER_UNKNOWN`/`CAREER_NOT_IN_TABLE`.
- `questionOfError`: `PROFILE_NOT_READY`→species; `CAREER_SKILLS`,`SKILL_CAP`→careerSkills (перевіряти **до** префікса `CAREER_`); `CAREER_*`→career; `STATS_*`,`POINTS_*`→stats; `SPECIES_SKILLS`→speciesSkills; `SPECIES_TALENTS`→speciesTalents; `TALENT_CAREER`→careerTalent; `TALENT_*`,`FEAT_UNKNOWN`→randomTalents. Заміняє `STEP_ERRORS`.
- Стартовий вид: у `useWfrpDraftPicks({ canon, firstSpeciesId })` під час рендеру `if (!speciesId && firstSpeciesId) setSpeciesId(firstSpeciesId)` (закріплюється, тож пізніше перезавантаження списку його не змінює). `useWfrpSpecies` викликати до `useWfrpDraftPicks`.
- `hasRolls` = кинуто кар'єру, характеристики або таланти, чи вибрано кар'єру.
- Біографія: `leave()` і `onCreate()` викликають `resolveStoryIdentity` лише якщо `answers` змінились від попереднього застосування (порівняння посилання). Відправка бере **повернуту** identity, а не стан. Тіло функції — перенесений `applyStory` без змін правил.
- `onCreate`: анімація або `isPending` → нічого; `!quiz.canCreate` → `revealed = true` і `goToFirstMissing()`; інакше мутація. Помилка сервера з `issues`: перейти на крок `questionOfError(issues[0])`.

- [ ] Тести спершу:
  - `rules/creation/__tests__/quiz.test.ts`: id кроків для canon (6), не-canon (5), `identityOnly` (1); `player` є лише з `needsPlayer`; таблиця всіх кодів з `messages/uk/wfrpCreation.json → errors` має питання; фокус 3 (`careerId` порожній, `preview.errors = ['CAREER_UNKNOWN']` → `careerSkills`, `careerTalent` = false).
  - `rules/creation/story/__tests__/resolve.test.ts`: порожня біографія заповнюється; `bgTouched` не перезаписується; ручні цілі лишаються, старі квізові замінюються; ліміт 5.
  - `hooks/__tests__/useWfrpDraftForm.test.tsx` (оновити): перший вид вибрано; `goTo('talents')` без кар'єри працює; фокус 1 (відповідь → `leave` → прибрати ціль → `onCreate` → у тілі запиту цілі нема); «Створити» прямо з «Історії» несе біографію; фокус 2.
- [ ] Реалізація; оновити `useWfrpDraftFormCanon.test.tsx`, `draft-form-helpers.test.ts`.
- [ ] `pnpm test:run systems/wfrp/rules/creation systems/wfrp/hooks` (UI-тести форми до задачі 4 червоні — очікувано).
- [ ] Коміт `feat(wfrp): quiz definition and free navigation state`.

### Task 3: екрани «Вид», «Кар'єра», «Характеристики»

**Consumes:** `WfrpDraftFormState` із задачі 2, дошки із задачі 1.
**Produces:** `SpeciesScreen`, `CareerScreen`, `StatsScreen` — `({ form }: { form: WfrpDraftFormState })`; `PointStepper({ value, min, max, label, onStep, plus? })` (заміна `Stepper` з `CanonPanels`); `ModePicker` на `HudSegmented`; стилі `wfrp-quiz.css` (розміри з `mockup.css.txt`, префікс `.wfrp-`).

- `SpeciesScreen`: зліва `NameQuestion` (кнопку «Згенерувати» показати, лише якщо є генератор; у WFRP його нема → проп `onGenerate` зробити необов'язковим), вибір гравця (`form.dm.needsPlayer`), `TileQuestion` видів; справа `BoardPanel`: рух/доля/удача/рани, бонуси, таланти, мови, `SwitchField` «киданням». Інший вид при `hasRolls` → `useConfirm` («Кар'єра, кидки й таланти скинуться»). Порожньо/завантаження — наявні `EmptyState`/`LoadingState`.
- `CareerScreen`: за `career.webp`. Нема кидка → `.quiz-cta` «Кинути кар'єру». «Вільний вибір» → поле пошуку + список `.quiz-row` з власною прокруткою. Панель з `tiers[0]` вибраної кар'єри: клас, назва рівня, статус, характеристики, навички (`skillLabel`), таланти, спорядження; порожня без вибору. Дубль кар'єри в кидках показувати раз (як зараз).
- `StatsScreen`: за `stats.webp`. Картка: назва; `20 + mods + bonus + value` великим; розклад дрібним (`mods` показувати, лише якщо ≠ 0); − / + бонусу лише для `distribution.keys` при `cap > 0`; у `free` − / + значення з межами `FREE_POINT_MIN`/`freeMax`. Перестановка: картка — кнопка з `aria-pressed`, другий клік викликає `swap(i, j)`, клік по тій самій знімає вибір, зміна способу скидає вибір. Значення під час кидка — через `form.shown('stat' + i, v)`. `fateBonus` — рядок у заголовку.
- [ ] Тести спершу, `ui/creation/quiz/__tests__/`: `StatsScreen` (два кліки міняють 1-шу й 4-ту картки; повторний клік скасовує; сума з бонусом виду й кар'єри; − / + лише в трьох картках; фокус 4; у «Кидку» картки не клікаються), `CareerScreen` (кидок показує варіанти; пошук звужує список; панель показує спорядження), `SpeciesScreen` (з кидками питає і лише після згоди викликає `select`; фокус 2 — той самий вид не питає).
- [ ] Реалізація; тексти в `wfrpCreation` (uk/en). `pnpm test:run systems/wfrp/ui/creation/quiz`.
- [ ] Коміт `feat(wfrp): species, career and characteristics quiz screens`.

### Task 4: «Навички», «Таланти», «Історія», картка героя, складання

**Produces:** `SkillsScreen`, `TalentsScreen`, `StoryScreen`, `WfrpHeroPreview` (`{ form }`), нова `WfrpDraftForm` з тими самими пропсами.

- `SkillsScreen`: дві колонки. Зліва перемикачі навичок виду (`role="checkbox"`, лічильник `picked/count`, на ліміті невибрані вимкнені) і рядок про мови; справа `PointStepper` навичок кар'єри (8 підвищень, до 3 на навичку з урахуванням `taken`, як у `CareerCanonPanel`). Без кар'єри справа `BoardEmpty`.
- `TalentsScreen`: постійні; групи вибору; випадкові (кнопка кидка, `form.shown`); талант кар'єри (`BoardEmpty` без неї). Порожні секції не показувати.
- `StoryScreen`: зліва `.quiz-cat` на кожен `form.story.blocks` (лічильник відповідей) + «Біографія та цілі»; справа питання блоку (textarea + кубик) або біографія (textarea на всю висоту, «Замінити», попередження про обрізання, `IdentityGoals`, світогляд, якщо система його має). «Кинути решту» = `rollAll`. Зміна блоку та розмонтування кроку → `story.leave()`.
- `WfrpHeroPreview`: `HeroPreviewCard` + `QuizPortraitDialog`; 10 сум; таланти як `features` (вид → `race`, кар'єра → `class`, випадкові → `background`), до 4.
- `WfrpDraftForm`: `HudPage width="wide"`, `<form onSubmit>` → `submit.onCreate`, `QuizShell` з `QuizBusyGuard` (Esc через наявний `useEscape`), `QuizStepper` з іконками, `QuizFooter`. Режим `characterId`: `StoryScreen` лише з частиною «Біографія та цілі» й полем імені, степпера нема.
- [ ] Тести спершу: переписати `WfrpDraftForm.test.tsx`, зберігши перевірки: порожній стан, режим редагування, коди помилок сервера, вибір гравця в DM, NPC без вибору гравця, посилання «Скасувати». Додати: степпер веде на будь-який крок; заблокована «Створити» веде до першого пропуску; фокус 5 (два кліки → `createWfrpDraft` викликано раз). `StoryScreen.test.tsx`: відповідь потрапляє в біографію після зміни блоку. `SkillsScreen.test.tsx`: ліміти 5 і 8/3.
- [ ] Реалізація; видалити старі кроки з таблиці «Файли» та їхні тести (`steps.test.tsx`, `StatsStep.test.tsx`, `StoryStep.test.tsx`, `CanonPanels.test.tsx`), перенісши звідти перевірки, яких нема в нових. `ModeTabs`/`OptionCard` видалити, якщо `git grep` не знаходить читачів; невживані ключі `wfrpCreation` прибрати.
- [ ] `pnpm test:run systems/wfrp/ui/creation systems/wfrp/__tests__/ui`; eslint змінених; `tsc --noEmit`; `pnpm cycles`.
- [ ] Коміт `feat(wfrp): hero creation on the shared quiz shell`.

### Task 5: перевірка й закриття

- [ ] `/simplify` на diff гілки (1–2 агенти), потім одне фінальне рев'ю на Opus за спеком і Review Focus; виправити знайдене.
- [ ] Повний `pnpm test:run`, `pnpm lint:dirs --changed main`, `tsc --noEmit`.
- [ ] Живий прогін через субагента (`next build` + `next start`, локальна БД, **нова** кампанія Grim d100: локальний Pusher спільний з продом):
  - DM створює героя гравцю й NPC; гравець відправляє чернетку, редагує її, DM схвалює;
  - герой на листі має ті самі характеристики, навички, таланти, спорядження й біографію, що й квіз;
  - на кожному кроці при 1440×900, 1024×768, 820×1180: `document.documentElement.scrollHeight <= innerHeight`; 390×800 — усе досяжне прокруткою;
  - різні види (з групами талантів і без), три способи кар'єри й характеристик; консоль без помилок;
  - квіз d20 (DM і гравець) відкривається й виглядає як раніше.
- [ ] Знімки шести кроків показати власнику, дочекатися «ок». Тестові дані прибрати після згоди.
- [ ] `docs/architecture/characters.md` (розділ «Майстер створення героя WFRP»), `docs/STATUS.md`; спек і план — `git mv` в архів у merge-коміті. Коміт `docs(quiz): close stage 4`.
- [ ] Merge, push і preview — лише після окремого «так». Без перевірки на задеплоєному preview писати про це прямо.
