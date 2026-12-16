# Інструменти слайда й шари (P6a–P6e): дизайн

_2026-12-16, гілка `feat/show-redesign`. Рішення власника: `.superpowers/sdd/2026-12-16-show-redesign-plan/p6-decisions.md` (обовʼязкові, тут лише конкретизуються). Основа: план `docs/superpowers/plans/2026-12-16-show-redesign-plan.md` (P2 «пульт ведучого», сигнатури `ShowControlRail`/`ShowNowCard`/`ShowControlBar`), `docs/architecture/show.md`._

**Межі.** Без міграцій БД. Шари живуть у JSON слайда (`slide_decks.slides`), живий стан — у JSONB `campaign_shows.slide` (так само, як `puzzleState`). Таймерів немає. Відео-петель немає. `tsparticles` не підключаємо (лише запасний варіант, якщо власний рендерер не втримає бюджет).

---

## 1. Модель даних

### 1.1 Нові поля `Slide` (P6a), усі опційні

```ts
interface Slide {
  // ...наявні поля
  notes?: string;                 // ≤ SLIDE_NOTES_MAX = 2000, лише для ДМ
  hidden?: true;                  // «Далі/Назад» пропускають слайд
  fit?: 'cover';                  // відсутнє = contain
  focus?: { x: number; y: number }; // 0..1, діє лише при fit cover (object-position)
  kenBurns?: 'in' | 'out' | 'left' | 'right'; // відсутнє = вимкнено
  captionStyle?: { pos?: 'top' | 'center'; align?: 'start' | 'end'; scrim?: false };
  layers?: SlideLayer[];          // P6b+
}
```

- Зберігаються лише значення, відмінні від типових (`fit` contain, підпис знизу по центру зі скримом), як уже робить `patchSlide` для порожніх значень. Старі слайди не змінюються ні в БД, ні на екрані.
- **Ken Burns типово вимкнений.** Це розходиться з P5 старого плану («для всіх слайдів-зображень»), але так вирішив власник: «on/off per slide». Ken Burns, `fit`, `focus` і шари мають сенс лише для слайдів-зображень. Для `kind: 'text' | 'puzzle'` схема їх відкидає (refine `show.validation.imageOnly`). `notes` і `hidden` дозволені для будь-якого слайда.

### 1.2 Шари (`types/show-layers.ts`, новий файл, щоб `types/show.ts` не ріс)

Координати нормалізовані **до прямокутника зображення** (0..1 по ширині й висоті самої картинки), а не до сцени. Тоді шар стоїть на тому самому місці картини за будь-якого letterbox, `fit`/`focus` і Ken Burns. Числа округлюються до 4 знаків після коми (Zod `transform`).

```ts
type LayerStart = 'auto' | 'manual';
interface LayerBase { id: string; name?: string; start: LayerStart } // id: /^[A-Za-z0-9_-]{6,40}$/, name ≤ 40
type Box = { x: number; y: number; w: number; h: number };
type Zone = { shape: 'rect' | 'ellipse'; box: Box } | { shape: 'poly'; pts: number[] }; // poly: 3..32 точки
type InkColor = 'gold' | 'ember' | 'ivory' | 'shadow' | 'azure';   // 5 кольорів, CSS-змінні сцени
type InkWidth = 's' | 'm' | 'l';                                   // 0.003 / 0.006 / 0.012 від ширини картинки

type DrawShape = { id: string; color: InkColor; width: InkWidth } & (
  | { kind: 'stroke'; pts: number[] }               // пласкі [x0,y0,x1,y1,…], після спрощення
  | { kind: 'line' | 'arrow'; pts: [number, number, number, number] }
  | { kind: 'rect' | 'ellipse'; box: Box }
  | { kind: 'text'; at: [number, number]; text: string; size: InkWidth } // text ≤ 80
);

type OverlaySource =
  | { kind: 'upload'; url: string }                                          // bucket scene-slides
  | { kind: 'content'; url: string; ref: { type: OverlayRefType; id: string } } // знімок URL + посилання
  | { kind: 'sticker'; id: string };                                         // URL із констант (P6e)
type OverlayRefType = 'character' | 'unit' | 'artifact' | 'acquaintance';
type Appear = 'none' | 'fade' | 'slide-left' | 'slide-right' | 'slide-up' | 'zoom';

type EffectKind = 'fog' | 'rain' | 'snow' | 'embers' | 'smoke' | 'darkness' | 'lightning';

type SlideLayer = LayerBase & (
  | { type: 'drawing'; shapes: DrawShape[] }
  | { type: 'image'; src: OverlaySource; box: Box; appear: Appear }
  | { type: 'effect'; kind: EffectKind; zone?: Zone; intensity: 1 | 2 | 3 } // без zone = на весь слайд
  | { type: 'reveal'; zone: Zone; cover: 'dark' | 'fog' }
);
```

