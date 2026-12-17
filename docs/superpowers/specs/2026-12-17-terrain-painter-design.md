# Terrain painter — дизайн

Статус: дизайн затверджено власником (секції 1–4, 2026-12-17); нотатки — `2026-12-17-terrain-painter-design-notes.md`. Дослідження і ціни — `~/.claude/plans/piped-launching-toast.md`. Throwaway-прототипи — `docs/research/terrain-painter-spike/` (`python3 -m http.server` у папці).

## Мета

Карти **світу**, **локацій** і **бою** малюються «розумними пензлями» рівня Inkarnate (обрав матеріал → пензель сам малює текстуру, берег, мілини, тінь, обвідку) і генеруються процедурно. Два стилі: кольоровий (`color`) і пергамент (`ink`). Без AI, 0 $ за використання. Один рушій на три режими.

Поза цим spec: одноманітність лабіринту (окрема задача: пул алгоритмів замість `generate.ts:56`, `LOOP_SHARE` діапазоном, кімнати, старт/вихід не лише на краю) і AI-«художній рендер» (BYOK, пізніше).

## Що переюзаємо (CLAUDE.md «Reuse before writing»)

| Наявне | Де | Як використовуємо |
|---|---|---|
| Патерн `battle_map_art` (`scene`, `sceneVersion`, `bakedUrl`, `bakedSceneVersion`) і `art-service.ts` (оптимістичний конфлікт за `expectedSceneVersion` → 409, `saveMapTx`, `clearArtBakedTx`, `lockMapRow`) | `prisma/schema/core.prisma:679`, `lib/server/battle-maps/art-service.ts` | `terrain_art` повторює колонки й протокол збереження; бій зберігає похідну механіку тим самим `saveMapTx` |
| `deriveMechanics` (стіни/двері/ґрати/blocked/sightBlocked зі сцени й штампів) | `lib/utils/battle/map-art/derive.ts` | Стіни/двері/світло бойової сцени лишаються в форматі map-art; механіка з масок **доповнює** результат (новий `terrain` + розширені `blocked`/`sightBlocked`) |
| `TerrainCell`, `difficultSet`, `impassable` | `types/battle-grid.ts:320`, `lib/utils/battle/grid/geometry.ts:183` | Похідні клітинки пишуться в `map.terrain` (`BattleMapConfig.terrain`); рух уже читає `difficult` |
| `bakeAndUpload`, `uploadBattleMapBackground`, `loadArtAssets`, `bake-size.ts` | `lib/hooks/battle-maps/map-art-editor/bakeAndUpload.ts`, `lib/utils/canvas/map-art/`, `lib/utils/battle/map-art/bake-size.ts` | Запікання бою вантажиться тим самим аплоадом фону; розмір клітинки — `bake-size` |
| Аплоад картинки світу (`upload-url`, `discard-upload`, бакет `world-maps`, `WORLD_MAP_MAX_EDGE_PX` 4096, `WORLD_MAP_MAX_PIXELS` 16 Мпкс, `MAX_WORLD_MAP_BYTES` 20 МБ) | `lib/server/world/upload-handler.ts`, `lib/constants/world.ts` | Запечена WebP світу/локації і PNG-маски йдуть тим самим каналом і в межах тих самих лімітів |
| WebGL2-рендерер анімованої підлоги (маска + текстура + емісія, `speed`/`pulse`) | `components/battle/map/art/animated-floor-renderer.ts` (+ `animated-floor-shader`) | Рантайм-шар анімованої води/лави поверх запеченої картинки — для бою без змін, для світу/локації той самий рендерер з маскою анімації |
| Каталог матеріалів підлоги, `MaterialAnimation`, `emissive-floors`, `texture-groups`, штампи `map-stamps` | `lib/constants/map-art/` | Текстури й анімації підлог переходять у новий каталог матеріалів; старі коди підлог мапляться на матеріали для конвертації |
| Генератор бойових карт (`passes/`, `sites/` camp/house/village, `noise.ts`, `biomes.ts`, `validate.ts`, `connectivity.ts`) | `lib/utils/battle/map-art/generate/` | Бойовий генератор переводиться на вихід у маски; проходи `connectivity`/`validate`/`sites` переюзаються, діагностовані місця фіксуються (див. «Різноманітність») |
| `seedFrom` / rng | `lib/utils/common/rng` | Усі генератори детерміновані за seed |
| `world-events.ts` (Pusher) | `lib/server/world/` | Зміна `WorldMap.imageUrl` після запікання розсилається наявною подією оновлення карти |
| `fitBox`, нормалізовані 0..1 координати маркерів | `lib/utils/world/geometry.ts` | Маркери/зони/туман не змінюються; запікання зберігає aspect карти |

