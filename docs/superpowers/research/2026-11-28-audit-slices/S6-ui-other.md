# S6 — UI (решта): components/** без battle/fx/world/maps, app/campaigns/**

Main HEAD 8e5a03984. Базова лінія: S9-ui-kit (re-audit 2026-11-18). Зміни в scope з 3fdfcfeed: 1610 файлів, +69.8k/-19.7k рядків. Усе нижче — грепи/wc/скрипт підрахунку, без запуску тестів/tsc/eslint.

## 1. Scores

| Вимір | Базова | Зараз | Чому |
|---|---|---|---|
| Якість коду | 7.0 (S9 8.0 лише для kit) | 7.5 | `as any/@ts-` у scope: 4 файли по 1 (AssistantIntentCard, TimeSeriesChartView, BarBreakdownView, print/spells/page); `eslint-disable`: 6 по 1; кругових залежностей 0 (`pnpm cycles`). Мінус: 3 файли >500 рядків і 22 «функції» >120 рядків (див. §5). |
| Декомпозиція | н/д (S8 layering) | 7.0 | Шар api→hook→component дотримано (0 `@/lib/api`/`fetch`/`useQuery` у components+app/campaigns, grep). Але god-JSX: `world/page-client.tsx` 959 р., `ProfileEditor` 517 р. / 472-рядкова функція, `GoalList` 253-рядкова функція, великі page.tsx із прямим prisma. |
| Дублювання / reuse kit | 8.0 (S9) | 8.0 | Raw `<button>/<input>/<select>` лишається ≈0 (`raw-controls-exempt.json` порожній, 3 байти — стара вада виправлена). Тримається; але kit-примітиви недовикористані (tabs 7, confirm-dialog 1, side-sheet 1, fullscreen-overlay 2 споживачі) і є ~93 сирих `<label>` у 49 файлах + 9 інших сирих тегів. |
| Core↔systems | н/д | 8.5 | У components/app/campaigns: 0 `from "@/systems"`, 0 `=== "wfrp"/"homm"/...`; назви систем лише в `components/systems/{registry,install}.ts` (згенеровані корені) та лендингу (маркетинговий контент: `landing/Dice.tsx`, `sections/Systems.tsx`, `template-cards.json`). Мінус: `ratchets/system-surface-exempt.json` +372 рядки з бази — у ньому 9 записів app/campaigns і ~15 components (artifacts/*, abilities/sections/PerformSection) — «поверхня системи» ще просочується в core UI. |

## 2. Findings

### Critical
Немає.

### Important

**I1. `app/campaigns/[id]/dm/world/page-client.tsx` — 959-рядковий моноліт-компонент.**
Файл: 959 р., один `WorldEditorPageClient`, ~30 викликів `t(`, ~20 `className=`, 40 структурних блоків; +755/-194 від бази. Імпортує ~25 компонентів world/ і 6 хуків; сам збирає `legendLayers`, `trailBubble`, `emptyView`, мобільний/десктопний layout (`useMediaQuery`, :77-79), `useWorldSessions/useWorldTravel/useHeroSelection/useTrailView` викликані прямо в компоненті (:100-125), хоча вже є агрегуючий `useWorldEditorPage`. Також є в `ratchets/ui-scale-exempt.json` (разом з ще 67 файлами) і два окремі імпорти з `@/lib/hooks/common` (:41-42).
Fix: винести `WorldEditorDesktopLayout` / `WorldEditorMobileLayout` + `WorldEditorEmptyView` у `components/world/editor/layout/`, а `useTrailView/useWorldTrail/useWorldSessions/useWorldTravel/useHeroSelection` згорнути в `useWorldEditorPage` (або `useWorldEditorOverlays`). Ціль page-client ≤ 250 р. Зусилля M.

**I2. `components/character-profile/ProfileEditor.tsx` — 517 р., одна функція 472 р., 11 хуків, 5 `useTranslations`.**
Файл з ~5 рядків хуків (:46-75): `useProfile`, `useRouter`, `useDmCharacterEditor`, `useCampaignRules`, `useCampaignSystem`, `useCharacterRoster`, `useMemo` (holders) — логіка обчислення `holders`, системних секцій та рендер усіх вкладок в одному місці. Файл змінено +398/-259 від бази.
Fix: розщепити на секції (`ProfileEditorIdentity`, `…Rules`, `…Holders`) + хук `useProfileEditorModel`; `holders` у `lib/utils/character-profile/`. Зусилля M.

**I3. `components/character-profile/story/GoalList.tsx` (новий, 291 р.) — функція 253 р. з локальним draft-state, ордеруванням, правами й рендером.**
:38-60: сортування `goals` (`ORDER`), `canEdit`, `useState<{…}>` draft, `useConfirm`, `useCharacterGoals` в одному компоненті. Права `isDM || (isOwner && author===PLAYER)` — доменне правило в UI.
Fix: `lib/utils/character-profile/goals.ts` (`sortGoals`, `canEditGoal`), `GoalRow` + `GoalEditor` + `useGoalDraft`. Зусилля S–M.

**I4. Прямий prisma/SQL-доступ і величезні запити в page.tsx.**
`app/campaigns/page.tsx` (394 р.): 4 виклики `prisma.*` (:78,104,122,133), розгорнутий тип `Awaited<ReturnType<typeof prisma.campaign.findMany<…>>>` (:76-90), ручна обробка `P1001` (:178-182) і локальна `cover()` розмітка (:70-74). `app/campaigns/[id]/page.tsx` (398 р.) та ~10 `dm/**/[id]/page.tsx` теж викликають `prisma.*` напряму (grep: 12 файлів). У `lib/server/campaigns/` вже є `dashboard.ts`, `read-campaign.ts` — туди й треба.
Fix: `lib/server/campaigns/list-for-user.ts` (campaigns+templates+demo в одному), page.tsx ≈ fetch + render; error-мапінг P1001 у `lib/server/db-errors`. Зусилля M.

**I5. `system-surface-exempt.json` росте: +372 рядки від бази; у ньому core UI (artifacts/ArtifactForm 9, ArtifactCreateForm 6, ArtifactEditForm 6, print/skills/page.tsx 9, PerformSection тощо).**
Ratchet мав би лише скорочуватись; артефакти/навички — спільні core-сутності, що досі читають/пишуть «поверхню» системи напряму.
Fix: пройти по записах app/campaigns+components/artifacts, перенести в `systemUiOf`/slot, зменшити лічильник. Зусилля M.

### Minor

- **M1. Kit недовикористаний.** Споживачі (components+app+systems): `ui/tabs` 7, `ui/confirm-dialog` 1 (є ще `useConfirm` у ~10 місцях — два шляхи підтвердження), `ui/side-sheet` 1, `ui/fullscreen-overlay` 2, `ui/popover` 9. Fix: вирішити, чи `confirm-dialog` лишається публічним, або злити з `useConfirm`; видалити мертві примітиви. S.
- **M2. Самописні a11y-патерни поза kit.** `role="tablist"` `components/abilities/flow/AbilityChips.tsx:37` (є `ui/tabs`, `HudChipTabs`); `role="dialog"` `components/dice/DiceRoller.tsx:53` (є `FullscreenOverlay`/`ResponsiveDialog`); `role="listbox"` `scenario/editor/rich-text/MentionList.tsx:58` (допустимо — Tiptap-suggestion, потрібен коментар). Fix: DiceRoller → `FullscreenOverlay`, AbilityChips → `Tabs`. S.
- **M3. ~93 сирих `<label>` у 49 файлах + 9 `<textarea>/<details>/<table>`** поза kit (ESLint raw-controls їх не покриває — як і в S9). Fix: розширити правило на `textarea|details|label`, мігрувати на `LabeledInput`/`Label`. M.
- **M4. Toggle/chip: 40 файлів з `aria-pressed`; ~20 без `HudToggleChip/HudSegmented/ui/switch/OptionButton`** (напр. `show/editor/AudiencePicker.tsx` — ручні `Button aria-pressed` ×2, `spells/book/SchoolTabs.tsx`, `LevelBookmarks.tsx`, `scenario/editor/chrome/ScenarioToolbar.tsx`, `show/editor/TrackPicker.tsx`, `character-profile/tabs/SlotPips.tsx`). Більшість на kit `Button/HudButton`, тож візуальної дивергенції мало — але семантика toggle продубльована. Fix: `HudToggleChip`/`HudSegmented` там, де це «вибір одного з N». S–M.
- **M5. Модальні форми: 69 файлів з Dialog/ResponsiveDialog, 36 `*Dialog.tsx` з локальним `useState` для форми** (`show/editor/SlideDialog.tsx` 6, `character-profile/stash/ItemDialog.tsx` 6 + 142-рядкова функція, `soundboard/library/SoundEditDialog.tsx` 4, `ai/assistant/AssistantReview.tsx` 4). Спільного `useDialogForm`/`FormDialog` немає — патерн draft+save+pending повторюється. Fix: `components/common/dialogs/FormDialog` + `useDraftState` у lib/hooks/common. M.
- **M6. Великі файли/функції.** Файли >500: `world/page-client.tsx` 959, `landing/sections/CombatDemo.tsx` 536, `ProfileEditor` 517. Файли 330–500 (17 шт.): LandingFog 453, AuthScreens 407, ArtifactForm 398, `[id]/page.tsx` 398, `campaigns/page.tsx` 394, SpellFormEffects 390, ChoicesEditor 383, SourceSyncDialog 372, CampaignSettingsDialog 358, LimitsSection 356, SummonInlineEditor 350, SpellFormPowerFields 343, ChoiceListEditor 343, systems/types.ts 337, ScenarioEditor 337, RecipeGallery 331. Функції >120 (грубий підрахунок): ProfileEditor 472, LandingFog 311, ScenarioGraph 272 (:45, при цьому файл змінено лише +11/-6 — давній борг), RecipeGallery 266 (новий файл), GoalList 253, CombatDemo 240, TemplatePicker 221, NewCampaignForm 180, MagicTab 173, InventoryTab 173, NotificationBell 153, ItemDialog 142, AuthScreens 138, RecordDialog 134, DmPlaylist 134, GraphToolbar 127, JoinCampaignDialog 127. Лендинг (LandingFog/CombatDemo) — canvas/демо, допустимий виняток.
- **M7. `RecipeGallery` (331 р., новий, 15 хуків) і `RecipeForm.tsx:107` локальний `const clamp`** — є `lib/utils` clamp (перевірити `rg "export const clamp" lib/utils`). S.
- **M8. `localStorage` напряму в `components/notifications/NotificationsHost.tsx` і `components/systems/SystemGate.tsx`** (SystemGate: `window.location.reload()` :40 — побічний ефект у компоненті; ще й `eslint-disable`). Fix: `useLocalStorageState` у lib/hooks/common (якщо є) та хук `useSystemReload`. S.
- **M9. Папки >12 файлів у flat-вигляді:** `components/ui` 32 (kit, ок), `landing` 20, `character-profile/sheet` 19, `admin` 17, `abilities/fields` 17, `layout` 16, `spells/form/effects/editors` 15, `landing/sections` 14, `hud/page` 14. Регрупування S.
- **M10. `ui-scale-exempt.json` 68 записів (82 з лічильниками)** включно з новими RecipeGallery і world page-client — ratchet не скорочується разом з новим кодом. Фіксувати при розбитті I1/M6.
- **M11. Пропс-бюджет:** `props-budget-exempt.json` лише 6 записів (3 у scope: AbilityListEditor 9, NestedEffectsEditor 9, HudForm 10) — добре, нових не додається.

## 3. Top 5 fixes

1. **Розбити `world/page-client.tsx` (959 р.)** на layout-компоненти та згорнути зайві хуки в `useWorldEditorPage` — M.
2. **`ProfileEditor` + `GoalList`**: винести модель у хуки та pure-логіку (`holders`, `sortGoals`, `canEditGoal`) у `lib/utils/character-profile/` — M.
3. **Прибрати prisma з `app/campaigns/page.tsx` і ~11 dm/**/page.tsx** у `lib/server/campaigns/*` — M.
4. **Звузити `system-surface-exempt.json` (артефакти, print/skills)** через slots/`systemUiOf` — M.
5. **`FormDialog`/`useDraftState` + міграція 36 діалогів-форм; розширити `raw-controls` на label/textarea/details** — L (по одному домену за раз).

## 4. Що в порядку (для ваги)

- Шар api/hook/component: 0 порушень (`@/lib/api`, `fetch(`, `useQuery`, `queryClient` у scope).
- Core↔systems: 0 імпортів `@/systems`, 0 літералів систем у core UI; `system-imports-exempt.json` порожній, `system-literals-exempt.json` — лише 3 скрипти.
- Цикли: `pnpm cycles` → 0 SCC.
- Raw-controls: baseline порожній (було 3).
- Kit має широке прийняття: `select-field` 140, `switch-field` 28, `disclosure` 23, `accordion` 8 споживачів.

## 5. Measurements

- Scope: ≈82.8k рядків TS/TSX (без тестів), files >500: 3; 330–500: 17; функцій >120 (евристика за відступом): 22.
- Page-clients/pages: найбільші — dm/world 959, `[id]/page.tsx` 398, `campaigns/page.tsx` 394, scenario/[pageId] 280, characters 218, artifacts 190.
- `as any|as unknown as|@ts-` : 4 файли ×1; `eslint-disable`: 6 файлів ×1 (SystemGate, useRulesSection, RulesBook, WhatsNewDialog, Faq, scenario/[pageId]/page-client).
- Сирі теги поза kit: `<label>` 93/49 файлів; `<label|textarea|details|dialog|table>` разом 102/58.
- Ratchets: raw-controls 0, system-imports 0, system-literals 3, props-budget 6, ui-scale 68 (ключів), system-surface +372 рядки від бази.
- Прямий prisma у `app/campaigns/**/page.tsx`: 12 файлів.
- Не перевірено: візуальна відповідність, точність евристики довжини функцій (arrow-функції всередині файлу можуть завищувати), реальний прохід ESLint.