- **Малюнок — це група фігур.** Шар `drawing` вмикається й вимикається цілим. Перо, фігури й текст додаються у вибраний шар малюнка, а якщо такого немає, створюється «Малюнок N».
- **Вміст кампанії зберігаємо знімком URL плюс `ref`.** Рендеру не потрібен пошук (гравцям недоступні ДМ-маршрути). `ref` дає дію «Оновити з джерела» в інспекторі. Після копіювання кампанії `ref` може застаріти, але знімок URL далі показується.
- **Наліпка зберігає лише `id`.** URL береться з `STICKERS` (P6e), тож перейменування файлу не ламає колоди. Невідомий `id` не рендериться.
- **`reveal`:** «увімкнений» = зона закрита. `start: 'auto'` означає, що зона закрита з відкриття слайда (типовий fog-of-war), а відкриває її ДМ.

### 1.3 Ліміти (константи в `lib/constants/show.ts`)

| Константа | Значення | Навіщо |
|---|---|---|
| `SLIDE_LAYERS_MAX` | 24 | шарів на слайд |
| `DRAW_SHAPES_MAX` | 200 | фігур у шарі малюнка |
| `STROKE_POINTS_MAX` | 512 | точок у штриху після спрощення |
| `SLIDE_POINTS_MAX` | 4000 | точок на весь слайд (сума штрихів і полігонів) |
| `SLIDE_LAYERS_BYTES` | 48 KB | `JSON.stringify(layers).length`, refine |
| `DECK_BYTES_MAX` | 3 MB | на весь `slidesSchema`: 100 слайдів × 48 KB перевищили б ліміт тіла Vercel 4.5 MB. Помилка `show.validation.deckTooLarge` |
| `SLIDE_NOTES_MAX` | 2000 | — |

- **Ті самі чисті перевірки на клієнті.** `layerBudget(slide)` і `deckBytes(draft)` у `lib/utils/show/layers/budget.ts`. Редактор вимикає інструмент, коли досягнуто ліміту, і попереджає до «Зберегти», а не отримує 400.
- **Читання поблажливе, запис суворий.** `readSlides` розбирає `layers` поелементно: невалідний шар відкидається з `console.warn`, а слайд лишається. Сьогодні невалідний слайд зникає цілком, і для шарів це неприйнятно: звуження ліміту знищило б слайди. Правило: ліміти лише зростають.

### 1.4 Чернетка (`lib/utils/show/deck-draft.ts`)

- **`SlidePatch`** отримує: `imageUrl`, `notes`, `hidden`, `fit`, `focus`, `kenBurns`, `captionStyle`.
  - Заміна зображення пазла патчить і `puzzle.imageWidth/Height` (обидва поля в одному патчі).
- **`sameSlide`** (у `deck-draft` і в `show-command`) — одна спільна функція `sameSlideContent(a, b)` у `lib/utils/show/same-slide.ts`. Обидві копії зараз розходяться (`samePuzzleSpec` проти `JSON.stringify`).
  - Для `layers`, `focus` і `captionStyle`: спершу порівняння за посиланням, потім `JSON.stringify`.
- **Нові дії:**

```ts
| { type: 'duplicate'; id: string }                                   // вставка після оригіналу, нові id слайда/шарів/фігур
| { type: 'replace'; slide: Slide }                                    // для undo полотна (знімок слайда)
| { type: 'layerAdd'; slideId: string; layer: SlideLayer }
| { type: 'layerUpdate'; slideId: string; layerId: string; patch: LayerPatch } // name/start/box/zone/appear/intensity/cover/src
| { type: 'layerRemove'; slideId: string; layerId: string }
| { type: 'layerMove'; slideId: string; layerId: string; index: number }   // у межах свого кошика (§4)
| { type: 'shapeAdd'; slideId: string; layerId: string; shape: DrawShape }
| { type: 'shapeUpdate'; slideId: string; layerId: string; shapeId: string; patch: ShapePatch }
| { type: 'shapeRemove'; slideId: string; layerId: string; shapeId: string }
```

- Дії з шарами винесено в `lib/utils/show/layers/draft-layers.ts` (чисті функції). Редʼюсер лише делегує, тож `deck-draft.ts` лишається < 250 рядків.
- **Файли колоди** (`lib/utils/show/deck-files.ts`): `slideImageUrls` збирає і `imageUrl`, і `src.url` шарів з `kind: 'upload'`. Тоді `persistSlideImages` (віддзеркалення зовнішніх URL), `removedSlideUrls`/`queueRemoved` (прибирання) і `urlsUsedElsewhere` (спільний URL після копіювання в іншу колоду) автоматично покривають накладки. URL `content` і `sticker` колоді не належать, тож ніколи не видаляються.

## 2. Безпека гравців

Межа одна: `toClientShow` → новий `publicSlideFace(slide, live)` у `lib/utils/show/layers/visibility.ts`. Через `toClientShow` проходять і `playerShowView`, і `publishShow`, і HTTP-відповіді ДМ. Канал Pusher спільний, тому ДМ отримує той самий очищений стан. Опис шарів ДМ бере з кешу колоди (`GET /decks/[id]`, лише ДМ). Сцена ДМ малює те саме, що бачать гравці, і це правильно.

**Що прибирається:**
1. `notes` — завжди, зокрема в `cover.slide` (на `setCover`) і у фолбеку зі `trail` (`publicSlide`). Нотатки ДМ читає з колоди: P6a виводить їх у `ShowNowCard`.
2. `hidden` — прапорець прибирається. Сам прихований слайд гравці бачать лише тоді, коли ДМ відкрив його явно.
   - `nextImageUrl` пропускає приховані слайди, як і `targetIndex`. Інакше передзавантаження показало б картинку прихованого слайда.