Нове потрібне, бо: у коді немає маскового (неперервного) малювання — бій малює покліткові коди (`floors.ts`, `paint-floors.ts`), світ приймає лише завантажену картинку; немає каталогу матеріалів з механікою; немає генераторів світу/локації.

## 1. Підхід

- Один рушій: **WebGL2** композитить маски матеріалів (текстура + край + тінь + берег у шейдері) і скаттер штампів → **запікання** у WebP. Гравці бачать тільки запечену картинку (+ анімований рантайм-шар).
- Без WebGL2 редактор недоступний (повідомлення), перегляд працює (це звичайна WebP).
- Редактор — клієнтський; сервер зберігає сцену, маски, запечену картинку й (для бою) похідну механіку, яку обчислює клієнт чистою функцією (як сьогоднішній `deriveMechanics` → `saveMapTx`).

## 2. Формат і зберігання

### `TerrainScene` v1 (`types/terrain.ts`)

```ts
interface TerrainScene {
  v: 1;
  mode: 'world' | 'location' | 'battle';
  size: { w: number; h: number };          // розмір масок у px
  style: 'color' | 'ink';
  seed: number;
  base: MaterialId;                         // заливка під усіма масками
  materials: MaterialId[];                  // ≤ 16; індекс i → маска ⌊i/4⌋, канал i%4; порядок = z-порядок
  masks: string[];                          // URL PNG RGBA у Storage (≤ 4), контент-адресні імена
  stamps: { t: StampType; v: number; x: number; y: number; s: number; r: number; f?: true; hue?: number }[];
  paths: { kind: 'river' | 'road' | 'wall'; pts: [number, number][]; w: number; material?: MaterialId }[];
  labels: { text: string; x: number; y: number; size: number; r?: number; font?: 'serif' | 'hand' }[];
  fx: { kind: 'blizzard' | 'hell' | 'fog'; mask: number; channel: number }[]; // ефекти теж маски
  buildings?: Building[];                   // location
  battle?: {                                // battle
    cols: number; rows: number;             // size = cols*16 × rows*16
    walls; openings; lights; ambient;       // типи з MapArtScene без змін
    cellOverrides: Record<string, MaterialId | 'none'>;
  };
}
```

- Координати штампів/шляхів/підписів — у px масок (нормалізація до 0..1 для світу робиться при запіканні; маркери світу вже 0..1).
- Маски: світ/локація ~1024 px по довшій стороні (aspect карти), бій 16 px/клітинку. Кожен піксель каналу = покриття матеріалу 0..255; шейдер накладає матеріали за `materials[]` поверх `base` з м'яким краєм.
- Схема — Zod у `lib/schemas/terrain.ts`; `migrateTerrainScene(raw)` у `lib/utils/terrain/scene.ts` (v1 — тотожність, точка розширення).

### Таблиця `terrain_art` (нова, expand-only, RLS)

| колонка | тип |
|---|---|
| `id` | cuid |
| `world_map_id` | `String? @unique`, FK `world_maps` cascade |
| `battle_map_id` | `String? @unique`, FK `battle_maps` cascade |
| `scene` | Json |
| `scene_version` | Int, default 1 |
| `baked_url` | String? |
| `baked_scene_version` | Int? |
| `anim_url` | String? — маска анімації ≤ 512 px (вода/лава), публічна |
| `updated_at` | DateTime |

