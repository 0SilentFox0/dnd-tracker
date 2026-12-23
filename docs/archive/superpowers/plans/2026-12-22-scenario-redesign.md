# План: редизайн сценарію («Рукопис за пультом»)

Спека: [2026-12-22-scenario-redesign.md](../specs/2026-12-22-scenario-redesign.md). Прототип: `scratchpad/scenario-redesign/prototype.html` (поза git; перед стартом скопіювати в `.superpowers/sdd/scenario-redesign/prototype.html` у worktree як еталон для живих перевірок).

Гілка `feat/scenario-redesign`, окремий worktree (`../dnd-tracker-scenario-redesign`). Кожен етап — окремий коміт-набір, мерджиться в **локальний** `main` після свого DoD. `git push origin main` — лише після закриття епіка і явного «так» власника; перед push гілки (preview-білд) спитати.

## Прийняті дефолти (відкриті питання спеки §13, рекомендації без окремої відповіді)

| # | Дефолт | Де впливає |
|---|---|---|
| D1 | Власна обкладинка сцени = нове поле `content.cover?: { deckId, slideId } \| { url }` у JSON, **без міграції** (як `section.icon`); фолбек: перший слайд рядка → `default-banner.webp` | етап 1 (схема, `sceneCover`), етап 4 («Змінити банер») |
| D2 | Окремої «Хроніки» для гравця немає; `StoryChapters` у профілі отримує нову типографіку | етап 1 |
| D3 | Секрет — `--shade` (фіолет) + замок + штрихове підкреслення, не червоний | етап 1 |
| D4 | Три зони від 1100 px (відхилення від D-C, рішення 3); нижньої панелі немає ніде | етапи 2–3 |

## Ролі й правила виконання

- Імплементація — **Sonnet**-субагенти; живі браузерні прогони — Sonnet; **Opus** — лише фінальне рев'ю епіка (і повторне рев'ю після фіксів — Sonnet).
- Виконавці **не запускають** повний набір: лише `pnpm test:related <files>` / `pnpm test:changed`, `pnpm exec eslint --fix <touched files>` або `pnpm lint:dirs --changed main <dir>`, `pnpm cycles`, `pnpm exec tsc --noEmit` (з `NODE_OPTIONS=--max-old-space-size=8192`). Один повний `pnpm test:run` — перед мерджем останнього етапу в local main.
- Дрібні задачі всередині етапу групуються по 2–3 в одну диспетчеризацію (позначено «Пакет»).
- Живі перевірки: `pnpm build && pnpm start` (не dev), Sonnet-субагент у Chrome; ширини 390 / 1280 / 1920 через same-origin iframe (resize_window не міняє viewport); палітри tavern і parchment; порівняння з прототипом і двома референсами (`~/Downloads/Echoes of the Remembering Forest-2.png`, `~/Downloads/Curse of Ashenwood_ The Lost Village-1.png`). Тестові бої/сцени після прогону видаляти.
- Нові коментарі — лише англійською і лише «чому»; кирилиця тільки в `messages/uk`.

## Ассети

Використати наявні файли (додані власником, ще не закомічені — закомітити в етапі 1): `public/scenario/default-banner.webp` (2400×800, 95 КБ) і `public/scenario/default-thumb.webp` (480×480, 12 КБ). Плейсхолдера немає. Фон-силует, рамки, компас — inline-SVG.

## i18n (спільне для всіх етапів)