3. **Шари, які зараз вимкнені**, вирізаються цілком: `manual`, яких немає в `live.flipped`, і `auto`, які є в `flipped`. Головне — накладки й ефекти «на потім»: URL портрета-сюрпризу не потрапляє до клієнта, доки ДМ його не ввімкнув. Опис шару приходить у дельті (§3). `live.flipped` теж серверне: клієнт отримує `live: { ink }`, а кожен шар у публічному `slide.layers` уже видимий.
4. Для фолбеку зі `trail` (слайд з `audience`) рахуються лише `auto`-шари, бо `live` належить поточному слайду.
5. `trail` — як і раніше, нікому.

**Чесно про `reveal`.** Зона закриває частину **самого зображення слайда**, а повне зображення лежить у `slide.imageUrl`, тож гравець з devtools його побачить. Приймаємо це: показ — театр, а не захист від списування. Так само вже працює режим «вигляд гравця» для ДМ.
- Для справжніх таємниць інспектор зони показує підказку: «Таємне поставте окремою накладкою з запуском "вручну": до ввімкнення її немає в даних гравця».
- Нарізку зображення на сервері (окремий «закритий» файл) не робимо: це подвоєння сховища й egress. Якщо знадобиться, буде пунктом після P6.
- Це формулювання переходить у `show.md`.

**Тест-гарантія.** `player-view-guarantee.test` розширюється. Серіалізований `toClientShow`/`playerShowView` не містить:
- `notes`;
- `hidden`;
- `src.url` вимкнених накладок;
- id вимкнених шарів;
- картинки прихованого наступного слайда в `nextImageUrl`.

## 3. Живий стан (P6d)

```ts
interface ShowLiveStored { flipped: string[]; ink: LiveStroke[] } // лише сервер
interface ShowLive { ink: LiveStroke[] }                         // ShowState.live? для клієнтів
interface LiveStroke { id: string; color: InkColor; width: InkWidth; pts: number[] }
```

- **Видимість шару** = `(start === 'auto') !== flipped.includes(id)`. Одне поле покриває «ввімкнути вручну», «вимкнути авто» й «відкрити зону».
- **Зберігання.** `live` лежить усередині JSONB слайда як `liveState`, поруч із `puzzleState`; `splitSlide`/`writeShowState` розширюються. Тому скидання на зміну слайда виходить безкоштовно: `moveTo` пише новий слайд без `liveState`.
  - `curtain`/`world`/`battle` слайд не чіпають, тож розмітка переживає шторку.
  - `refreshShowSlide` (колоду відредагували під час показу) зберігає `live` для того самого `slide.id` і прибирає з `flipped` id, яких більше немає.
  - `open` того самого слайда явно = рестарт, і `live` скидається.
- **Ліміти живого:** `LIVE_STROKES_MAX = 40`, `LIVE_STROKE_POINTS_MAX = 256`. Понад ліміт найстаріший штрих витісняється (FIFO), без відмови.

**`ShowCommand` (лише ДМ, той самий `POST /show`, без завантаження колоди й бібліотеки):**

```ts
| { action: 'layer'; layerId: string; on: boolean }   // fail SLIDE_LAYER_NOT_FOUND, якщо шару немає в show.slide
| { action: 'ink'; stroke: LiveStroke }               // готовий штрих маркера (спрощений на клієнті)
| { action: 'inkClear' }
```

- Чисте застосування — `applyLiveCommand(prev, cmd)` у `lib/utils/show/layers/live.ts`. `applyShowCommand` делегує йому.
- Кожна команда дає `seq + 1` (інваріант `campaign_shows`: рядок не видаляється, `seq` лише росте; оптимістичне блокування за `seq`, як зараз).
- Ліміт частоти `BATTLE_RATE_LIMITS.showLive`: 60 запитів / 10 с.

**Дельти через Pusher.** `ShowEvent` отримує `{ baseSeq?: number; delta?: ShowLiveDelta }`:

```ts
type ShowLiveDelta =
  | { type: 'layers'; layers: SlideLayer[] } // новий публічний список видимих шарів (порядок збережено; > 8000 байт → сигнал)
  | { type: 'ink'; stroke: LiveStroke }
  | { type: 'inkClear' };
```

- **Клієнт.** `mergeShow` → новий `mergeShowEvent(cached, event)`. Якщо `cached.seq === baseSeq`, застосовується `applyLiveDelta`. Інакше йде інвалідація `showKeys.state` (один GET, як для обмеженого слайда).
- **Повний стан Pusher теж має запобіжник.** Якщо серіалізований публічний стан більший за `SHOW_EVENT_INLINE_MAX = 8000` байт (ліміт повідомлення Pusher 10 KB), публікується лише сигнал `{campaignId, seq}`. Шлях `isRestricted` уже це вміє, умова розширюється.
- Слайд з `audience` → лише сигнал, як і зараз.

**Ефемерне (лазер і маркер у процесі, без БД).**
- **Маршрут.** `POST /api/campaigns/[id]/show/ephemeral` (лише ДМ, Redis-ліміт 60 / 10 с). Він тільки публікує Pusher-подію `show-ephemeral`:

