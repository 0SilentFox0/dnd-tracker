# Редизайн: сцена показу `/show` і редактор колоди `/dm/show/[deckId]`

## Контекст
Власник хоче «кінематографічний» вигляд обох екранів за референсом `~/Downloads/Cinematic Fantasy Campaign Slide Deck-2.png`:
- велике полотно 16:9 з картиною;
- праворуч панель;
- знизу кіноплівка з «Далі».

Цей план спирається на вже затверджену специфікацію D-C (`docs/archive/superpowers/specs/2026-11-26-show-and-scenario-wide-redesign.md`, хвиля 3, T3.1–T3.5) і уточнює її. Аналіз робив агент Opus.

Модель даних, API, Pusher і `ShowCommand` не змінюються.

## Як примиряємо референс зі стриманим смаком
- **Золото** лише там, де несе зміст: поточний слайд, головна дія («Далі», «Почати показ»), активний таб, увімкнена шторка.
- **Прибираємо з референсу:** світіння, градієнтні пігулки, димну текстуру, філігрань, рейку іконок без підписів.
- **Один список слайдів** — кіноплівка внизу (без сітки праворуч).
- **Без Favorites / Collections** — їхню роль уже виконують колоди.

## Рішення власника (2026-12-16)
- **Редактор:** полотно WYSIWYG + інспектор праворуч + кіноплівка внизу. Це замінює схему D-C «сітка ліворуч».
- **Гравець на `/show`:** шапку й рейку кампанії ховаємо (повне занурення), хром сцени автоматично ховається.
- **Auto Play:** не робимо, фазу P5 прибрано.
- **Текст сцени понад 40 px:** так. Розмір рахується від сцени (`clamp(...cqw)` у `show-stage.css`). Це задокументований виняток зі шкали DS у `ui-layers.md`.
- **Кутові позначки `.hud-frame`:** так, у приглушеному кольорі, на полотні редактора. На сцені гравця рамки немає.
- **Режим «заповнити»:** так. Поле `Slide.fit?: 'contain' | 'cover'` в JSON слайда без міграції; за замовчуванням `contain`. Зачіпає Zod-схему колоди, `sameSlide`, `SlidePatch`, `playerShowView`. В інспекторі з'являється перемикач `HudSegmented`.
- **Ken Burns:** так. Повільне наближення 1.0 → 1.06 за ~20 с лише для слайдів-зображень (не для тексту й пазла). Вимикається при `prefers-reduced-motion`. Keyframes у `app/motion.css`.

## Знайдені проблеми
1. **Баг:** класи `animate-slide-in/out` у `ShowStage.tsx:62` посилаються на видалені keyframes, тому кросфейду між слайдами немає.
2. У ДМ кнопки керування стоять під сценою і саундбордом, на 1080p — нижче першого екрана.
3. ДМ не бачить, який слайд «далі».
4. «Завершити» стоїть впритул до «Шторки».
5. Є порушення дизайн-системи: `bg-black/*`, `text-amber-300`, `animate-pulse blur`.
6. У гравця хром постійно лежить поверх картини.
7. Редактор:
   - модальне вікно на кожен слайд;
   - немає WYSIWYG-превʼю;
   - перестановка лише кроком ±1;
   - не можна скинути кілька файлів;
   - видалення без undo;
   - немає індикатора незбережених змін.

## Цільовий вигляд
- **Гравець («кіно»).**
  - Сцена на весь екран, letterbox, без рамок.
  - Нижня третина: Cormorant SC на скримі.
  - Розмір тексту рахується від контейнера (`clamp(...cqw)` у `show-stage.css`).
  - Хром автоматично ховається через 3 с (`useIdle`).
  - Кросфейд 600 мс, з урахуванням reduced-motion.
- **ДМ: пульт ведучого.**
  - Сцена, праворуч рейка «Зараз / Далі»: колода, світ, звуки.
  - Під сценою смуга: кіноплівка, Шторка, Завершити (з confirm), велика «Далі».
  - Режими host / clean перемикаються клавішею H, вибір зберігається в localStorage.
  - Нижче 1280 px — липка смуга і `SideSheet`.