Новий namespace **`scenarioDesk`**:
- `messages/uk/scenarioDesk.json`, `messages/en/scenarioDesk.json`;
- `global.d.ts`: `import type scenarioDesk from './messages/uk/scenarioDesk.json'` + `scenarioDesk: typeof scenarioDesk` в `AppConfig.Messages` (без цього tsc падає, урок `showEditor`);
- `lib/utils/rules/systems/meta.ts`: `PackKey` += `'scenarioDesk'`;
- `lib/i18n/route-scopes.ts`: `PACKS.scenarioDesk = ['scenarioDesk']`; маршрут `'[id]/dm/scenario': [...STORY_DASHBOARD, 'ai', 'scenarioDesk']`;
- `lib/i18n/core-namespaces.ts` — додати, якщо там перелічені всі namespace (перевірити, як для `showEditor`);
- `lib/i18n/test/route-budgets.ts`: `'[id]/dm/scenario'` 55.58 → виміряне значення + ≤ 0.5 KB запасу (рахувати після кожного етапу, що додає ключі);
- ключі для гравця (`StoryChapters`) — у `characterProfile.story.*`, без нового пакета на маршруті профілю.

Ключі по етапах вказано нижче; `scenario.json` не росте (там ~0 запасу).

---

## Етап 1. Візуальна мова книги + банер (M, Sonnet)

**Мета:** нові токени й орнаменти, `SceneBanner` з фолбеком, бейдж глави, буквиця в рамці, блоки, секрет-стиль, налаштування Aa; гравцеві — та сама типографіка. Лейаут ще старий, тож етап мерджиться незалежно.

**Створити**
- `lib/utils/scenario/cover.ts` — `sceneCover(content: ScenarioContent): SceneCover`, де `SceneCover = { kind: 'cover' | 'slide'; deckId: string; slideId: string } | { kind: 'url'; url: string } | { kind: 'default' }`; константи `DEFAULT_SCENE_BANNER = '/scenario/default-banner.webp'`, `DEFAULT_SCENE_THUMB = '/scenario/default-thumb.webp'`, `DEFAULT_BANNER_POSITION = '62% 42%'`.
- `lib/utils/scenario/numbering.ts` — `sectionNumber(sceneOrder: number, sectionIndex: number): string` (`"5.1"`); `sceneOrderOf(pages, pageId)` на основі `groupIndex` з `index-groups.ts`.
- `lib/hooks/scenario/useReaderPrefs.ts` — `{ size: 'S'|'M'|'L'|'XL'; notes: boolean }`, на `storage-value` (`lib/hooks/common/storage-value.ts`); експорт у `lib/hooks/scenario/index.ts`.
- `components/scenario/desk/ornaments.tsx` — `BadgeFrame`, `CapFrame`, `StarDivider`, `CompassMark`, `AtmoSilhouette` (inline-SVG, кольори через `currentColor`/CSS-змінні).
- `components/scenario/desk/SceneBanner.tsx` — пропси `{ cover: SceneCover; badge: string; title: ReactNode; tools?: ReactNode }`; `next/image` з `fill`, `priority`, `sizes="(max-width: 860px) 100vw, 60vw"`; слайд — через наявний `SlideThumb`/джерело зі `lib/hooks/show` (`useDeck`), без нового запиту, якщо колода вже в кеші.
- `components/scenario/book/ReaderSettings.tsx` — Popover (`components/ui/popover`) + `HudSegmented` (S/M/L/XL, нотатки так/ні, тема — наявний `theme` з page-client).
- `components/scenario/desk/scenario-desk.css` — змінні `--sd-*` (темна/світла; мапінг на `--hud-*`/`--palette-*` у `html[data-palette]`), `.sd-banner`, `.sd-badge`, `.sd-cap`, `.sd-block-*`, `.sd-hint`, `.sd-secret`.

**Змінити**
- `lib/schemas/scenario.ts` — `scenarioContentSchema` += `cover` (optional, `{ deckId, slideId }` або `{ url }`, url — лише `https:` або власне сховище, як у `rich-doc-images.ts`); `types/scenario.ts` — `ScenarioContent.cover?`.
- `components/scenario/page/ScenarioPageView.tsx` — шапка розділу: `BadgeFrame` + `sectionNumber`, `StarDivider` замість `.sb-sec-orn`; поточний рядок — золота риска.
- `components/scenario/page/ScenarioRichText.tsx` — `secret` → `.sd-secret` з іконкою `Lock` (lucide) і `title`; `readAloud` — мітка «◆ Читати вголос» + `CapFrame` для першої літери; `callout` `hero`/`choice`/`goal` → класи блоків.
- `components/scenario/book/scenario-book.css` — прибрати `--blood` з активних станів, крапкову текстуру, 1800/2400-костилі; `.secret` → `--shade`.
- `components/character-profile/story/StoryChapters.tsx` — `BadgeFrame` + `CapFrame`, кегль із `useReaderPrefs`.
- `app/(app)/campaigns/[id]/dm/scenario/[pageId]/page-client.tsx` — `SceneBanner` над `ScenarioPageContent`/`ScenarioEditor`, `ReaderSettings` у `ScenarioBar` (тимчасово, етап 2 переносить на банер).