```ts
type ShowEphemeral =
  | { type: 'ink'; slideId: string; strokeId: string; mode: 'laser' | 'marker'; color: InkColor; width: InkWidth; pts: number[] } // ≤ 64 точки
  | { type: 'strike'; slideId: string; layerId: string };   // одиночний спалах блискавки
```

- **Тротлінг.** Клієнт ДМ збирає точки й шле шматок раз на 160 мс (`INK_CHUNK_MS`, ≈ 6 Гц). Отримувачі розтягують точки шматка на 160 мс, щоб лінія не стрибала.
- **Лазер** згасає через `LASER_FADE_MS = 1500` локально в кожного клієнта.
- **Маркер:** на `pointerup` клієнт ДМ спрощує весь штрих (RDP, ε = 0.0015) і шле `ink`. Отримувачі замінюють ефемерний штрих з тим самим `strokeId` на збережений.
- Події з `slideId`, що не збігається з видимим слайдом, відкидаються. Так гравець на фолбеку з `trail` не бачить чужої розмітки.
- **Чому не client events Pusher.** Будь-який підписник приватного каналу (тобто гравець) міг би слати фальшивий лазер. Серверний ретранслятор коштує близько 6 викликів функції на секунду лише під час малювання.
- **Бюджет повідомлень.** 6 Гц × 6 глядачів ≈ 2 200 повідомлень на хвилину малювання (free-tier Pusher — 200k на добу).

## 4. Рендеринг

**Порядок стеку всередині `SlideFace` (знизу вгору).** Порядок задано кошиками за типом, а не порядком масиву. Перестановка в списку діє лише в межах свого кошика. Так менше плутанини (дощ не «провалюється» під портрет), а рендер — одне полотно й один SVG.

1. Зображення (`object-fit` за `fit`, `object-position` за `focus`).
2. CSS-атмосфера: `darkness` (затемнення + віньєтка, `clip-path` зони).
3. Накладки `image` (у порядку масиву).
4. Одне `<canvas>` для частинок: `fog`, `rain`, `snow`, `embers`, `smoke`. Зони — `Path2D`-кліп усередині полотна.
5. Шари `drawing` (один SVG).
6. Маски `reveal` (`clip-path`, заливка `dark` — `--stage-shadow`, `fog` — статичний градієнт). Зняття зони — fade 600 мс.
7. Жива розмітка: збережені штрихи маркера + ефемерні лазер і маркер (SVG).
8. Спалах `lightning` (CSS, на весь кадр).
9. Підпис (`SlideCaption` з `captionStyle`) — **поза** обгорткою Ken Burns.

- **Обгортка зображення.** Пункти 1–7 лежать у `ImageRectFrame`. Його розмір і позиція — це прямокутник намальованого зображення, який рахує чиста `imageRect(box, natural, fit, focus)` (`lib/utils/show/layers/geometry.ts`; `natural` береться з `onLoad` `next/image`).
  - Ken Burns — CSS-анімація цієї обгортки (keyframes `motion-kb-in/out/left/right` в `app/motion.css`, 1.0 → 1.06 за 20 с, `alternate`), тож шари рухаються разом із картиною.
  - Поки `natural` невідомий, шари не малюються.
- **SVG.** `viewBox = 0 0 1000 1000/aspect`, координати множаться на 1000. Товщина — частка ширини, тому без `non-scaling-stroke`. Текст — Cormorant SC, розмір s/m/l = 2.5/4/6 % ширини.
- **Поява накладок.** Класи `motion-layer-{fade,slide-left,slide-right,slide-up,zoom}` (600 мс), зникнення — fade 300 мс (шар тримається змонтованим до кінця анімації).

**Рендерер частинок.** Наявні симуляції бойової погоди переїжджають з `components/battle/map/weather/*` до `components/fx/weather/` (шар fx L2.5 доступний і `battle`, і `show`; імпорт show → battle був би міждоменним). Бій далі бере їх звідти. Повторно використовуються `fog`, `rain`, `snow`, `embers`, спалах зі `storm` і `particleCount`. Новий — `smoke` (на основі `drift`).

```ts
// components/fx/slide-fx/slide-fx.ts
createSlideFx(canvas: HTMLCanvasElement, opts: { density: number }): {
  set(effects: { id: string; kind: ParticleKind; zone?: Path2DSource; intensity: 1 | 2 | 3 }[]): void; // diff за id, сими живуть
  resize(box: { width: number; height: number }): void;
  destroy(): void;
}
useSlideFx(canvas: HTMLCanvasElement | null, effects: SlideFxEffect[], opts: { running: boolean; density: number }): void
```

- **Бюджет:**
  - ≤ 600 частинок на весь слайд (зональний ефект масштабується площею зони);
  - 30 fps через `lib/utils/canvas/ticker`;
  - DPR ≤ 1.5 (`fitCanvas`);
  - 1 полотно на слайд, кросфейд тримає не більше двох (`useSlideLayers` тримає `top`/`under`; `under` іде з `running: false`).