CHECK у SQL: рівно один з `world_map_id`/`battle_map_id` не null. `ENABLE ROW LEVEL SECURITY`.

### Режими

- **Світ.** Запечена WebP → `WorldMap.imageUrl`/`width`/`height`; маркери/зони/туман/шари без змін. Повторне запікання зберігає aspect, тому маркери не зсуваються.
- **Локація** = вкладена `WorldMap` (`parentMarkerId`) — той самий шлях, плюс `buildings[]`.
- **Бій.** Запечена WebP — фон карти (як `artBaked` сьогодні). Механіка (`deriveTerrainMechanics`, `lib/utils/terrain/mechanics.ts`):
  - покриття кожної клітинки по кожному матеріалу (середнє каналу маски по 16×16 px);
  - матеріал з покриттям > 50% дає свої прапорці; рівно-50%/немає більшості → `base`;
  - `cellOverrides` ДМ мають пріоритет (`'none'` = без механіки);
  - прапорці матеріалу: `blocks` → `blocked`, `blocksSight` → `sightBlocked`, `difficult`/`obscured`/`cover`/`damage` → `TerrainCell` у `map.terrain`;
  - результат зливається з `deriveMechanics` (стіни/двері/штампи) і зберігається через `saveMapTx`.
  - Похідні клітинки позначаються `origin: 'art'` (нове опційне поле `TerrainCell`); пересохранення замінює лише їх, решту `terrain` не чіпає.
  - `TerrainCell.kind`: `difficult` → `'difficult'`, `damage` → `'hazard'`; лише `obscured`/`cover` → новий нейтральний `'feature'` (10 споживачів `kind ===` перевіряються в плані ядра).
- Сітка (квадрат/гекс) малюється поверх картинки, як зараз.
- **Старі бойові сцени** (`BattleMapArt`, покліткові `floors`) конвертуються `fromMapArtScene` при першому відкритті в новому редакторі: кожна клітинка → заливка матеріалу в масці, стіни/двері/світло копіюються, штампи мапляться на каталог. Зберігається лише після «Зберегти». `battle_map_art` не видаляється; рендер бою бере `terrain_art.baked_url`, якщо він є, інакше старий.

### Egress

Маски вантажаться лише в редакторі ДМ. Гравці отримують запечену WebP і `anim_url` (≤ 512 px). Ассети (штампи, текстури) — статика `public/assets/terrain/` через Vercel CDN. Незмінні маски не перевантажуються (контент-адресні імена); непотрібні після збереження видаляються (патерн `background-cleanup` / `location-file-sweep`).

## 3. Матеріали, пензлі, генератори, ассети

### Каталог (`lib/constants/terrain/`)

```ts
interface TerrainMaterial {
  id: MaterialId;
  modes: ('world' | 'location' | 'battle')[];
  look: { color: MaterialLook; ink: MaterialLook };  // текстура, палітра, тип краю (coast|soft|rock|none), тінь
  anim?: MaterialAnimation;                         // переюз типу з map-art
  battle?: { blocks?: true; blocksSight?: true; difficult?: true; obscured?: true;
             cover?: 'half' | 'threeQuarters'; damage?: TerrainDamage };
}
```

Набори по режимах лежать окремими файлами (`world.ts`, `location.ts`, `battle.ts`) — частини 2–4 не конфліктують. Штампи — `stamps.ts` з маніфесту ассетів (категорія → варіанти для `color`/`ink`).

### Пензлі (`lib/utils/terrain/brush/` чисті + `lib/hooks/terrain/`)