**Перевикористання:** `SlideThumb`, `useDeck`, `HudSegmented`, `HudIconButton`, `Popover`, `Tooltip`, `storage-value`, `groupIndex`, `SectionIcon`, `useAppDark`.

**i18n `scenarioDesk`:** `banner.alt` (`{title}`), `banner.change`, `badge.chapter` (`Глава {scene} · Розділ {section}`), `reader.title`, `reader.size`, `reader.sizes.{S,M,L,XL}`, `reader.notes`, `reader.theme`, `readAloud`, `secret.hint`. `characterProfile.story.{readerSize}`.

**Пакети:** (a) `cover.ts` + `numbering.ts` + схема + тести; (b) `ornaments.tsx` + css + `ScenarioRichText`/`ScenarioPageView`; (c) `SceneBanner` + `ReaderSettings` + `useReaderPrefs` + `StoryChapters` + page-client.

**Тести**
- `lib/utils/scenario/__tests__/cover.test.ts`: є `cover` → `cover`; немає `cover`, є рядок зі слайдом → перший такий; немає нічого → `default`; `cover.url` з `javascript:` відхиляє схема.
- `lib/utils/scenario/__tests__/numbering.test.ts`: `sectionNumber(5,0) === '5.1'`; порядок сцен з арками з `groupIndex`; герої/нотатки не нумеруються.
- `lib/hooks/scenario/__tests__/useReaderPrefs.test.ts`: дефолт M/notes=true; запис/читання; збій `localStorage` → дефолт.
- `components/scenario/__tests__/scenario-page-view.test.tsx` (оновити): бейдж `5.1`; секрет має `title` і клас `sd-secret`; `readAloud` має мітку.
- `components/scenario/desk/__tests__/scene-banner.test.tsx`: `default` — `img` з `src` дефолтного банера, `object-position: 62% 42%`, `alt=""`; `slide` — `img` з `alt=""` (декоративний), `url` власної обкладинки — `alt` з назвою.
- Наявні: `scenario-rich-text.test.tsx`, `scenario-intl.test.tsx`, `StoryChapters`-тести профілю.

**Ratchets/ESLint:** `ui-scale` (нові класи — лише шкала 12/14/16/18/22/28/40; виняток — кегель книги через CSS-змінну `--fs`, не Tailwind); `cyrillic-comments` — без кирилиці в коді; `ui-layers` — `components/scenario/desk` — доменний шар, імпортує `ui`/`hud`/`common`/`show` (як зараз `scenario/play`); `utils-no-server-imports` — `cover.ts` чистий.

**DoD:** тести вище зелені (`test:related`), eslint по `components/scenario lib/utils/scenario lib/hooks/scenario components/character-profile`, tsc, `scope-size` для маршруту; **живий прогін**: сторінка сцени без слайдів (дефолтний банер: замок видно на 390 і 1280, заголовок читається), зі слайдом, з `cover`; профіль героя гравця; 390/1280 × tavern/parchment; порівняння банера, бейджа, буквиці, блоків з прототипом.

---

## Етап 2. Desk-оболонка і ліва зона (M, Sonnet)

**Мета:** сітка `rail | сцени | центр | контекст`, атмосферний фон, ліва зона «Сцени» з мініатюрами й вкладеними розділами, «на весь екран», хоткеї, шухляди на вузьких; права зона поки містить старий вміст (`ScenarioShowDock` переїжджає в неї без змін вигляду, лише `placement`).