- **Полотно редактора (`variant: 'canvas'`):** `density: 0.5`, анімація лише з увімкненим «▶ Анімація» на палітрі. Без неї — статичний кадр.
- **`prefers-reduced-motion`** (`useReducedMotion`): частинки не запускаються. Залишаються `darkness`, статичний тон `fog`/`smoke` (напівпрозорий градієнт у зоні) і маски. Блискавка, Ken Burns і анімації появи вимкнені (накладки зʼявляються одразу).
- **Блискавка.** Якщо шар `lightning` видимий, спалахи йдуть кожні 6–14 с (локальний random, синхронізація не потрібна), плюс `strike` з ефемерного каналу.

## 5. Редактор

**Палітра інструментів** — вертикальний `HudToolbar` біля лівого краю полотна (за зразком `MapToolPalette`). Лише для слайдів-зображень і лише на ≥ 1024 px: у `SlideDialog` на телефоні шари тільки переглядаються (список, вмикання й видалення без малювання).

| Інструмент | Клавіша (`e.code`) | Дія |
|---|---|---|
| Вибір | `KeyV` | клік вибирає шар або фігуру, перетягування — переміщення, ручки — розмір (`box`/`zone`/кінці лінії) |
| Перо | `KeyP` | штрих → RDP → `shapeAdd` |
| Лінія / Стрілка | `KeyL` / `KeyA` | два кліки або перетягування |
| Прямокутник / Еліпс | `KeyR` / `KeyO` | перетягування, Shift — квадрат/коло |
| Текст | `KeyT` | клік → інлайн-поле (`Input` у поповері) |
| Гумка | `KeyE` | видаляє **цілу фігуру** під курсором (векторні дані, піксельного стирання немає) |
| Зона ефекту | `KeyZ` | прямокутник, еліпс або полігон → поповер вибору `EffectKind` |
| Зона приховування | `KeyH` | те саме → шар `reveal` |
| Накладка | `KeyI` | `OverlayPickerDialog`: «Завантажити» / «Кампанія» / «Наліпки» (P6e) |

- **Рядок стилю.** Для пера, фігур і тексту під палітрою зʼявляється `InkStyleBar`: 5 кольорів і 3 товщини.
- **`Esc`** повертає до «Вибору» або знімає виділення.
- **`Delete`** при виділеному шарі чи фігурі видаляє його, а не слайд: фокус-скоуп полотна. `useDeckEditorKeys` пропускає подію, якщо її обробило полотно (`defaultPrevented`).
- **Тимчасовий стан під час перетягування.** Поки тягнемо, стан локальний (`usePointerDrag`). Dispatch іде один раз на `pointerup`. Так немає сотень дій і записів undo.
- **Undo полотна.** `useSlideUndo(editor, slideId)` на `useUndoStack<Slide>` (знімок слайда, ліміт 50). Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z, коли фокус на полотні. Відновлення — дія `replace`. Стек очищується при зміні слайда. Наявний toast-undo видалення слайда не змінюється.
- **Пошук вмісту кампанії.** Новий `GET /api/campaigns/[id]/show/media?q=` (ДМ), `searchShowMedia` у `lib/server/show/media-search.ts` за зразком `searchScenarioMentions`. Шукаємо `character.avatar`, `unit.avatar`, `artifact.icon`, `acquaintance.avatarUrl`, лише з непорожнім зображенням, `take: 12` на тип. Відповідь — `{ type; id; label; imageUrl }[]`. Хук `useShowMediaSearch(campaignId, q)` (ключ `showKeys.media`).
- **Завантаження накладки.** Наявний `useSlideUpload`: WebP ≤ 2560 px. Для PNG з прозорістю — WebP з альфою, той самий signed upload.

**Інспектор** (`SlideInspector`, 276 рядків, розбивається) — дві вкладки `HudTabs`:
- **«Слайд»:**
  - поля, що вже є;
  - «Вигляд»: `fit` — `HudSegmented`; фокус — `FocusPicker`, клік по мініатюрі при `cover`; Ken Burns — `HudSegmented` «вимк / ↗ / ↙ / ← / →»; підпис — позиція, вирівнювання, `SwitchField` «Скрим»;
  - «Сховати під час показу» — `SwitchField`;
  - «Нотатки ДМ» — `Textarea`.