- **Матеріал:** розмір, м'якість, щільність; берег/мілини/тінь/обвідка — автоматично в шейдері з масок.
- **Штампи:** категорія → випадковий варіант + джитер масштабу/фліпу/відтінку, мінімальна відстань (колізії), розсип пензлем.
- **Лінії:** ріка/дорога/стіна — сплайн; ріка й дорога також пишуть маску (вода/ґрунт), стіна бою — ребра сітки.
- **Ефекти:** хуртовина/пекло/туман — маска.
- **Будівлі** (локація): прямокутник/L-форма, дах з каталогу, поворот.
- **Гумка**, **підписи**.
- **Undo/redo:** дифи масок по тайлах 64×64 (до/після), стек обмежений за пам'яттю (~64 МБ); штампи/шляхи — дифи масивів.

### Генератори (`lib/utils/terrain/generate/{world,location,battle}/`)

Чисті, детерміновані за `seed`, працюють у node (тести) і пишуть ті самі маски/штампи.

- **Світ:** висоти → вологість → біоми → ріки (алгоритми MIT з Azgaar/mewo2; Watabou GPL — лише ідеї, код не копіюємо).
- **Локація:** дороги → ділянки → будівлі (село/місто/столиця).
- **Бій:** біом + рельєф на базі наявного `map-art/generate` (`sites`, `connectivity`, `validate`).