**Створити**
- `components/scenario/desk/ScenarioDesk.tsx` — пропси `{ zones: { scenes: ReactNode; context?: ReactNode }; focus: boolean; children }`; CSS grid, `@container`, `AtmoSilhouette`.
- `components/scenario/desk/SceneChapters.tsx` — пропси `{ campaignId; current: ScenarioPage; mode: 'read' | 'edit'; drawer: { open; onOpenChange }; onPick(sectionId) }`; дані — `useScenarioPages` (список сцен), `sceneOrderOf`, `sectionDone`/`playedLookup`, `useActiveSection`; мініатюра — `sceneCover` → `SlideThumb` або `DEFAULT_SCENE_THUMB`.
- `components/scenario/desk/SceneCard.tsx` — картка сцени (мініатюра 66×50, назва, «Глава n · m розділів», статус) — щоб `SceneChapters` лишався ≤ ~150 рядків.
- `lib/hooks/scenario/useDeskKeys.ts` — `J/K` розділ, `[ ]` сцена, `T` шухляда сцен, `H` сайдбар, `F` весь екран, `E` редагувати, `?` шпаргалка; на основі `lib/hooks/common/shortcut-guard.ts` (ігнор полів/contenteditable).
- `components/scenario/desk/DeskKeysDialog.tsx` — `ResponsiveDialog` зі шпаргалкою.

**Змінити**
- `[pageId]/page-client.tsx` — `ScenarioBook` → `ScenarioDesk`; `tocInline`/`ScenarioToc` → `SceneChapters`; Aa/тема/весь екран переїжджають у `SceneBanner tools`; `ScenarioBar` → хлібні крихти + редагувати + кнопка сайдбара (<1100).
- `components/scenario/book/ScenarioBar.tsx` — пропси `{ crumbs; actions; menu; panel? }` (≤7), `toc`/`nav`/`notes` прибрати (переїхали).
- `components/scenario/page/ScenarioPageView.tsx` — на ≤860 `‹ 5.1 / 5.6 ›` поруч із «Зіграно».
- `components/scenario/skeleton/ScenarioPageSkeleton.tsx` — три зони через `LoadingState`.
- `components/scenario/play/ScenarioShowDock.tsx` — тимчасовий проп `placement: 'dock' | 'rail'` (`rail` = рендер у правій зоні без sticky), щоб етап мерджився без регресії гри.

**Видалити:** `components/scenario/book/ScenarioLayout.tsx` (замінює `ScenarioDesk`), експорт з `components/scenario/index.ts`; `ScenarioToc` лишається для індексу/редактора до етапу 4 (перевірити `grep -rn ScenarioToc`), потім видалити.

**Перевикористання:** `SideSheet` (шухляди), `ResponsiveDialog`, `useMediaQuery`, `useCssVarHeight`, `useSceneNeighbours`, `useScenarioPages`, `useActiveSection`, `useSectionCollapse`, `useReducedMotion`, `HudIconButton`, `Tooltip`.

**i18n `scenarioDesk`:** `crumbs.{campaign,scenario}`, `scenes.title`, `scenes.back`, `scenes.meta` (`Глава {n} · {count} розділів`), `scenes.draft`, `scenes.played`, `sections.onScreen`, `sections.nav` (`{current} / {last}`), `focus.on/off`, `panel.open`, `keys.title`, `keys.*` (8 рядків).

**Пакети:** (a) `ScenarioDesk` + css + skeleton; (b) `SceneChapters` + `SceneCard`; (c) `useDeskKeys` + `DeskKeysDialog` + page-client/`ScenarioBar`.

