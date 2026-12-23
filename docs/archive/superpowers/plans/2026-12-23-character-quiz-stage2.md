# Character Quiz Stage 2 (player draft) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The player creates and edits a character draft through the same quiz as the DM (`QuizShell` + `useCharacterQuiz`, `role: 'player'`), replacing the tabs of `PlayerDraftForm`. The draft is still submitted to `POST …/draft` (or `PATCH …/[characterId]/draft` in edit mode), and a final screen says the DM has to approve it.

**Architecture:** One shared quiz body (`CharacterQuizBody` = shell + stepper + numbered question list), parametrized by renderers and slots, used by both `CharacterQuizForm` (DM) and the new `PlayerQuizForm`. The player quiz runs on `QuizDef<PlayerQuizValues>`, where `PlayerQuizValues = { draft: DraftInput; status }`. The status flags (scores valid, choice issues, class mode, …) sit next to the draft, so the old `draftTabErrors` logic becomes `required` + `isFilled` rules, and the existing `missingRequired` / `goToFirstMissing` replace `firstErrorTab`. All state stays in `usePlayerDraftForm`. A new adapter hook, `usePlayerQuiz`, wires that state into `useCharacterQuiz`.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, TanStack Query, next-intl, Vitest + Testing Library (happy-dom).

**Spec:** `docs/archive/superpowers/specs/2026-12-22-character-quiz-design.md` (points 2, 3 "Історія", 5, 7). Stage 1: `docs/superpowers/plans/2026-12-22-character-quiz-stage1.md`.

## Global Constraints