**Різноманітність — жорстка вимога.** Seed рандомізує всі структурні параметри: пропорції біомів, кількості, октави шуму, увімкнення рельєфу, вибір алгоритму. Виправити діагностоване: rank-transform фіксує пропорції біомів (`passes/terrain.ts:6-20`), майже фіксована кількість штампів (`passes/scatter.ts:19`), 2 октави (`noise.ts:39`). Тест: для N = 20 seed-ів попарна різниця вектора структурних метрик (частки матеріалів, кількість штампів, кількість/довжина рік, кількість будівель, зв'язні компоненти суші) ≥ порогу для ≥ 95% пар.

### Ассети

Штампи — локальна генерація FLUX schnell (Draw Things), обидва стилі, усі категорії (гори, пагорби, ліси різних типів, поселення, руїни, скелі, кущі…), 6+ варіантів на категорію; WebP з альфою → `public/assets/terrain/stamps/<style>/<category>/NN.webp` + `manifest.json` (згенерований у TS-каталог скриптом `scripts/terrain/`). Текстури ґрунтів/дахів — наявні (`public/assets/textures`) + догенерація (`docs/research/terrain-painter-spike/tex/`). Бюджет ваги ассетів на режим — у плані частини 5.

## 4. Інтеграція, UI, помилки, тести

### UI

- **Світ:** «Намалювати» / «Згенерувати» поруч із «Завантажити зображення» → повноекранний редактор (`components/terrain/editor/`). Для нової карти редактор відкривається до створення `WorldMap`: перше збереження запікає картинку і створює карту наявним `POST world/maps`, потім пише сцену. Для карти із завантаженою картинкою «Намалювати» починає нову сцену (стара картинка лишається, доки не запечемо).
- **Локація:** те саме для вкладеної карти + пензель будівель і генератор поселення.
- **Бій:** арт-режим редактора карт і setup бою малюють масками замість клітинок; сітка лише накладається. Панель клітинки дозволяє `cellOverrides`.
- Інструменти — іконка + тултіп з хоткеєм (стиль `ToolTile`); стримана палітра (без фонів, золото лише для змісту). Тексти — `messages/<locale>/terrain.json` (uk/en), запис у `lib/onboarding/whats-new.ts` + `whatsNew.<id>`.

### API (тонкі роути → `lib/server/terrain/`)

- `GET|PUT /api/campaigns/[id]/world/maps/[mapId]/terrain` (DM) — сцена; `PUT` з `expectedSceneVersion` → 409 при конфлікті.
- `POST .../terrain/bake` (DM) — `{ sceneVersion, bakedUrl, animUrl?, width, height }` → оновлює `terrain_art` і `WorldMap` в одній транзакції, подія Pusher.
- `GET|PUT /api/campaigns/[id]/maps/[mapId]/terrain` і `.../terrain/bake` — бій; `PUT` приймає ще похідну механіку (`ArtMapPatch` + `terrain`) і пише її через `saveMapTx` в одній транзакції зі сценою — механіка не залежить від успіху запікання; `bake` лише ставить фон.
- Аплоад масок і WebP — наявні `world/upload-url` та аплоад фону бою.
- Клієнт: `lib/api/terrain.ts`, хуки `lib/hooks/terrain/` (`keys.ts`, `useTerrainScene`, `useTerrainSave`, `useTerrainBake`).

### Потік збереження

маски (змінені тайли → PNG) → Storage → `PUT scene` (+`sceneVersion`; бій — разом із механікою) → запікання WebP у браузері → аплоад → `POST bake` (лише якщо `sceneVersion` досі актуальна; інакше результат відкидається). Ідемпотентно за `sceneVersion`. Помилка запікання не губить сцену: лишається стара картинка, банер «Повторити запікання». Якщо WebP > 20 МБ або > 16 Мпкс — роздільність запікання знижується кроками (4096 → 3072 → 2048), для бою — `bake-size`.

### Тести

- Формат: Zod + `migrateTerrainScene`, `fromMapArtScene` (клітинки → маски, стіни/двері/світло збережені).
- Механіка: > 50% покриття, рівно 50%, `cellOverrides`, `'none'`, `difficult` у `difficultSet`, злиття з `deriveMechanics`, заміна лише `origin: 'art'`.
- Генератори: детермінізм за seed, різноманітність (N seed-ів), бойові карти проходять `validate`/`connectivity`.
- Запікання: ліміти й ступені зниження роздільності (чиста функція розміру), ідемпотентність `bake` за `sceneVersion` (сервіс).
- API: 403/404 чужої кампанії, 409 конфлікт, CHECK «рівно один FK».
- Шейдери/вигляд — скриншоти на live preview (браузер), не юніт-тести.
- Повний suite — раз у кінці кожної частини.

## 5. Частини й порядок

| # | Частина | Гілка / worktree | Залежить |
|---|---|---|---|
| 1 | **Ядро:** формат + міграція, `terrain_art` + сервіс + API, каталог (каркас), WebGL2-рендерер + запікання, пензлі матеріалів і штампів, undo/redo, збереження | `feat/terrain-painter` | — |
| 5 | **Ассети:** штампи обох стилів, текстури, маніфест → каталог | `feat/terrain-assets` (worktree), паралельно з 1 | — (контракт маніфесту з spec) |
| 2 | **Світ:** UI на сторінці карти, набір матеріалів світу, лінії рік/доріг, підписи, ефекти, генератор світу, анімована вода | `feat/terrain-world` (worktree) | 1 (+5 для вигляду) |
| 3 | **Бій:** арт-режим + setup на масках, механіка, `cellOverrides`, конвертація старих сцен, бойовий генератор (різноманітність), вода/лава | `feat/terrain-battle` (worktree) | 1 |
| 4 | **Локації:** будівлі, дахи, генератор поселень, причали | `feat/terrain-location` (worktree) | 1, бажано 2 (спільні лінії доріг) |

Після злиття ядра в `feat/terrain-painter` частини 2–4 йдуть паралельно у worktree від нього; зливаються назад у `feat/terrain-painter`, потім — у `main` (без push до «так»). Конфлікти мінімізовано: кожна частина має свій файл набору матеріалів, свою папку генератора і свою UI-зону.

## Ризики й відкриті питання

- **Продуктивність WebGL2 на слабких пристроях** при масках 1024 px × 4 шари: перевірка на live preview у частині 1; запасний варіант — маски 768 px для світу.
- **iOS Safari** — ліміт канваса 16.7 Мпкс (вже враховано `WORLD_MAP_MAX_PIXELS`).
- **Новий `TerrainKind` `'feature'`** — перевірка всіх споживачів `kind` у ядрі (рух, підсвітка, легенда).
- **Вага ассетів** — бюджет і ліниве завантаження по режиму/стилю (частина 5).
- **Ліцензії алгоритмів** — лише MIT-код; GPL (Watabou) — тільки ідеї.