**Тести**
- `components/scenario/desk/__tests__/scene-chapters.test.tsx`: активна сцена розгорнута з розділами; зіграні — `✓` і `data-done`; клік по розділу викликає `onPick`; `mode='edit'` показує «+ Розділ».
- `lib/hooks/scenario/__tests__/useDeskKeys.test.ts`: `J` в `input` ігнорується; `F` перемикає focus; `?` відкриває шпаргалку.
- `app/(app)/campaigns/[id]/dm/scenario/__tests__/page.test.tsx` і `page-client-ai.test.tsx` — оновити під нову оболонку (AI поки відкривається як раніше).
- `components/scenario/__tests__/scenario-bar.test.tsx`, `scenario-toc.test.tsx` — оновити/перенести.

**Ratchets:** `import-cycles` (`desk` ↔ `page` — не імпортувати `page-client`-рівень у `desk`); `ui-layers`; демо-тури: `data-tour="scenario.section|notes"` зберегти, перевірити `messages/*/demoTours.json` і `messages/en/help.json` (там згадка `scenario.dock`).

**DoD:** test:related, eslint по папках, tsc, cycles; **живий прогін** 390/1280/1920 × 2 палітри: шухляди, весь екран, хоткеї, скрол до розділу не ховається під шапкою (`scroll-margin-top`), друк (зони приховані).

---

## Етап 3. Правий сайдбар і видалення нижньої панелі (L, Sonnet)

**Мета:** `SceneContextPanel` як єдине місце керування грою; `ScenarioShowDock` і `useShowDockExpanded` видалено.