- **Редактор: робочий простір.**
  - Шапка (sticky): назва, сцена, статус збереження, «Зберегти», «Почати показ».
  - Полотно WYSIWYG (`SlideFace`), праворуч інспектор, який оновлює полотно наживо.
  - Знизу кіноплівка з «+ Додати ▾» і скиданням файлів.
  - Клавіші: ←/→, Alt+←/→, Delete з undo, Ctrl+S.
  - Нижче 1024 px — `SlideDialog`.

## Ключові файли
- **Новий спільний компонент** `components/show/face/SlideFace.tsx`. Сюди ж переїжджають `SlideCaption` і `TextSlideView`, поруч `show-stage.css`.
- **Анімація:** `app/motion.css` отримує keyframes `motion-slide-in/out`.
- **Сцена:**
  - змінюються `ShowStage.tsx` і `show-ui.tsx` (переходять на токени, API зберігається заради `ScenarioShowDock`);
  - `ShowTransport` отримує `size`, `ShowDeckStrip` — `orientation`;
  - нові `stage/rail/{ShowControlRail,ShowNowCard,ShowControlBar}.tsx` і `stage/chrome/PlayerStageChrome.tsx`;
  - `ShowControlPanel.tsx` видаляється.
- **Редактор:**
  - нові `editor/workspace/{DeckEditorHeader,SlideCanvas,SlideInspector,SlideFilmstrip,AddSlidesMenu}.tsx`;
  - видаляються `SlideGrid` і `AddSlidesBar`;
  - `SlideDialog` стає обгорткою над `SlideInspector`.
- **Хуки** (`lib/hooks/show/`): `useShowHostMode`, `useDeckWorkspace`, `useSlideFileDrop`. Плюс `lib/hooks/common/useIdle`.
- **Чиста логіка:** `lib/utils/show/deck-draft.ts` отримує дію `moveTo`.
- **Сторінки:** обидва `page-client.tsx` лише компонують.
- **i18n:** ключі в `messages/{uk,en}/show.json`, плюс запис `whatsNew.showRedesign`.

## Що перевикористовуємо
- **Рендер і мініатюри:** `ShowStage`, `SlideThumb`, `OptimizedImage`.
- **UI-кіт:** `HudPill`, `Button`, `HudButton`, `HudToolbar`, `HudSegmented`, `ActionsMenu`, `SideSheet`, `ResponsiveDialog`.
- **Хуки:** `useMediaQuery`, `useCoarsePointer`, `useReducedMotion`, `createStorageValue`, `useSaveStatus`, `useUndoStack`, `useShowKeys(extraKeys)`, `useScrollIntoViewOnChange`, `usePlayerView`.
- **Наявні блоки:** `AudioDock`, `SoundboardPanel`, `ShowWorldControls`, `PuzzleStage`, `PuzzlePreview`, `TrackPicker`, `AudiencePicker`.

## Фази (кожна зливається окремо)
- **P0.** Виправлення кросфейду (keyframes) і тест.
- **P1.** `SlideFace`, «кіно» для гравця, `useIdle`, `PlayerStageChrome`.
- **P2.** Пульт ведучого (T3.4–T3.5): рейка, смуга, `useShowHostMode`, видалення `ShowControlPanel`.
- **P3.** Робочий простір редактора без DnD (`useDeckWorkspace`, `useSlideFileDrop`, `moveTo`).
- **P4.** Перетягування в кіноплівці через `@dnd-kit`. Після нього — повний `pnpm test:run`.
- **P5.** `Slide.fit` (схема, інспектор, `SlideFace`) і Ken Burns на сцені. Можна злити в P1/P3, якщо дифи малі.
- **Кінець гілки.** `/simplify`, оновити `docs/architecture/show.md`, `ui-layers.md` і `STATUS.md`, перенести D-C в архів.