- Server schemas, contracts and migrations stay unchanged. `createDraft` / `updateDraft` in `lib/api/characters` are reused as is.
- Systems that have their own creation flow (`ruleSystemOf(rules).creation`, rendered by `SystemDraftForm`, e.g. WFRP) keep their branch in both pages. Do not touch them.
- Layering: components never import `@/lib/api/*` and never call `fetch`. Logic lives in hooks. Hooks are imported from the barrel `@/lib/hooks/characters`. Query keys come from `keys.ts`.
- At most 7 props per component (group them into objects). At most 500 lines per file. No new entries in any `ratchets/*.json` exempt list (split or group the code instead). At most ~10 component files per folder.
- All text goes through i18n, with keys added to both `messages/uk/*.json` and `messages/en/*.json`. No Cyrillic in `.ts`/`.tsx`. Comments: minimal, English, one line, only for a non-obvious "why".
- Spec point 7: on desktop and tablet (>= 768px wide) every quiz screen fits one viewport without scrolling. A screen holds 1–3 questions. Phone may scroll.
- Commits: English, conventional prefix, last line `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Never push.
- Agents never run the full `pnpm test:run`. Use only `pnpm test:run <file>` or `pnpm test:related <files>`.
- Before committing, run `pnpm cycles` and then `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit -p .`, then `pnpm exec eslint --fix <touched files>`. Never run two heavy processes at once.
- Do not touch the untracked `docs/superpowers/*scenario-redesign*` files or `public/scenario/` (they belong to another session).

## Rulings (made by the plan author)

1. **Mode toggle:** the player quiz has no `advanced` or `dmOnly` questions, so every question shows in both modes. The header shows the regenerate menu instead of the Quick/Detailed toggle.
2. **Roll-reveal animation:** the animated values (name, race, class, portrait, scores) play in the hero preview card on the right. The per-field `RollingField` goes away. While rolling, the question area is disabled (`QuizBusyGuard`). A click on the area or Esc skips the animation.
3. **Create button:** disabled only while busy, while pending, or when the campaign has no races. Otherwise a click with missing answers reveals them and jumps to the first missing screen (same as the DM quiz).
4. **After a successful submit** the player stays on the page and sees `DraftSubmittedScreen` (waiting for DM approval, plus a link to the hero page). `usePlayerDraftSubmit` no longer calls `router.push` but still invalidates `characterKeys.sheet`. Withdraw stays where it is: `DraftBanner` on `/character`.
5. **Choice issues** (the client's `pendingIssues` or the server's 400 `CHOICE_INCOMPLETE`) make the `choices` question count as unfilled. A new submit error triggers a jump through a render-phase comparison (the `useDraftTabs` pattern). An effect would jump the user back on every edit.
6. **AI backstory** and **Generate biography** move into the biography question. The header keeps the "Generate again" menu (all / name / scores / biography).
7. **Story step** (portrait / biography + goals) has no required questions, so it never blocks Create. Goals show only when there are some, since only the AI produces them, as before.
8. **Route scopes:** `characterQuiz` is added to `[id]/character/new` and `[id]/character/draft`. If `scope-size.test.ts` fails, raise those two entries in `lib/i18n/test/route-budgets.ts` to the measured value + 0.5 KB (a budget, not an exempt list).
9. **What's new:** the existing `2026-12-23-character-quiz` entry switches to `audience: 'all'` and gets one more sentence about players. No new entry.
10. **Choices screen:** it may scroll inside its list region, the same exception stage 1 accepted (stage 3 reworks Choices).
11. **Order:** stage 2 starts only after fix wave 4 of stage 1 has landed on `feat/character-quiz`. At d93328884, `CharacterQuizForm.tsx` has 522 lines. Task 2 brings it under 500 by extracting the shared body.

## Reuse

| Existing | Use in stage 2 |
|---|---|
| `useCharacterQuiz`, `visibleScreens`/`missingRequired`/`goToFirstMissing` (`lib/utils/characters/quiz/steps.ts`) | Player navigation, required checks, jump to the first missing answer (port of `firstErrorTab`). Adds only `questions` to the hook output |
| `QuizShell`, `QuizQuestion`, `NameQuestion`, `TileQuestion`, `SelectQuestion`, `HeroPreviewCard`, `QuizScreenDots`, `QuizStepper` (`components/quiz`) | The player quiz, unchanged |
| `QuizHeader`, `QuizStepperBar`, `QuizFooter` (`components/characters/quiz`) | Made generic in `V` and role-neutral (copy/action passed in) and shared |
| `usePlayerDraftForm` (+ `usePlayerDraftGenerate`, `useDraftAi`, `useDraftPortraits`, `useAbilityMethod`, `useRollReveal`, `usePlayerDraftSubmit`) | All player state, generation, AI, portrait pool, submit (POST/PATCH). Not duplicated |
| `draftTabAvailability` (`lib/utils/characters/draft-tabs.ts`) | Feeds `status.showChoices` / `status.showSkills`. The rest of the file (tab ids, errors, `firstErrorTab`) is retired |
| `useChoiceRefs`, `useSkillLedger`, `ChoicesEditor`, `SkillsLedger`, `AbilityScoresPicker`, `AlignmentGrid`, `ImageUpload`, `DraftRegenerateBar`, `useEscape`, `OnboardingHint` | Question bodies and helpers, as in the old tabs |
| `buildHeroPreview` | Same `HeroPreview` shape. The new `buildDraftPreview` handles the flat `DraftInput` |

New because nothing equivalent exists: `buildPlayerQuiz` (player steps), `buildDraftPreview`, `usePlayerQuiz` (adapter), `CharacterQuizBody` / `QuizQuestionList` / `QuizModeToggle` (extracted from the DM form, not copied), `QuizBusyGuard` (domain-free version of `DraftTabPane`'s busy overlay), `DraftPortraitQuestion` / `DraftBiographyQuestion` / `DraftGoalsQuestion` (split from `DraftBasicSection` / `DraftStorySection`), `PlayerQuizForm`, `DraftSubmittedScreen`.

## Review Focus

1. **No races in the campaign:** race tiles show the empty label, Create is disabled, and the footer shows `characters.draft.noRaces` (Task 5 test).
2. **Roll-reveal running** (`initial='generate'` or "Generate again"): the questions are disabled, Create is disabled, and Esc calls `reveal.skip` (Task 5 test). Edit mode never auto-generates, because `autoGenerate` needs `initial === 'generate'`.
3. **Choice issues from the client or a server 400** jump to the choices screen and mark the question invalid. A later edit does not jump again (Task 3 test).
4. **Edit mode (`characterId`):** the form is prefilled from `initial`, the title says edit, submit goes through `updateDraft`, and success shows the final screen (Tasks 3 and 5 tests).
5. **Class mode vs free text:** class mode with no `classId`, or free-text mode with an empty `class`, blocks Create and jumps to the `path` screen. Archetype shows only with the archetype column and no class mode (Tasks 1 and 5 tests).

---

### Task 1: Player quiz definition, draft preview, `questions` in the hook

**Files:**
- Create: `lib/utils/characters/quiz/player-quiz.ts`
- Modify: `lib/utils/characters/quiz/preview.ts` (add `buildDraftPreview`)
- Modify: `lib/hooks/characters/useCharacterQuiz.ts` (add `questions`)
- Test: `lib/utils/characters/quiz/__tests__/player-quiz.test.ts` (new), `lib/utils/characters/quiz/__tests__/preview.test.ts`, `lib/hooks/characters/__tests__/useCharacterQuiz.test.tsx`

**Interfaces:**
- Produces:
```ts
// player-quiz.ts
export interface PlayerQuizStatus {
    classBased: boolean;   // campaign class mode with classes in catalog
    hasArchetype: boolean; // statColumnsOf(system).has('archetype')
    scoresValid: boolean;  // abilityMethod.status.valid
    choiceIssues: number;  // submit.choiceIssues.length
    showChoices: boolean;  // draftTabAvailability(...).choices
    showSkills: boolean;   // draftTabAvailability(...).skills
}
export interface PlayerQuizValues { draft: DraftInput; status: PlayerQuizStatus }
export const buildPlayerQuiz = (): QuizDef<PlayerQuizValues>;
// preview.ts
export const buildDraftPreview = (
    draft: DraftInput,
    opts: { className?: string; display?: Partial<Record<string, string | number>> }
): HeroPreview; // display (roll-reveal values) overrides name/race/class/background and ability keys
// useCharacterQuiz return gains: questions: QuizQuestion<V>[]  (visibleQuestions(step, ctx), memoized)
```

Steps of `buildPlayerQuiz` (question id → kind, screen, rules). Use the same `q()` helper style as `default-quiz.ts`, with `titleKey: '<id>.title'`:

| step | question | kind | screen | rule |
|---|---|---|---|---|
| `basics` | `name` | name | `who` | required, `draft.name.trim()` |
| | `race` | tiles | `who` | required, `!!draft.race` |
| | `class` | tiles | `path` | required, `status.classBased ? !!draft.classId : !!draft.class.trim()` |
| | `archetype` | select | `path` | visible `status.hasArchetype && !status.classBased`, isFilled `!!draft.archetype` |
| | `alignment` | select | `alignment` | isFilled `!!draft.alignment` |
| `abilities` | `scores` | abilities | `scores` | required, `status.scoresValid` |
| | `skills` | skills | `skills` | visible `status.showSkills` |
| `choices` | `choices` | choices | `main` | visible `status.showChoices`, required, `status.choiceIssues === 0` |
| `story` | `portrait` | custom | `portrait` | isFilled `!!draft.avatar` |
| | `biography` | custom | `story` | isFilled `!!draft.background?.trim()` |
| | `goals` | custom | `story` | visible `(draft.goals?.length ?? 0) > 0` |

No question uses `advanced` or `dmOnly`.

- [ ] **Step 1: Write failing tests** in `player-quiz.test.ts`, with a `vals(draft?, status?)` fixture (filled draft: name 'A', race 'Elf', class 'Mage', classId 'c1', scores valid):
  - `visibleSteps` for a full status = `['basics','abilities','choices','story']`; with `showChoices:false` the choices step is gone.
  - Quick and advanced modes give the same screens: basics `['who','path','alignment']`, story `['portrait','story']`.
  - `missingRequired` is empty for the filled fixture; the story step never appears in it, even with an empty avatar and biography.
  - Class mode with `classId` undefined gives `{stepId:'basics', screenId:'path', questionId:'class'}`. Free text (`classBased:false`) with `class:'  '` gives the same.
  - Archetype is hidden when `classBased` or when `!hasArchetype`.
  - `scoresValid:false` gives a missing `scores`; `choiceIssues:2` gives a missing `choices` on screen `main`.
  - `goals` is visible only with a non-empty `draft.goals`.
  - `preview.test.ts`: `buildDraftPreview` maps the name, race, `className ?? draft.class` and the six scores with their mods; `display: { name: 'Zed', strength: 18 }` overrides the name and STR (mod +4).
  - `useCharacterQuiz.test.tsx`: `result.current.questions` lists the visible questions of the current step in definition order.
- [ ] **Step 2: Run** `pnpm test:run lib/utils/characters/quiz/__tests__/player-quiz.test.ts lib/utils/characters/quiz/__tests__/preview.test.ts lib/hooks/characters/__tests__/useCharacterQuiz.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** the three files.
- [ ] **Step 4: Re-run** the same command. Expected: PASS.
- [ ] **Step 5:** Run cycles, tsc and eslint on the touched files, then commit `feat(quiz): player quiz definition and draft preview`.

### Task 2: Shared quiz body (refactor the DM form onto it)

**Files:**
- Create: `components/characters/quiz/CharacterQuizBody.tsx`, `components/characters/quiz/QuizQuestionList.tsx`, `components/characters/quiz/QuizModeToggle.tsx`, `components/quiz/QuizBusyGuard.tsx`
- Modify: `components/characters/quiz/QuizHeader.tsx`, `QuizStepperBar.tsx`, `QuizFooter.tsx`, `CharacterQuizForm.tsx`, `components/quiz/quiz.css` (add `.quiz-busy`)
- Test: `components/characters/quiz/__tests__/CharacterQuizForm.test.tsx` (must stay green unchanged), new `components/quiz/__tests__/QuizBusyGuard.test.tsx`

**Interfaces:**
- Consumes: `CharacterQuizView<V>` with `questions` (Task 1).
- Produces:
```ts
QuizHeader({ title, subtitle, children }: { title: string; subtitle: string; children?: ReactNode })
QuizModeToggle<V>({ quiz }: { quiz: CharacterQuizView<V> })          // the HudSegmented now inside QuizHeader
QuizStepperBar<V>({ quiz }: { quiz: CharacterQuizView<V> })
export interface QuizFooterAction { label: string; pendingLabel: string; pending: boolean; disabled?: boolean }
QuizFooter<V>({ quiz, revealed, error, action, cancelHref }: {
    quiz: CharacterQuizView<V>; revealed: boolean; error?: string | null;
    action: QuizFooterAction; cancelHref: string })
QuizQuestionList<V>({ quiz, renderers, revealed }: {
    quiz: CharacterQuizView<V>; renderers: Record<string, () => ReactNode>; revealed: boolean })
    // renders quiz.screen.questions that have a renderer, numbered by position in quiz.questions,
    // title/hint = t(`q.${id}.title|hint`) in 'characterQuiz', invalid = revealed && quiz.missing has id
QuizBusyGuard({ busy, onSkip, children }: { busy: boolean; onSkip: () => void; children: ReactNode })
    // fieldset[disabled=busy].quiz-busy + absolute overlay (aria-hidden) whose click calls onSkip; no i18n, no domain
CharacterQuizBody<V>({ quiz, renderers, revealed, slots, busy }: {
    quiz: CharacterQuizView<V>; renderers: Record<string, () => ReactNode>; revealed: boolean;
    slots: { header: ReactNode; preview: ReactNode; footer: ReactNode };
    busy?: { on: boolean; onSkip: () => void } })
    // <QuizShell header stepper={<QuizStepperBar quiz/>} preview footer>
    //   {busy ? <QuizBusyGuard ...><QuizQuestionList/></QuizBusyGuard> : <QuizQuestionList/>}
```
- `.quiz-busy` CSS: `display:flex; flex-direction:column; min-height:0; height:100%; min-width:0; border:0; padding:0; margin:0; position:relative;`. It must not break the one-viewport height chain of `.quiz-content`.

- [ ] **Step 1:** Write `QuizBusyGuard.test.tsx` (happy-dom). With `busy` the fieldset is disabled and a click on the overlay calls `onSkip` once. With `busy=false` there is no overlay and the fieldset is enabled. Run `pnpm test:run components/quiz/__tests__/QuizBusyGuard.test.tsx`. Expected: FAIL.
- [ ] **Step 2:** Implement `QuizBusyGuard`. Make the header, stepper and footer generic and parametrized. The DM passes `action={{ label: t('create'), pendingLabel: tc('actions.creating'), pending: isLoading, disabled: membersLoading }}` and `cancelHref={`/campaigns/${id}/dm/characters`}`. Then create `QuizQuestionList` and `CharacterQuizBody`, and replace lines ~437–511 of `CharacterQuizForm` (the `stepQuestions` / `questions` code and the `<QuizShell>` block) with `<CharacterQuizBody quiz renderers revealed slots={{ header: <QuizHeader title={t('title')} subtitle={t('subtitle')}><QuizModeToggle quiz={quiz} /></QuizHeader>, preview: <HeroPreviewCard …/>, footer: <QuizFooter …/> }} />`. The behavior must stay identical.
- [ ] **Step 3:** Run `pnpm test:run components/quiz/__tests__/QuizBusyGuard.test.tsx components/characters/quiz/__tests__/CharacterQuizForm.test.tsx lib/__tests__/file-size.test.ts lib/__tests__/props-budget.test.ts`. Expected: PASS, and `wc -l components/characters/quiz/CharacterQuizForm.tsx` < 500.
- [ ] **Step 4:** Run cycles, tsc and eslint, then commit `refactor(quiz): shared quiz body, generic header/stepper/footer`.

### Task 3: `usePlayerQuiz` adapter hook, submit without redirect

**Files:**
- Create: `lib/hooks/characters/usePlayerQuiz.ts`. Export it from `lib/hooks/characters/index.ts` (`usePlayerQuiz`, `type PlayerQuizView`).
- Modify: `lib/hooks/characters/usePlayerDraftSubmit.ts` (drop `useRouter`/`router.push`, return `isSuccess: submitMutation.isSuccess`). Modify `usePlayerDraftForm.ts` so `submit` also exposes `isSuccess`.
- Test: new `lib/hooks/characters/__tests__/usePlayerQuiz.test.tsx`; add a case to `lib/hooks/characters/__tests__/usePlayerDraftForm.test.ts`.

**Interfaces:**
- Consumes: `buildPlayerQuiz`, `PlayerQuizValues`, `PlayerQuizStatus`, `buildDraftPreview` (Task 1); `useCharacterQuiz` (`questions`); `usePlayerDraftForm`; `useChoiceRefs`; `useSkillLedger`; `useArchetypeOptions`; `useRaces` (`@/lib/hooks/races`); `useRuleSystem` (`@/lib/hooks/systems`); `statColumnsOf`; `draftTabAvailability`; `useEscape` (`@/lib/hooks/common`).
- Produces:
```ts
export function usePlayerQuiz(o: PlayerDraftFormOptions): {
    draft: ReturnType<typeof usePlayerDraftForm>; // form, choices, generate, ai, submit{run,choiceIssues,isPending,error,isSuccess}, scoreStatus, reveal
    quiz: CharacterQuizView<PlayerQuizValues>;
    refs: ChoiceRefsView;
    skillView: ReturnType<typeof useSkillLedger>['view'];
    options: { races: Race[]; archetypes: { value: string; label: string }[] };
    status: PlayerQuizStatus;
    revealed: boolean;
    blockedReason: string | null; // t('waitAnimation') while rolling, else t('noRaces') when races loaded and empty, else null ('characters.draft')
    preview: { card: HeroPreview; portrait?: string; facts: string[] }; // facts = [race, class label]; while rolling uses reveal.display (avatar too)
    onSubmit(e: FormEvent<HTMLFormElement>): void;
};
export type PlayerQuizView = ReturnType<typeof usePlayerQuiz>;
```
Behavior to implement. Lift the logic from `PlayerDraftForm.tsx:51-114`:
- `useSkillLedger({ campaignId, refs, state: choices.data, classMode: choices.enabled, level: 1, scores: form.values })`.
- `status` is built from `draftTabAvailability({ refsReady: refs.ready, raceChoices: refs.race?.choices?.length ?? 0, classMode: choices.enabled, classPicked: !!values.classId, hasSkills: !!skillView })` and the other flags. `values = useMemo(() => ({ draft: form.values, status }), …)`. Memoize `def` once with `useMemo(buildPlayerQuiz, [])`.
- `useCharacterQuiz({ def, values, role: 'player', storageKey: `character-quiz:player:${campaignId}` })`.
- `useEscape(reveal.rolling, reveal.skip, { target: 'window', observe: true })`.
- `onSubmit`: `e.preventDefault()`. If `blockedReason`, return. If `!quiz.canCreate`, call `setRevealed(true)`, then `quiz.goToFirstMissing()`, then return. Otherwise call `submit.run(refs.ready ? refs : undefined)`.
- Jump on a new submit error with the render-phase comparison (Ruling 5): keep `seen = { error, issues }` in `useState`. When `submit.error` or the `submit.choiceIssues` reference changes, update `seen`. If `submit.error` is non-null, call `setRevealed(true)` and `quiz.goToFirstMissing()`.

- [ ] **Step 1: Write failing tests.** In `usePlayerQuiz.test.tsx`, `vi.mock` these by file path: `@/lib/hooks/characters/usePlayerDraftForm` (state from a `vi.hoisted` object, the same shape as `PlayerDraftForm-tabs.test.tsx:26-53` plus `submit.isSuccess`), `@/lib/hooks/characters/useChoiceRefs`, `@/lib/hooks/characters/useSkillLedger`, `@/lib/hooks/characters/useArchetypeOptions`, `@/lib/hooks/races`, `@/lib/hooks/systems`. Cases:
  - A filled draft and `onSubmit` call `run` with `refs` when `refs.ready`, and with `undefined` otherwise.
  - Class mode without `classId`: `onSubmit` does not call `run`, `revealed` becomes true, and `quiz.step.id === 'basics'` with `quiz.screen.id === 'path'`.
  - Rerender with `submit.error='x'` and two `choiceIssues` while on `story`: `quiz.step.id` becomes `'choices'`. Then `quiz.goTo('story')` and a rerender with a changed name (same error, same issues reference) keep `'story'`.
  - `reveal.rolling=true`: `blockedReason === 'characters.draft.waitAnimation'`, `onSubmit` does not call `run`, and `preview.card.name` comes from `reveal.display.name`.
  - Races loaded and empty: `blockedReason === 'characters.draft.noRaces'`.
  - `status.hasArchetype` follows the system's archetype column, and the archetype question is absent in class mode.
  - In `usePlayerDraftForm.test.ts`, add a case where a successful submit sets `result.current.submit.isSuccess` to true and the hoisted `push` mock is never called. Turn the inline `useRouter` mock into a hoisted `push` and keep the other cases intact.
- [ ] **Step 2: Run** `pnpm test:run lib/hooks/characters/__tests__/usePlayerQuiz.test.tsx lib/hooks/characters/__tests__/usePlayerDraftForm.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the hook and the submit change.
- [ ] **Step 4: Re-run.** Expected: PASS. Also run `pnpm test:related lib/hooks/characters/usePlayerDraftSubmit.ts`.
- [ ] **Step 5:** Run cycles, tsc and eslint, then commit `feat(quiz): player quiz adapter hook; draft submit stays on page`.

### Task 4: Story questions and i18n keys

**Files:**
- Create: `components/characters/player-draft/DraftPortraitQuestion.tsx`, `DraftBiographyQuestion.tsx`, `DraftGoalsQuestion.tsx`
- Modify: `components/characters/player-draft/DraftRegenerateBar.tsx` (props become `{ generate, busy }`; the AI button is removed). Update its one caller in `PlayerDraftForm.tsx` (still alive until Task 6).
- Modify: `messages/en/characterQuiz.json`, `messages/uk/characterQuiz.json`
- Test: new `components/characters/player-draft/__tests__/DraftStoryQuestions.test.tsx`

**Interfaces:**
- Consumes: `PlayerQuizView['draft']` (Task 3). Type it as `type Draft = PlayerQuizView['draft']`.
- Produces:
```ts
DraftPortraitQuestion({ draft }: { draft: Pick<Draft, 'form' | 'generate' | 'ai' | 'reveal'> })
  // ImageUpload (label t('characters.draft.avatar'), maxSide 1200, fallbackText name) + buttons
  // "Another portrait" (disabled busy || !generate.canPortrait) and AI avatar (only ai.avatar.available,
  // disabled busy || pending || !name || !race) - moved from DraftBasicSection.tsx:185-236
DraftBiographyQuestion({ draft }: { draft: Pick<Draft, 'form' | 'generate' | 'ai' | 'reveal'> })
  // Textarea rows=5 maxLength 4000 (fade while background rolls, as DraftStorySection) + buttons
  // t('characterQuiz.player.generateBackstory') -> generate.backstory, AI backstory (ai.available) -> ai.run
DraftGoalsQuestion({ form }: { form: Draft['form'] })   // list + remove, moved from DraftStorySection.tsx:51-84
DraftRegenerateBar({ generate, busy }: { generate: Draft['generate']; busy: boolean })
```
New `characterQuiz` keys (en / uk):
- `step.story`: "Story" / "Історія"
- `q.scores.title|hint`: "How strong is your hero?" | "Pick a method and spread the scores" / "Наскільки сильний ваш герой?" | "Оберіть спосіб і розподіліть значення"
- `q.portrait.title|hint`: "What does your hero look like?" | "Optional: pick, upload or generate a portrait" / "Який вигляд має ваш герой?" | "Необов'язково: оберіть, завантажте або згенеруйте портрет"
- `q.biography.title|hint`: "What is their story?" | "Optional: a few lines for the DM" / "Яка в нього історія?" | "Необов'язково: кілька рядків для DM"
- `q.goals.title|hint`: "Hero goals" | "Goals suggested with the backstory" / "Цілі героя" | "Цілі, запропоновані разом з історією"
- `missing.scores`: "Fix the ability scores" / "Виправте характеристики"; `missing.choices`: "Make all the required choices" / "Зробіть усі обов'язкові вибори"
- `player.titleNew` "Create your hero" / "Створіть свого героя"; `player.titleEdit` "Edit your draft" / "Редагування чернетки"; `player.subtitle` "The DM reviews the hero after you send it" / "DM перегляне героя після відправлення"; `player.generateBackstory` "Generate biography" / "Згенерувати біографію"
- `submitted.title` "Hero sent to the DM" / "Героя надіслано DM"; `submitted.body` "The DM will review your draft. Until then you can edit or withdraw it on your hero page." / "DM перегляне вашу чернетку. Доти її можна змінити або відкликати на сторінці героя."; `submitted.toHero` "Go to my hero" / "До мого героя"

- [ ] **Step 1:** Write tests (happy-dom; mock `@/components/common/fields/ImageUpload` → a stub). Cases:
  - The AI avatar button is hidden when `ai.avatar.available=false` and disabled without a race.
  - "Another portrait" calls `generate.portrait`.
  - The biography generate button calls `generate.backstory`, and the AI button calls `ai.run` and shows the pending label while pending.
  - Removing a goal calls `form.set('goals', <rest>)`.
  - `DraftRegenerateBar` renders no AI button.

  Run `pnpm test:run components/characters/player-draft/__tests__/DraftStoryQuestions.test.tsx`. Expected: FAIL.
- [ ] **Step 2:** Implement the components and keys. Then run that test plus `pnpm test:run lib/i18n/__tests__/parity.test.ts lib/i18n/__tests__/messages.test.ts`. Expected: PASS.
- [ ] **Step 3:** Run cycles, tsc and eslint, then commit `feat(quiz): player story questions and texts`.

### Task 5: `PlayerQuizForm`, final screen, page wiring

**Files:**
- Create: `components/characters/player-draft/PlayerQuizForm.tsx`, `components/characters/player-draft/DraftSubmittedScreen.tsx`
- Modify: `app/(app)/campaigns/[id]/character/new/page.tsx`, `app/(app)/campaigns/[id]/character/draft/page.tsx` (`PlayerDraftForm` → `PlayerQuizForm` with the same props; the `SystemDraftForm` branches stay untouched)
- Modify: `lib/i18n/route-scopes.ts` (add `'characterQuiz'` to `[id]/character/draft` and `[id]/character/new`), possibly `lib/i18n/test/route-budgets.ts` (Ruling 8)
- Modify: `lib/onboarding/whats-new.ts` (entry `2026-12-23-character-quiz` → `audience: 'all'`). In `messages/{en,uk}/whatsNew.json` append to its body: "Players build their draft with the same quiz." / "Гравці створюють чернетку тим самим квізом."
- Test: new `components/characters/player-draft/__tests__/PlayerQuizForm.test.tsx`

**Interfaces:**
- Consumes: `usePlayerQuiz` (Task 3); `CharacterQuizBody`, `QuizHeader`, `QuizFooter` (Task 2); the story questions and `DraftRegenerateBar` (Task 4).
- Produces: `PlayerQuizForm({ campaignId, characterId, initial }: { campaignId: string; characterId?: string; initial?: 'generate' | DraftInput })` and `DraftSubmittedScreen({ campaignId, edit }: { campaignId: string; edit: boolean })`. The final screen is a `HudPanel` with `submitted.title` / `submitted.body` and a `Button asChild` + `Link` to `/campaigns/${campaignId}/character` (`submitted.toHero`).

Layout: `HudPage width="wide" className="md:py-3"` → `<OnboardingHint id="player.draft" className="mb-3" />` → `<form id="player-quiz-form" onSubmit={onSubmit} noValidate>` → `CharacterQuizBody`. When `draft.submit.isSuccess`, render `DraftSubmittedScreen` instead of the form.

The props of `CharacterQuizBody`:
- `busy={{ on: draft.reveal.rolling, onSkip: draft.reveal.skip }}`
- header: `<QuizHeader title={t(characterId ? 'player.titleEdit' : 'player.titleNew')} subtitle={t('player.subtitle')}><DraftRegenerateBar generate={draft.generate} busy={draft.reveal.rolling} /></QuizHeader>`
- preview: `<HeroPreviewCard preview={preview.card} portrait={preview.portrait} facts={preview.facts} placeholders={{ name: t('q.name.title'), empty: t('preview.empty'), edit: t('preview.edit') }} onEdit={() => quiz.goTo('story')} abilityLabel={(k) => tAbility(`${k}.short`)} />`
- footer: `<QuizFooter quiz revealed error={draft.submit.error ?? blockedReason} action={{ label: tDraft('submit'), pendingLabel: tDraft('submitting'), pending: draft.submit.isPending, disabled: !!blockedReason }} cancelHref={`/campaigns/${campaignId}/character`} />`

Renderers (`Record<string, () => ReactNode>`):
- `name`: `NameQuestion`, with `onGenerate` → `draft.generate.name`.
- `race`: `TileQuestion`, with tiles `{ id: r.name, label: r.name, image: r.icon ?? undefined }`, `emptyLabel={tDraft('noRaces')}`, and pick → `form.set('race', name)`.
- `class`: in class mode (`form.classes`), a `TileQuestion` over `form.classes.list` (`icon: c.icon ?? undefined`) with pick → `form.classes.set`. Otherwise an `Input` with `aria-label={t('q.class.title')}`, `maxLength 100` and `placeholder={tDraft('classExample')}`.
- `archetype`: `SelectQuestion` over `options.archetypes`, with change → `form.setArchetype`.
- `alignment`: `AlignmentGrid` with `allowNone`, value → `form.set('alignment', v ?? '')`.
- `scores`: `AbilityScoresPicker form={draft.form} scoreStatus={draft.scoreStatus} reveal={draft.reveal}`.
- `skills`: `skillView && <SkillsLedger view={skillView} hideBudget={['class']} />`.
- `choices`: `ChoicesEditor`, with props exactly as in `PlayerDraftForm.tsx:155-171`.
- `portrait` / `biography` / `goals`: the Task 4 components.

- [ ] **Step 1: Write failing tests** (happy-dom). Mock by file path, as in Task 3: `usePlayerDraftForm`, `useChoiceRefs`, `useSkillLedger`, `useArchetypeOptions`, plus `@/lib/hooks/races`, `@/lib/hooks/systems`, `next/navigation`, `OnboardingHint`, `ChoicesEditor`, `ImageUpload`, `../AbilityScoresPicker`. Import `@/lib/test/install-systems`. Cases:
  1. A new draft shows `characterQuiz.player.titleNew`, the name input and race tiles on screen 1, and no Quick/Detailed toggle.
  2. With no races (`useRaces` → `{ data: [], isSuccess: true }`): the submit button is disabled and `characters.draft.noRaces` is shown.
  3. Class mode with no `classId`: clicking submit does not call `run`, the path screen (class tiles) is visible and `characterQuiz.missing.class` is shown.
  4. `reveal.rolling=true`: the submit button is disabled, the inputs sit inside a disabled fieldset, and `fireEvent.keyDown(window, { key: 'Escape' })` calls `reveal.skip`.
  5. A filled draft with valid scores: clicking submit calls `run` once, even with an empty avatar and biography (the Story step is optional).
  6. `submit.isSuccess=true`: shows `characterQuiz.submitted.title` and a link with href `/campaigns/c1/character`.
  7. `characterId='h1'`: shows `characterQuiz.player.titleEdit`.
  8. Archetype: the system with the archetype column (hero scaling module) and no class mode shows `characterQuiz.q.archetype.title` on the path screen; a system without the column does not. Port the fixtures from `PlayerDraftForm-archetype.test.tsx`.
- [ ] **Step 2: Run** `pnpm test:run components/characters/player-draft/__tests__/PlayerQuizForm.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement and wire the pages, the route scopes and what's new.
- [ ] **Step 4:** Run `pnpm test:run components/characters/player-draft/__tests__/PlayerQuizForm.test.tsx lib/i18n/__tests__/route-scopes.test.ts lib/i18n/__tests__/scope-size.test.ts lib/i18n/__tests__/route-namespaces.test.ts lib/__tests__/props-budget.test.ts lib/__tests__/file-size.test.ts "app/(app)/campaigns/[id]/character/__tests__/page.test.tsx"`. Then run `pnpm test:related lib/onboarding/whats-new.ts`. Expected: PASS (apply Ruling 8 if the budget fails).
- [ ] **Step 5:** Run cycles, tsc and eslint, then commit `feat(quiz): player draft through the quiz with awaiting-approval screen`.

### Task 6: Retire the tabs code, update docs

**Files:**
- Delete (confirm with `grep -rn "<Name>" app components lib systems` that nothing else imports them): `components/characters/player-draft/PlayerDraftForm.tsx`, `DraftBasicSection.tsx`, `DraftStorySection.tsx`, `DraftTabPane.tsx`, `RollingField.tsx`, `lib/hooks/characters/useDraftTabs.ts` (and its barrel line), `components/characters/player-draft/__tests__/PlayerDraftForm-{archetype,required,tabs}.test.tsx`.
- Modify: `lib/utils/characters/draft-tabs.ts`. Keep only `draftTabAvailability` + `DraftTabAvailability` + `DraftTabContext`; delete `DraftTabId`, `draftTabIds`, `nextDraftTab`, `draftTabErrors`, `firstErrorTab` and `DraftErrorFlags`. Trim `lib/utils/characters/__tests__/draft-tabs.test.ts` to the availability case.
- Modify: `messages/{en,uk}/characters.json`. Remove `draft.tabs` and `draft.next` only after `grep -rn "draft.tabs\|tabs\.\(basic\|scores\|story\)" app components lib systems` shows no use (`next` is a common key name, so check for `useTranslations('characters.draft')` callers using `t('next')`). Keep every other `draft.*` key that is still used.
- Modify: `components/characters/skeleton/CharacterFormSkeleton.tsx:3`. Change the comment to "Mirrors the quiz shell: header, stepper, content, footer, hero card" (one line). Do not change markup.
- Docs (Ukrainian, matching the existing text): in `docs/architecture/characters.md`, add a paragraph "Квіз створення" covering `CharacterQuizBody` (shared), DM `CharacterQuizForm` (`buildDefaultQuiz`), player `PlayerQuizForm` (`buildPlayerQuiz`, `usePlayerQuiz` over `usePlayerDraftForm`, POST/PATCH draft, final screen, `SystemDraftForm` still wins for systems with `creation`), the screens/one-viewport rule and the optional Story step. Update line 16 to say the client blocks Create in `usePlayerQuiz` and jumps to the choices screen. In `docs/STATUS.md`, add stage 2 to the character-quiz entry: done items, Ruling 10 (inner scroll on Choices), and stage 3 (choices dashboard) and stage 4 (WFRP) as next.

- [ ] **Step 1:** Delete and trim, then run `pnpm test:related lib/utils/characters/draft-tabs.ts lib/hooks/characters/index.ts` and `pnpm test:run lib/utils/characters/__tests__/draft-tabs.test.ts components/characters/__tests__/characters-keys.test.tsx lib/i18n/__tests__/parity.test.ts`. Expected: PASS.
- [ ] **Step 2:** Run `pnpm cycles`, tsc, and `pnpm exec eslint --fix <touched files>`; no unused imports remain.
- [ ] **Step 3:** Commit `refactor(quiz): retire player draft tabs; docs for stage 2`.

---

## Live run checklist (controller → Sonnet browser agent; not an implementer task)

- Set up as in the stage 1 live runs (`.superpowers/sdd/2026-12-22-character-quiz-stage1/progress.md`): a production build (`pnpm build && pnpm start`, not dev) against the local prodcopy DB. Use the accounts from memory `reference-test-accounts.md`; check `campaigns.dmId` first, because the roles in prodcopy differ from prod. The owner logs in, and the agent never types passwords.
- Player in a 5e campaign without a hero: `/campaigns/<id>/character/new?generate=1`. The roll animation plays in the hero card, Esc skips it, and the questions are disabled while it plays.
- Walk every step and screen, including Story (Another portrait, AI avatar and AI backstory if available), and leave Story empty once to confirm Create still works. Submit with a missing class or choice and confirm the jump to the right screen.
- Submit: the final "Hero sent to the DM" screen appears. The link goes to `/character` with `DraftBanner`. Open "Edit" → `/character/draft`: the form is prefilled and the title is the edit title. Resubmit. Withdraw from the banner once on a second test draft.
- DM account: approve the draft (`…/review`) and confirm the hero is active.
- Fit check: use `javascript_tool` on every screen at 1440×900, 1280×720, 1024×700 and 768×1024, in both themes. Record `document.documentElement.scrollHeight - innerHeight` (must be ≤ 0) and, for each `.quiz-content` child, `scrollHeight > clientHeight` (clipping). Choices pages are allowed to scroll inside their region (Ruling 10). Then check one phone pass at 390×800, where scrolling is allowed.
- A system with `creation` (WFRP campaign, if prodcopy has one) still renders its own `SystemDraftForm` on both player pages.
- Console: no errors and no raw i18n keys (uk and en).
- Clean up: delete the test heroes and drafts created during the run, and free the port.