**Створити**
- `components/scenario/desk/SceneContextPanel.tsx` — пропси `{ campaignId; page; play?: ScenarioPlay; layout: 'rail' | 'sheet' }`; обгортає все в `AudioPlayerProvider host={useShowAudioHost(...)}` (як `ScenarioShowDock` зараз).
- `components/scenario/desk/context/SessionHead.tsx` — «● Сесія триває hh:mm:ss» (`useActiveSession`, `useNow`), гравці онлайн (наявне джерело присутності — перевірити `lib/hooks/call`/`usePusherChannel`; якщо немає дешевого джерела — показувати лише сесію, без нового запиту).
- `components/scenario/desk/context/QuickActions.tsx` — «Далі: n.m» (`J`), «Почати бій» (`play.startBattle`/`RowPlayControls`-логіка для поточного рядка), «Кидок» (`components/dice`/`useDiceRoller`), «Нотатка» (нотатка сесії — `lib/hooks/sessions`; якщо API немає — пункт прихований і задача в хвости).
- `components/scenario/desk/context/MediaTab.tsx` — «Слайди» (велике прев'ю = `ShowNowCard`/`SlideThumb`, `ShowTransport`, `ShowDeckStrip orientation="grid"`), «Музика» (`AudioDock` + перемикач **звук / без звуку** біля гучності, `M`).
- `components/scenario/desk/context/BattleTab.tsx`, `LocationTab.tsx` — бої сцени з `useScenarioIndex`, `ShowWorldControls`.

**Змінити**
- `[pageId]/page-client.tsx` — `zones.context = <SceneContextPanel layout={wide ? 'rail' : 'sheet'} />`; `<1100` — `SideSheet` за кнопкою шапки; AI-панель, сутності, конспект — у меню «⋯» як `SideSheet` (`ScenarioAiPanel` отримує `variant: 'sheet'`, прибрати `sb-with-ai`/`padding-right`).
- `components/scenario/page/ScenarioAiPanel.tsx` — `variant`.
- `components/scenario/book/scenario-book.css` — видалити `.sb-show-*`, `--sb-dock-h` з розрахунків висот.

**Видалити:** `components/scenario/play/ScenarioShowDock.tsx`, `components/scenario/play/__tests__/scenario-show-dock.test.tsx`, `lib/hooks/scenario/useShowDockExpanded.ts` (+ експорт і тест, якщо є), CSS `.sb-show-dock*`. Логіку `useShowKeys(play.control, { KeyN: nextRow })` і `scrollToRow` перенести в `SceneContextPanel` (тест переноситься).

**Перевикористання:** `ShowControlRail`-частини (`ShowNowCard`, `ShowTransport`, `ShowDeckStrip`, `ShowWorldControls`), `AudioDock`, `AudioPlayerProvider`, `SoundboardPanel` (у «Музиці» під треками, згорнуто), `useShowAudioHost`, `useShowKeys`, `useActiveSession`, `useNow`, `HudTabs`, `HudPanel`, `SideSheet`, `useScenarioIndex`.

**i18n `scenarioDesk`:** `side.session`, `side.players`, `side.quickActions`, `side.next` (`Далі: {n}`), `side.startBattle`, `side.roll`, `side.note`, `side.panel`, `tabs.{media,battle,location}`, `media.slides`, `media.changeSlide`, `media.addSlide`, `media.music`, `media.soundOn`, `media.soundOff`, `media.soundHint`, `battle.open`, `battle.done`, `location.show`, `more.{entities,summary,ai}`. Ключі `scenario.dock.*` видалити з обох локалей (перевірити grep на використання).

**Пакети:** (a) `SceneContextPanel` + `SessionHead` + `QuickActions`; (b) `MediaTab` + `BattleTab` + `LocationTab`; (c) page-client, `ScenarioAiPanel variant`, видалення доку й css.

**Тести**
- `components/scenario/desk/__tests__/scene-context-panel.test.tsx`: без гри (`play` undefined) — лише вкладки, швидкі дії «Почати бій» вимкнено; `N` показує наступний рядок зі слайдом і скролить; `M` перемикає звук (`aria-pressed`); «Далі» на останньому розділі вимкнено; `layout='sheet'` рендериться без sticky.
- `media-tab.test.tsx`: стрічка показує слайди колоди сцени; «на екрані» підсвічено; демо (`readOnly`) — транспорт вимкнено.
- `page-client-ai.test.tsx`: AI відкривається як sheet; немає `padding-right`.
- Наявні: `RowPlayControls.test.tsx`, `useShowKeys.test.tsx`, `components/show/stage/rail/__tests__/*`.

**Ratchets:** `ui-layers` (scenario → show/audio/soundboard — дозволено, як у `ScenarioShowDock`); `import-cycles`; `scope-size` (найбільший приріст ключів — переміряти бюджет).

**DoD:** test:related по `components/scenario components/show lib/hooks/scenario`, eslint, tsc, cycles; **живий прогін з двома акаунтами** (DM на `localhost:3000`, гравець на `127.0.0.1:3000`): показ слайда, шторка, наступний рядок, звук для гравців, музика, бій із сайдбара, світова мапа; 390 (шухляда) / 1280 / 1920; порівняння сайдбара з прототипом.

---

## Етап 4. Редактор (L, Sonnet)

**Мета:** тулбар на іконках з tooltip/хоткеями, `SectionInspector` у правій зоні, структура з dnd у лівій, «Змінити банер».

**Створити**
- `components/scenario/editor/chrome/SectionInspector.tsx` — пропси `{ campaignId; page: ScenarioPage; section: ScenarioSection | null; actions: { patchSection; patchPage } }`; вміст — `SectionHeaderEditor` (назва/іконка), `SectionTrackDialog`-вміст інлайн (трек), маркер (`MarkerPicker` з `scenario.markerPicker`), `RevealSettings` (герої), блок «Сторінка» (вміст `PagePropertiesDialog`, `LegendColorPicker`), «Слайди сцени» (мініатюри + додати → `SlidePickerDialog`).
- `components/scenario/editor/chrome/CoverPicker.tsx` — «Змінити банер»: вибір слайда (`SlidePickerDialog`) або скидання до фолбеку; пише `content.cover`.

**Змінити**
- `components/scenario/editor/chrome/ScenarioToolbar.tsx` — кнопки → `HudToolTile variant="compact"` (`components/hud/tool/HudToolTile.tsx`) з `label: { name, hint, hotkey }`; групи: B I | секрет | вголос, мова, блок▾, таблиця, зображення, @ | undo/redo.
- `components/scenario/editor/ScenarioEditor.tsx` — у `ScenarioDesk`: ліва зона `SceneChapters mode="edit"`, права — `SectionInspector` (активний розділ із `useActiveSection`/фокусу клітинки); `<1100` — інспектор у `SideSheet` (кнопка ⚙ у шапці).
- `components/scenario/desk/SceneChapters.tsx` — `mode='edit'`: `@dnd-kit/sortable` (вже в deps) для розділів, `Alt+↑/↓` на сфокусованому пункті; `OrderButtons` лишаються в шапці розділу як запасний шлях.
- `components/scenario/editor/rows/ScenarioEditorSection.tsx` — `SectionHeaderEditor` переїжджає в інспектор, у центрі лише заголовок-інпут.
- Гарячі клавіші Tiptap: `components/scenario/editor/rich-text/extensions.ts` — `Mod-Shift-x` секрет, `Mod-Alt-r` вголос, `Mod-Alt-q` мова (перевірити наявні, не дублювати); `Mod-s` — примусове збереження (`useScenarioDraft`).

**Видалити:** `components/scenario/book/ScenarioToc.tsx` і `components/scenario/__tests__/scenario-toc.test.tsx`, якщо після етапу 2/4 більше не імпортується (grep); діалоги, чий вміст повністю переїхав в інспектор, лишити як обгортки лише якщо ще використовуються (`PagePropertiesDialog` — з індексу).

**Перевикористання:** `HudToolTile`, `SectionHeaderEditor`, `RevealSettings`, `LegendColorPicker`, `SlidePickerDialog`, `BattlePickerDialog`, `SaveStatus`, `OrderButtons`, `RowBindings` (без змін, у рядку), `useScenarioEditSession`, `useScenarioDraft`, `@dnd-kit/sortable` (як `components/show/editor` filmstrip).

**i18n:** `scenarioDesk.inspector.{section,page,name,icon,track,marker,reveal,slides,legend,type}`, `scenarioDesk.cover.{change,reset,fromSlide}`; підписи інструментів — наявні `scenario.toolbar.*` + нові `scenarioDesk.tools.*Hint`.

**Пакети:** (a) `ScenarioToolbar` на `HudToolTile` + хоткеї Tiptap; (b) `SectionInspector` + `CoverPicker`; (c) dnd у `SceneChapters` + `ScenarioEditor`-розкладка.

**Тести**
- `components/scenario/editor/__tests__/section-inspector.test.tsx`: зміна іконки/треку/розкриття викликає `patchSection`; без розділу — підказка; герой показує `RevealSettings`.
- `cover-picker.test.tsx`: вибір слайда пише `cover`; «Скинути» видаляє поле.
- `scene-chapters.test.tsx` (+): `Alt+↓` міняє порядок; dnd-подія (`@dnd-kit` test utils, як у `components/show/editor/__tests__`) викликає reorder.
- Наявні: `scenario-editor.test.tsx`, `section-header-editor.test.tsx`, `reveal-settings.test.tsx`, `row-bindings.test.tsx`, `extensions.test.ts`, `rich-text-editor.test.tsx`.

**Ratchets:** `ui-scale` (тулбар на kit-компонентах зменшує винятки); `import-cycles`; ESLint `no-restricted-imports` (діалоги лише `ResponsiveDialog`).

**DoD:** test:related по `components/scenario/editor components/scenario/desk`, eslint, tsc; **живий прогін**: створити розділ, перетягнути, змінити іконку/трек, секрет `Ctrl+Shift+X`, змінити банер, автозбереження і версії; 390/1280 × 2 палітри; порівняння з прототипом (режим «Редагування»).

---

## Етап 5. Телефон/планшет, друк, a11y (M, Sonnet)

**Мета:** доведення вузьких ширин і доступності, без нової функціональності.

**Змінити:** `scenario-desk.css`/`scenario-book.css` (банер 190 px, бейдж/заголовок, буквиця 64 px, нотатки під рядком у згортному блоці ≤860, тулбар-скрол, шухляди на всю ширину ≤640), `ScenarioPageView` (згортні нотатки, `aria-expanded`), `SceneChapters`/`SceneContextPanel` (`nav`/`aside aria-label`, `aria-current="location"`, `aria-live` для «на екрані»), `@media print` (зони, банер, сайдбар приховані; один стовпець + нотатки).

**Тести:** `scenario-page-view.test.tsx` (+ нотатки згортаються з `aria-expanded`); `ScenarioSkeletons.test.tsx`.

**DoD:** **живий прогін** 320/390/540/860/1100/1280/1920/2560 × tavern/parchment (+ ручна тема книги), контраст ≥ 4.5:1 на банері під заголовком (devtools), друк (preview), `prefers-reduced-motion`. Пакет: усе одним диспатчем.

---

## Етап 6. Закриття епіка (S)

- Один повний `pnpm test:run` (Sonnet), `pnpm test:ratchets`, `pnpm cycles`, tsc; виправити падіння.
- `/simplify` на дифі гілки (1–2 агенти).
- **Opus**: фінальне рев'ю всього диф-у; фікси — Sonnet, повторне рев'ю — Sonnet.
- Фінальний живий прогін (Sonnet): обидва режими, гра з вікном гравця, 390/1280/1920, обидві палітри, порівняння з прототипом і референсами; тестові дані видалити.
- Документація: `docs/architecture/show.md` (розділ про сценарій: сайдбар замість доку, хоткеї), `docs/architecture/ui-layers.md` (папка `components/scenario/desk`), `docs/architecture/i18n.md` (namespace `scenarioDesk`), `docs/STATUS.md` (рядок епіка, хвости).
- Онбординг (user-facing): запис у `lib/onboarding/whats-new.ts` + `whatsNew.scenarioDesk` в `messages/uk/whatsNew.json` і `messages/en/whatsNew.json`; оновити довідку `help/dm-scenario-show` (`messages/*/help.json`: прибрати док, описати сайдбар і хоткеї).
- Мердж у **локальний** `main`; у merge-коміті `git mv` спеки й плану в `docs/archive/superpowers/{specs,plans}/`. Worktree видалити після мерджу. Push у `main` — лише після явного «так».

## Оцінка

| Етап | Складність | Диспатчі (Sonnet) | Живий прогін |
|---|---|---|---|
| 1 Візуальна мова + банер | M | 3 | так |
| 2 Desk + ліва зона | M | 3 | так |
| 3 Сайдбар, без доку | L | 3 | так (2 акаунти) |
| 4 Редактор | L | 3 | так |
| 5 Вузькі ширини, друк, a11y | M | 1 | так |
| 6 Закриття | S | 2–3 + Opus-рев'ю | так |

Залежності: 1 → 2 → 3; 4 після 2 (паралельно з 3 можливо, але обидва чіпають `page-client.tsx` і `SceneChapters` — краще послідовно 3 → 4); 5 після 3 і 4.

## Ризики

1. **Регресія гри при видаленні доку** (етап 3): клавіші `← → B N`, `AudioPlayerProvider`-host, curtain. Пом'якшення: перенос тестів `scenario-show-dock.test.tsx` у `scene-context-panel.test.tsx` до видалення, прогін із двома акаунтами.
2. **Бюджет i18n маршруту** `[id]/dm/scenario` (55.58 KB): ~80 нових ключів; міряти після кожного етапу, `scenario.json` не чіпати.
3. **Egress:** банер і мініатюри сцен — `next/image` з `sizes`, мініатюри зі слайдів 66 px, дефолт — окремий 480×480; список сцен не робить нових запитів колод (лише кеш).
4. **AI-панель** перестає бути `fixed` — тести `page-client-ai` і тур AI.
5. **Тури й довідка** згадують док (`scenario.dock`, `help/dm-scenario-show`) — оновити в етапах 3 і 6.
6. **Світла палітра:** банер на пергаменті — слабше затемнення, контраст заголовка перевіряти вручну на кожному прогоні.