## Ризики
- **Спільні компоненти.** `ScenarioShowDock` використовує ті самі компоненти, тому нові пропси лише опційні.
- **Витік для гравців.** `ShowNowCard` рендериться тільки при `effectiveDM`.
- **Ratchet-и.** `ui-scale` (шкала сцени живе в CSS), `raw-controls`, `props-budget`.
- **Ліміт файлів у теці.** Нові файли лише в нових підтеках.
- **Нова залежність.** `@dnd-kit` вимагає повного прогону тестів.

## Перевірка
- **Під час роботи:**
  - `pnpm test:related` або `pnpm test:changed` по зачеплених файлах;
  - eslint по зачеплених файлах;
  - `pnpm cycles`, ratchet-и.
- **Нові тести:**
  - хуки: `useIdle`, `useShowHostMode`, `useDeckWorkspace`, `useSlideFileDrop`;
  - чиста логіка: `moveTo`;
  - компоненти: `SlideFace`, rail/bar, `SlideInspector`;
  - оновити `page-client.test`, `player-view-guarantee.test`, `demo-tours.test`, тести `ScenarioShowDock`.
- **Перевірка в браузері:** одночасно акаунт ДМ і акаунт гравця.
  - Ширини 1280 / 1920 / 2560 / 390, палітри tavern і parchment, uk/en.
  - Pusher-синхронізація і видимий кросфейд.
  - Слайд з `audience`.
  - host / clean, P, B, повний екран.
  - Редактор на 15+ слайдах: drop кількох файлів, undo, DnD, Ctrl+S, конфлікт 409.

## Сигнатури (з аналізу Opus)
- `SlideFace({ slide, variant: 'stage' | 'canvas', priority? })`
- `useIdle(ms: number, enabled = true): boolean` (pointer/key/touch, passive)
- `useShowHostMode(): { mode: 'host' | 'clean'; set; toggle }` — `createStorageValue('show-host-mode')`, клавіша H через `useShowKeys` extraKeys
- `ShowControlRail { campaignId; show; control; layout: 'rail' | 'sheet' }`
- `ShowNowCard { show; deck }` — превʼю «далі» з `show.nextImageUrl`
- `ShowControlBar { campaignId; show; control; compact?; onOpenPanel? }`
- `PlayerStageChrome { campaignId; isDM; playerView: { enabled; toggle } }`
- `FullscreenButton` + `target?: () => HTMLElement`; `ShowTransport` + `size?: 'sm' | 'lg'`; `ShowDeckStrip` + `orientation?: 'row' | 'grid'` (опційні — `ScenarioShowDock` їх теж використовує)
- `DeckEditorHeader { campaignId; deck; editor; actions: { startShow } }`
- `SlideCanvas { slide | null; index; count; onStep(dir) }` (пазл → `PuzzlePreview`)
- `SlideInspector { campaignId; slide: { slide; index } | null; actions: { dispatch; close }; variant: 'panel' | 'dialog' }` — panel шле `update` наживо, dialog — по «Готово»
- `SlideFilmstrip { slides; selectedId; actions: { select; dispatch; remove }; add: ReactNode }`
- `AddSlidesMenu { campaignId; upload; count; onTextAdded }` (DropdownMenu: зображення/пазл/текст/URL/згенерувати)
- `useDeckWorkspace(editor): { selectedId; selected; index; select; step; removeWithUndo }`
- `useSlideFileDrop({ count, addFiles, notify }): { over; handlers }` (ліміт → `addSlides.partial`)
- `deck-draft`: `{ type: 'moveTo'; id; index }`
- Нові підтеки (ліміт файлів у теці): `components/show/face/`, `stage/rail/`, `stage/chrome/`, `editor/workspace/`
- Сцена: `.show-stage { container-type: size }`; заголовок `clamp(28px,3.6cqw,72px)`, підпис `clamp(16px,1.6cqw,32px)`; текстовий слайд `clamp(28px,3.4cqw,64px)` / `clamp(18px,2.2cqw,40px)`; letterbox `--palette-art-shadow`
- `data-tour` show.editor/add/back/header — перенести (`lib/onboarding/__tests__/demo-tours.test.ts`)