- **«Шари (n)»:** `LayerList`, рядки згруповано за кошиками §4.
  - У кожному рядку: іконка типу, імʼя (інлайн-перейменування), `HudSegmented` «Авто | Вручну», 👁 (лише прев'ю в редакторі, не зберігається), ⋯ (дублювати, видалити).
  - Перестановка в межах кошика: ↑/↓ і клавіатура (без DnD, YAGNI).
  - Під списком — властивості вибраного шару: поява, інтенсивність, покриття, «Оновити з джерела».

**Дії P6a (меню слайда).** `ActionsMenu` ⋯ на мініатюрі кіноплівки (`SlideFilmstripThumb`) і те саме меню в шапці інспектора (одна функція `slideMenuItems`):
1. Дублювати → `duplicate`.
2. Замінити зображення… → `FileButton`/URL → `update {imageUrl}`; підпис, трек, аудиторія й шари лишаються.
3. Почати показ звідси → наявний `startShow` з `slideId` (`open {deckId, slideId}`); незбережені зміни спершу зберігаються.
4. Копіювати в колоду… → `CopySlidesDialog`: вибір колоди кампанії і чекліст слайдів (поточний позначено). Мультивибору в кіноплівці немає.
   - Сервер: `POST /api/campaigns/[id]/decks/[deckId]/copy-slides { fromDeckId, slideIds }`.
   - Обидві колоди мають бути в цій кампанії (`loadOwned`).
   - Нові id для слайдів, шарів і фігур.
   - Перевіряються `MAX_SLIDES_PER_DECK` і `DECK_BYTES_MAX`.
   - Цільова колода отримує новий `updatedAt` (відкритий редактор цілі отримає 409, і це очікувано).
5. Сховати / Показати під час показу → `update {hidden}`. Мініатюра стає притьмареною з іконкою «око закрите». Те саме в `ShowDeckStrip`.
6. Видалити — наявне видалення з undo.

`hidden` у `show-command.ts`: `targetIndex` для `next`/`prev` шукає найближчий неприхований слайд у напрямку руху. Якщо такого немає — лишається на місці. `open` зі `slideId` відкриває будь-який слайд. `slideAt` бере як «наступний» перший неприхований слайд.

## 6. Пульт ведучого (P6d, поверх P2)

- **`ShowLayerPanel { show; deck; control }`** — нова секція в `ShowControlRail` під `ShowNowCard`. Рендериться лише при `effectiveDM`.
  - Дані: опис шарів поточного слайда з колоди; увімкнений = його id є в публічному `show.slide.layers`. ДМ бачить і вирізані шари.
  - Рядок: іконка, імʼя (або «Дощ», «Портрет: …»), `Switch`. Для `reveal` підпис дії «Відкрити / Закрити». Для `lightning` — додаткова кнопка ⚡ (`strike`).
  - Клавіші 1–9 перемикають n-й шар (`useShowKeys` extraKeys, `Digit1..9`).
  - Порожньо — рядок «На цьому слайді шарів немає».
- **Розмітка.** `LiveInkBar` у `ShowControlBar`: `HudToggleChip` «Лазер» (`KeyL`) і «Маркер» (`KeyM`), 3 швидкі кольори маркера, «Очистити» (`KeyX`, лише коли є `live.ink`).
  - Активний інструмент вмикає `LiveInkSurface` поверх сцени (захоплення pointer).
  - У режимі «вигляд гравця» (P) розмітка вимкнена.
  - Клавіші не перетинаються з B / H / P / N / ←→.
- **`ShowNowCard`** (P6a) показує `notes` поточного слайда з колоди (згортається) і позначку «прихований».
- `ScenarioShowDock` шарів і розмітки не отримує (YAGNI). Нові пропси спільних компонентів — лише опційні.
- **Хуки:**
  - `useShowLive(campaignId)`: `{ toggle(layerId, on), ink(stroke), clear(), strike(layerId) }` на `useShowControl` + `lib/api/show.ts` (`postShowEphemeral`);
  - `useLiveInk({ mode, color, slideId, send })`: pointer, тротлінг, RDP;
  - `useShowEphemeral(campaignId, slideId)`: підписка на `show-ephemeral`, локальні штрихи, згасання.

## 7. Бібліотека наліпок (P6e)

- **Джерело — локальний FLUX.**
  - **Чому не `react-icons/gi`.** game-icons.net — CC BY 3.0, а атрибуція на публічному екрані показу незручна. До того ж це одноколірні гліфи, а не «руни, печатки, стяги» з об'ємом.
  - **Чому не наявні набори.** `public/fx/sprites` — це 5 FX-спрайтів. Grim-іконки — непрозорі картки під правила.
  - **Конвеєр як у штампів мапи** (`scripts/assets/stamps`): `docs/assets/sticker-prompts/stickers.csv` → генерація FLUX schnell локально (як план заміни HOMM-іконок) → обрізка альфи (`slice.ts`) → `public/assets/stickers/<id>.webp` → згенерований `lib/constants/show/stickers-data.ts` (`{ id, category: 'rune' | 'seal' | 'banner' | 'frame' | 'mark', nameKey, file, aspect }`) + `--check` у тесті.
- **Зберігання — `public/` (статика).**
  - CDN Vercel кешує, а egress Supabase не витрачається.
  - Колоди тримають лише `id`.
  - Бюджет: ~40 наліпок × ≤ 60 KB ≈ 2.4 MB у репозиторії.
  - Supabase storage не потрібен: наліпки не належать кампанії.
- **Ліцензія.** Згенеровані локально зображення — власні. У `public/assets/stickers/LICENSES.md` пишемо модель і дату генерації (як `textures/LICENSES.md`), без сторонніх авторів.
- **UI.** Вкладка «Наліпки» в `OverlayPickerDialog`: сітка за категоріями + `SearchInput` (`useSearch` за перекладеною назвою).

## 8. Фази, файли, ризики, тести

Кожна фаза має окремий план і окреме злиття. Перед злиттям фази — `pnpm test:changed main`, eslint по теках, `pnpm cycles`, ratchet-и. Повний `pnpm test:run` — у P6b (переїзд погоди зачіпає бій) і в кінці P6d.

**P6a — інструменти слайда.**
- **Обсяг:** поля §1.1 без `layers`; `duplicate`, `SlidePatch`, `sameSlideContent`; `hidden` у `show-command`; очищення `notes`/`hidden` (§2); `fit`/`focus`/Ken Burns/`captionStyle` у `SlideFace` + `SlideCaption`; меню слайда, `CopySlidesDialog` + маршрут `copy-slides`; вкладка «Слайд» інспектора; нотатки в `ShowNowCard`.
- **Файли:** `components/show/editor/inspector/` (`SlideFieldsSection`, `SlideLookSection`, `FocusPicker`, `SlideNotesField`); `components/show/editor/menu/` (`SlideMenu`, `CopySlidesDialog`); `lib/utils/show/same-slide.ts`; `app/api/campaigns/[id]/decks/[deckId]/copy-slides/{route,copy-slides-handler}.ts` + `lib/server/show/copy-slides.ts`; `lib/api/show.ts` (`copySlides`), хук `useCopySlides`.
- **Тести:** `deck-draft` (`duplicate` з новими id, `patchSlide` прибирає типові значення); `show-command` (next/prev пропускають `hidden`, `nextImageUrl` пропускає `hidden`, `open` відкриває прихований); `player-view` (`notes` і `hidden` прибрано в `slide`, `cover` і фолбеку); схема (`imageOnly`, `notes` max); хендлер `copy-slides` (чужа кампанія → 404, ліміт → 400, нові id); `SlideFace` (`object-cover` + position, клас Ken Burns відсутній при reduced motion).

**P6b — модель шарів, редактор полотна, малювання, накладки.**
- **Обсяг:** §1.2–1.4 для шарів `drawing` і `image` (`effect`/`reveal` — у P6c); читання шарів з відкиданням невалідних; `deck-files` з накладками; рендер кошиків 1, 3, 5 (+ обгортка, геометрія, поява); палітра (вибір, перо, фігури, текст, гумка, накладка); вкладка «Шари»; `useSlideUndo`; пошук вмісту кампанії; переїзд `weather` → `components/fx/weather` (без зміни поведінки бою).
- **Файли:** `types/show-layers.ts`; `lib/schemas/show-layers.ts` (схема шарів; `lib/schemas/show.ts` імпортує її); `lib/utils/show/layers/{geometry,simplify,draft-layers,budget,visibility,ids}.ts`; `components/show/face/layers/{SlideLayers,ImageRectFrame,OverlayImage,DrawingSvg}.tsx`; `components/show/editor/canvas/{CanvasToolPalette,InkStyleBar,LayerEditSurface,SelectionHandles,TextShapeEditor}.tsx`; `components/show/editor/inspector/{LayerList,LayerRow,LayerProps}.tsx`; `components/show/editor/overlay/OverlayPickerDialog.tsx`; `lib/hooks/show/canvas/{useCanvasTools,useLayerEditing,useSlideUndo}.ts`; `lib/hooks/show/useShowMediaSearch.ts`; `lib/server/show/media-search.ts` + маршрут `show/media`.
- **Тести:** `geometry` (contain/cover/focus → прямокутник, зворотне перетворення pointer → 0..1); `simplify` (RDP: прямі зводяться до двох точок, ліміт точок); схема (кожен ліміт, `SLIDE_LAYERS_BYTES`, `DECK_BYTES_MAX`, `readSlides` відкидає лише поганий шар); `draft-layers` (усі дії, `duplicate` перегенеровує id шарів); `deck-files` (URL накладки upload потрапляє в прибирання, content/sticker — ні); `useSlideUndo`, `useLayerEditing` (один dispatch на перетягування); `DrawingSvg` і `OverlayImage` (рендер, клас появи); `media-search` (лише з картинкою, лише своя кампанія); тести погоди бою проходять після переїзду.

**P6c — ефекти й зони приховування.**
- **Обсяг:** `effect` і `reveal` у схемі й редакторі (інструменти зон, поповер вибору ефекту, полігон); `createSlideFx`/`useSlideFx`, `smoke`, CSS `darkness`/`lightning`, маски `reveal`; reduced motion; «▶ Анімація» в редакторі; статичний рендер для мініатюр (без полотна).
- **Файли:** `components/fx/slide-fx/{slide-fx,smoke,zone-path}.ts`, `useSlideFx.ts`; `components/show/face/layers/{FxCanvas,CssAtmosphere,RevealMasks}.tsx`.
- **Тести:** `slide-fx` (diff `set` зберігає сими за id, бюджет ≤ 600 частинок, кліп зони); `zone-path`; `RevealMasks` (`clip-path` для rect/ellipse/poly); reduced motion → полотно не монтується; budget-тест за зразком `components/fx/auras/__tests__/budget.test.ts`.

**P6d — живе на пульті.**
- **Обсяг:** §3 і §6 повністю: `ShowLive` у стані й сховищі; команди; дельти Pusher і запобіжник розміру; маршрут `show/ephemeral`; `ShowLayerPanel`, `LiveInkBar`, `LiveInkSurface`; кошик 7; `strike`.
- **Файли:** `lib/utils/show/layers/live.ts`; `app/api/campaigns/[id]/show/ephemeral/*`; `components/show/stage/live/{ShowLayerPanel,LiveInkBar,LiveInkSurface,LiveInkSvg}.tsx`; `lib/hooks/show/live/{useShowLive,useLiveInk,useShowEphemeral}.ts`; `lib/pusher/channels.ts` (`SHOW_EPHEMERAL_EVENT`).
- **Тести:** `applyLiveCommand` (flip/unflip, FIFO-ліміт, невідомий шар → помилка, `seq + 1`); `applyLiveDelta` + `mergeShowEvent` (збіг `baseSeq` → дельта, розбіжність → інвалідація); `moveTo` скидає `live`, `curtain` зберігає, `refreshShowSlide` чистить `flipped`; `publicSlideFace` (дельта `layers` після ввімкнення несе опис, публічний стан до того — ні; `flipped` не йде клієнтам); запобіжник 8000 байт; хендлер `ephemeral` (гравець → 403, ліміт); `useShowEphemeral` (згасання лазера, заміна за `strokeId`, чужий `slideId` відкинуто); клавіші 1–9 / L / M / X.

**P6e — наліпки.**
- **Обсяг:** конвеєр і ассети (§7), `STICKERS`, вкладка в пікері, рендер `src.kind === 'sticker'`.
- **Тести:** `stickers-data --check`, кожен `file` існує, невідомий `id` не рендериться.

**Що перевикористовуємо:**
- рендер і мініатюри: `SlideFace`, `SlideCaption`, `useSlideLayers`, `OptimizedImage`, `SlideThumb`;
- хуки: `usePointerDrag`, `useUndoStack`, `useReducedMotion`, `useShowKeys`, `useShowControl`, `useSlideUpload`, `useSearch`;
- UI-кіт: `HudToolbar`, `HudToggleChip`, `HudSegmented`, `HudTabs`, `ActionsMenu`, `ResponsiveDialog`, `SwitchField`, `SearchInput`;
- погода й canvas: `WEATHER_EFFECTS` (з переїздом), `fitCanvas`, `ticker`;
- шаблони: `searchScenarioMentions` (для пошуку медіа), `persistSlideImages`/`urlsUsedElsewhere`, `checkRateLimit`;
- конвеєр штампів (`scripts/assets/stamps`).

Нове пишемо лише там, де аналогів немає: геометрія зображення, RDP (наявного немає), редактор векторних шарів, живий стан і ефемерний канал.

**Ризики:**
- **Ліміт файлів у теці (~10).** Усе нове — у нових підтеках: `face/layers`, `editor/{canvas,inspector,menu,overlay}`, `stage/live`, `fx/slide-fx`, `fx/weather`, `lib/utils/show/layers`, `lib/hooks/show/{canvas,live}`. Барель лише наявний `lib/hooks/show/index.ts`.
- **`file-size` (500 рядків).** Під загрозою `show-command.ts` (429 рядків) і `deck-draft.ts`. Живе й шари виносимо в `layers/*`.
- **`props-budget`.** Пропси групуються (`{ slide, live, variant, motion }`, `actions`, `tool`).
- **`raw-controls`.** Кнопки — `HudButton`/`HudIconButton`. Поверхня полотна — `div`/`svg` з pointer-обробниками, не `<button>`.
- **`ui-scale`.** Розміри тексту на сцені — CSS `clamp` у `show-stage.css` (задокументований виняток). Кольори чорнила — змінні `--ink-*` там же, незалежні від палітри, як `--stage-ink`. У TSX hex немає.
- **i18n.** Ключі `show.{slideMenu,look,layers,tools,effects,live,stickers}.*` в обох мовах і `show.validation.*` для нових refine. Кирилиці в коді немає.
- **Літерали систем.** Ядро не згадує системи; перевірок `kind` систем немає.
- **`ui-layers`.** `fx` не імпортує `@/types/show*`: рендерер отримує нейтральні типи (`ParticleKind`, `Path2DSource`), а відображення `EffectKind → ParticleKind` живе в `components/show/face/layers`.
- **`whatsNew`.** Запис у P6a, P6c і P6d (P6b іде разом з P6c, якщо зливаються поспіль) + ключі в `messages/*/whatsNew.json`.
- **Egress.** Шари збільшують GET колоди й `/show`: типово < 5 KB, гірший випадок 48 KB на слайд. Списки колод (`SlideDeckSummary`) шарів не містять. Наліпки йдуть зі статики.
- **Спільні компоненти.** `ScenarioShowDock` і мініатюри отримують лише опційні пропси. Мініатюри рендерять шари статично (без полотна й анімацій), щоб кіноплівка на 100 слайдів не запускала 100 тікерів.

**Перевірка в браузері** (кінець кожної фази, через субагента Sonnet, ДМ + гравець одночасно, tavern/parchment, uk/en, 1280/1920/390):
- P6a: меню слайда, прихований слайд пропускається, нотатки не видно гравцю (DevTools → Network).
- P6b: малювання й накладки, undo, збереження, 409.
- P6c: ефекти на 1920 без падіння fps (Performance), reduced motion.
- P6d: перемикачі, лазер і маркер у гравця з затримкою < 0.5 с, заміна слайда скидає розмітку, вирізаний портрет відсутній у відповіді `/show` до ввімкнення.
