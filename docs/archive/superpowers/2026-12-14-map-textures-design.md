# Наповнення текстур мап (S4, етап 1) — дизайн

Дата: 2026-12-14 · Гілка: `feat/map-textures-c` · Статус: затверджено власником 2026-12-15 (рішення нижче).

**Рішення власника:** (1) джерело — FLUX-first + точково ambientCG (≤10, лише якщо FLUX не дає матеріал); (2) бюджет 24 KiB/текстура, ≤1,5 MiB разом — затверджено; (3) `crystal-floor` і `glow-moss` — звичайні, без emissive (`EMISSIVE_FLOOR_CODES` не чіпаємо); (4) перекодування наявних 90 PNG у WebP — окрема задача після S4.

## 1. Мета і обмеження

**Мета:** закрити контентні прогалини текстур бойових мап (біомні підлоги, стіни, вода/спецповерхні, декалі та підземні об'єкти) приблизно на ~100 нових ассетів у трьох батчах, не чіпаючи UI.

**У скоупі:** `lib/constants/tilesets/catalog.ts`, `lib/constants/map-art/*` (materials, emissive-floors, stamps-data через генератор), `public/assets/textures/`, `public/assets/map-stamps/`, `scripts/assets/textures/` (новий), `docs/assets/texture-prompts/`, `messages/*/tileLabels.json`, `messages/*/maps.json` (`maps.editor.art.wallMaterial.*`), `messages/*/mapStamps.json`, тести, `docs/architecture/map-modes.md`, `docs/STATUS.md`.

**Поза скоупом:**
- UI (`components/**`): жодних змін у `TexturePalette`, `FloorMaterialPicker`, палітрі штампів. Усе, що потребує UI, передаємо окремій сесії (§9).
- Публікація шаблонів, міграції БД, завантаження у Supabase Storage.
- Перекодування наявних 90 PNG (окреме рішення, §4.4).

**Жорсткі обмеження:**
- **id тайлів лише дописуються в кінець.** `id = index + 1` у порядку `SEEDS`, id зберігаються в мапах; будь-яка вставка всередину зсуває id і ламає збережені мапи. Нові seed-и йдуть після `...textureSeeds()`.
- **Egress** (Supabase free tier, Vercel bandwidth): нові ассети — статичні файли в `public/`, бюджет на файл і на батч (§7).
- Без кирилиці в коді: тексти лише в `messages/<locale>/*.json`.
- Важкі прогони (генерація, контакт-листи, повний тест-сьют) — суворо по одному, ніколи паралельно.

## 2. Інвентар

### 2.1 Каталог тайлів (`TILE_CATALOG`)

| Шар | К-сть | Звідки |
| --- | --- | --- |
| ground | 93 | 3 legacy + 85 згенерованих (30 сімейств × 1–3 варіанти) + 3 ambientCG (`floor-tiles074`, `floor-marble006`, `floor-lava004`) |
| wallfill | 8 | `stone-wall-fill` + `wall-{brick,cave,hedge,ice,wood}` + 2 ambientCG (`wall-bricks059`, `wall-rock030`) |
| objects | 35 | згенеровані PNG (дзеркалять 35 legacy-штампів) |
| edge-art | 7 | двері/ґрати/вікно |
| effects | 11 | процедурні CSS-ефекти, без растру |

Кількості закріплені в `lib/constants/tilesets/__tests__/catalog.test.ts` (`ground: 93, wallfill: 8, objects: 35, edgeArt: 7, effects: 11`), `catalog-snapshot.json` (повний знімок), `lib/constants/map-art/__tests__/materials.test.ts` (93 ground + 8 wallfill; по 3 анімовані `lava-`, `water-shallow-`, `water-deep-`).

### 2.2 Наявні сімейства підлог (ground, згенеровані, painterly)

acid-pool, bone-ash, brick-floor, carpet-red, cave-floor, checker-tile, cobblestone, cracked-flagstone, dirt, dirt-path, farmland, forest-floor, grass (+legacy), gravel, ice, lava, magic-glyphs, marble-tile, mossy-stone, mud, rubble, sand, snow, stone-floor (+legacy), swamp, tall-grass, water-deep, water-shallow, wood-planks (+legacy), wood-planks-light. Кожне — `<family>-1..3` (у grass/stone-floor/wood-planks — `-2..3` + legacy як варіант 1).

### 2.3 Файли й вага

| Каталог | Формат | Розмір | Вага |
| --- | --- | --- | --- |
| `public/assets/battle-tiles/ground` | PNG, 256×256 | ~105 KiB/шт | 90 шт ≈ 9,4 MiB |
| `public/assets/battle-tiles/wallfill` | PNG, 256×256 | ~110 KiB/шт | 6 шт ≈ 0,66 MiB |
| `public/assets/textures` | WebP, 256×256 (з 1K ambientCG) | 8–16 KiB/шт | 6 файлів ≈ 79 KiB |
| весь `battle-tiles` | — | — | ≈ 13,3 MiB |

Ліміт на файл: `TILE_ASSET_MAX_BYTES = 200 KiB` (`scripts/assets/tiles/validate.ts`), ground/wallfill мають бути 256×256 без alpha. Висновок: WebP-ассети ~7–10× легші за PNG при тій самій роздільності.

### 2.4 Як текстури показуються

- **Назви:** `tileLabels.<tile.key>` (`messages/*/tileLabels.json`, uk-формат «Глибока вода · 1», en «Deep water (variant 1)»). Нумеровані варіанти — окремі ключі.
- **Setup «Вигляд»** (`components/battle/map/look/TexturePalette.tsx`): FLOORS = усі `FLOOR_MATERIALS` (ground + wallfill), WALLS = `WALL_MATERIALS`; бейдж `AnimatedBadge` для матеріалів з `animation`.
- **Art editor** (`components/maps/editor/art/FloorMaterialPicker.tsx`): категорії All / Textures / Ground / Walls, той самий `AnimatedBadge`.
- **Анімація:** мапа `ANIMATIONS` у `materials.ts` за ключем тайла (`lava`, `shallow`, `deep` пресети; `floor-lava004` має `emission`).
- **Світіння:** `EMISSIVE_FLOOR_CODES` (`emissive-floors.ts`) — набір кодів (зараз лише `152` = `floor-lava004`), тримається окремо від імпорт-графа каталогу.
- **Стіни:** `WALL_MATERIALS` — 8 вручну перелічених `[id, key]` (stone, brick, cave, hedge, ice, wood, bricks059, rock030), назви `maps.editor.art.wallMaterial.<id>`.
- **Автотайл:** згенеровані ground мають `autotile: 'ground-16'` (м'який бленд із сусідами в `components/battle/map/tiles/painter.ts`), ambientCG — `'none'`.
- **Важливо для реалізації:** у `toDefinition` джерело/ліцензія виводяться з наявності `assetUrl` (`assetUrl` ⇒ `source: 'cc0'`, `CC0 1.0 (ambientCG)`, `autotile: 'none'`). Якщо згенеровані WebP класти в `/assets/textures`, вони отримають хибну ліцензію CC0 і втратять бленд. Потрібні явні поля `source`/`license`/`autotile` у `Seed` (дефолти лишаються як є, щоб snapshot наявних 154 тайлів не змінився).

### 2.5 Штампи (декалі/об'єкти)

- `docs/assets/stamp-prompts/stamps.csv` — 195 рядків: 35 legacy (`tiles_*.png`) + 160 нових (`<id>.webp`, 4 біоми × 40). Серед них **42 декалі** (dungeon 22, nature 13, building 5, settlement 2) і підземні об'єкти `stalagmite`, `crystal-cluster`, `glowing-mushrooms`, `fungus-giant`.
- `scripts/assets/stamps/build.ts` генерує `stamps-data.ts` лише для рядків, чий файл існує → зараз `STAMP_DATA` = 35 записів, з них 6 декалей (усі dungeon). `public/assets/map-stamps/` ще не існує.
- Назви 160 нових штампів **уже є** в `messages/*/mapStamps.json`.
- Конвеєр (`prompts.ts` → лист 3×3 на маджента-фоні → `slice.ts` → WebP q85/q70, ≤200 KiB → `validate.ts`) готовий.

## 3. Прогалини

1. **Біомні підлоги:** немає пустелі (дюни, потріскана земля), джунглів, вулканічного каменю/попелу, тундри, савани, торфовища, руїн, міської бруківки, темного каменю підземелля, ґрунтової дороги, каналізації, шахти, кристалічної печери, морського дна.
2. **Стіни:** лише 8, без нумерованих варіантів; немає шахтного кріплення, кам'яних руїн, кристалу, земляних, крижаної печери, замкових, каналізаційних, темного підземелля.
3. **Вода/спец:** лише shallow/deep × 3 з анімацією; немає мутної/болотяної, каналізаційної, морського дна; єдиний emissive — ambientCG-лава.
4. **Декалі:** 6 (лише dungeon); 36 рядків CSV (включно з nature/settlement/building) без файлів.
5. **Підземні об'єкти:** 4 рядки CSV без файлів; немає рядків для коріння, решіток/стоків, труб, рейок/вагонетки, рудних жил.

## 4. Порівняння джерел

### 4.1 Таблиця

| Критерій | ambientCG | Poly Haven | Kenney | Локальний FLUX.1 schnell |
| --- | --- | --- | --- | --- |
| Ліцензія | CC0, атрибуція не обов'язкова | CC0 | CC0 | ваги Apache 2.0, вихід комерційно придатний (перевірити актуальні умови Black Forest Labs для schnell) |
| Тайловість | безшовні за задумом (PBR) | безшовні за задумом | спрайти/тайлсети, не безшовні матеріали; «render» = рендер 3D-китів у текстури | після `seamless()` half-roll бленду; ризик шва/повторного фокусу |
| Стиль | фотореал (фотоскан) | фотореал | стилізований low-poly/flat | painterly, як наявні 90 тайлів (ті самі префікс-промпти `tiles.csv`) |
| Узгодженість з наявним | **ризик візуального розриву** поруч з painterly | той самий ризик | інший стиль, розрив теж | висока |
| Покриття біомів | широке для каменю/цегли/ґрунту/дерева; слабке для фентезі (кристал, магія, вулканічне світіння) | менший каталог текстур (~кількасот; перевірити) | обмежене | будь-що за промптом |
| Вага при 256 WebP | 8–16 KiB (виміряно) | ~так само (перевірити) | дуже мала (плоскі кольори) | очікувано 12–24 KiB (painterly деталізація; перевірити на пробних 5) |
| Відтворюваність | фіксований ID ассета + URL | фіксований slug | фіксований пак | seed + промпт у CSV; може дрейфувати між версіями Draw Things/моделі |
| Вартість | хвилини на завантаження/ресайз | так само | так само + рендер | ~80 с/зображення локально (замір HOMM-іконок), ~100 шт ≈ 2,5 год + перегенерації |
| Emission/PBR-карти | є (emission для лави) | є | ні | ні — emission лише процедурно або окремим проходом |

### 4.2 Рекомендація

**FLUX-first гібрид:**
- Основні ~90 ассетів (біомні підлоги, стіни, вода/спец, декалі, підземні об'єкти) — локальний FLUX.1 schnell через Draw Things, з тими самими стильовими префіксами, що в `tiles.csv`/`stamps.csv`. Причина: стильова узгодженість з наявними 90 тайлами й 35 штампами, а також покриття фентезі-матеріалів.
- ambientCG — лише точково (≤10), де фотореал прийнятний і не стоїть поруч з painterly у тому самому біомі: наприклад, другий emissive-матеріал із готовою emission-картою (вулканічна лава) або чисті матеріали для категорії «Textures». Їх і далі позначати `source: 'cc0'`.
- Poly Haven і Kenney — не використовувати (дублюють ambientCG без переваг / інший стиль).

### 4.3 Питання власнику

> **Яке джерело затверджуємо?** (а) FLUX-first гібрид, як рекомендовано; (б) лише ambientCG (швидко, CC0, але фотореал поруч з painterly); (в) лише FLUX (повна узгодженість, без нових emission-карт).

Додатково (можна відповісти разом): чи підтверджуєте бюджет 24 KiB/текстура і ≤1,5 MiB на всі нові тайли (§7), і чи робити emissive кристалічну підлогу (§5.2).

### 4.4 Формат

Нові тайли — **WebP 256×256** (sharp, `quality` 80 зі спуском до 70, `effort: 6`). Перекодування наявних 90 PNG (≈9,4 MiB → ~1,5 MiB) — окреме рішення власника й окрема задача: змінює `assetFile` усіх generated-тайлів (snapshot, кеші браузерів), не входить у S4.

## 5. Цільовий перелік

Принципи: ключі kebab-case; нумеровані варіанти `<family>-<n>`; генеровані тайли кладемо в `public/assets/textures/` з `assetUrl`, явними `source: 'generated'`, `license: 'Proprietary generated asset'` і `autotile: 'ground-16'` для ground (див. §2.4). Мітки йдуть у `messages/{uk,en}/tileLabels.json` у форматі наявних («<назва> · <n>» / «<name> (variant <n>)»); у таблицях нижче — базова назва сімейства.

### 5.1 Батч A — біомні підлоги (36 ground, 12 сімейств × 3)

| key (`-1..3`) | uk | en | анім./emissive |
| --- | --- | --- | --- |
| desert-dunes | Піщані дюни | Desert dunes | — |
| cracked-earth | Потріскана земля | Cracked earth | — |
| savanna-grass | Трава савани | Savanna grass | — |
| jungle-floor | Підлісок джунглів | Jungle floor | — |
| peat-bog | Торфовище | Peat bog | — |
| tundra | Тундра | Tundra | — |
| volcanic-rock | Вулканічна порода | Volcanic rock | — |
| ash-field | Попелище | Ash field | — |
| dirt-road | Ґрунтова дорога | Dirt road | — |
| street-cobble | Міська бруківка | Street cobbles | — |
| ruins-floor | Підлога руїн | Ruined floor | — |
| dungeon-dark-stone | Темний камінь підземелля | Dark dungeon stone | — |

### 5.2 Батч B — стіни + вода/спец (16 wallfill + 15 ground = 31)

Стіни (по 2 варіанти, wallfill, без анімації):

| key (`-1..2`) | uk | en | `WALL_MATERIALS` id |
| --- | --- | --- | --- |
| wall-mine-timber | Шахтне кріплення | Mine timbering | `mine-timber-1/2` |
| wall-stone-ruin | Зруйнована кладка | Ruined stonework | `stone-ruin-1/2` |
| wall-crystal | Кристалічна стіна | Crystal wall | `crystal-1/2` |
| wall-earthen | Земляна стіна | Earthen wall | `earthen-1/2` |
| wall-ice-cave | Крижана печера | Ice cave wall | `ice-cave-1/2` |
| wall-castle | Замкова кладка | Castle masonry | `castle-1/2` |
| wall-sewer | Каналізаційна стіна | Sewer wall | `sewer-1/2` |
| wall-dungeon-dark | Темна стіна підземелля | Dark dungeon wall | `dungeon-dark-1/2` |

Вода й спецповерхні (ground):

| key | варіанти | uk | en | анім./emissive |
| --- | --- | --- | --- | --- |
| water-murky | 1–3 | Мутна вода | Murky water | анім. `shallow` |
| sewer-water | 1–2 | Каналізаційні стоки | Sewer water | анім. `deep` |
| sea-floor | 1–2 | Морське дно | Sea floor | — |
| sewer-floor | 1–2 | Підлога каналізації | Sewer floor | — |
| mine-floor | 1–2 | Підлога шахти | Mine floor | — |
| crystal-floor | 1–3 | Кристалічна підлога | Crystal floor | emissive — **за рішенням власника** |
| glow-moss | 1 | Світний мох | Glowing moss | emissive — за рішенням |

Підключення:
- `ANIMATIONS` у `materials.ts`: додати 5 ключів води з наявними пресетами `shallow`/`deep` (без нового коду анімації).
- `EMISSIVE_FLOOR_CODES`: додати коди нових emissive-тайлів числами (модуль навмисно не імпортує каталог); тест звіряє коди з ключами. Emission-карту для FLUX немає — використовуємо самий колір як емісію (як пульс лави) або лишаємо без `emission`; рішення в плані після пробного рендера.
- `WALL_MATERIALS`: дописати 16 пар `[id, key]` у кінець; мітки `maps.editor.art.wallMaterial.<id>` в `messages/{uk,en}/maps.json` (текст як у таблиці + « · n»). Порядок у масиві = порядок у палітрі; UI не змінюється, бо `TexturePalette` уже ітерує `WALL_MATERIALS`.

### 5.3 Батч C — декалі + підземні об'єкти (штампи, 36)

Декалі — **нові рядки/файли штампів, а не тайли-текстури**: шар `decal` штампів уже існує в рендері й палітрі, `build.ts` автоматично включає рядок у `STAMP_DATA`, щойно з'являється файл. Нового UI не треба; тайловий шар для декалей не вводимо.

- 25 наявних CSV-декалей без файлів: усі 17 priority-1 (усі біоми) + 8 priority-2 з nature/settlement/building, щоб у кожному біомі з'явились декалі. Мітки вже є в `mapStamps.json`.
- 4 наявні підземні об'єкти: `stalagmite`, `crystal-cluster`, `glowing-mushrooms`, `fungus-giant`.
- 7 нових рядків `stamps.csv` (біом `dungeon`) + мітки в `messages/*/mapStamps.json`:

| id | layer | uk | en |
| --- | --- | --- | --- |
| roots-floor | decal | Коріння в підлозі | Floor roots |
| sewer-grate | decal | Каналізаційна решітка | Sewer grate |
| drain-channel | decal | Стічний жолоб | Drain channel |
| mine-rails | decal | Шахтні рейки | Mine rails |
| ore-vein | decal | Рудна жила | Ore vein |
| pipe-broken | object | Зламана труба | Broken pipe |
| mine-cart | object | Вагонетка | Mine cart |

Разом: A 36 + B 31 + C 36 = **103** ассети (67 тайлів у каталог, 36 штампів).

### 5.4 Оновлення каталогу й тестів

- `catalog.ts`: новий масив `GENERATED_TEXTURES` (`[family, layer, variants]`), розгортка в seed-и **після** `...textureSeeds()`; всередині батчу порядок фіксований, кожен наступний батч дописується після попереднього.
- `catalog.test.ts`: `ground 93 → 93+36+15 = 144`, `wallfill 8 → 24`; `catalog-snapshot.json` регенерувати і в diff перевірити, що перші 154 записи не змінились (окремий тест-guard на префікс, §8).
- `materials.test.ts`: ті самі числа + нові анімовані префікси.
- `stamps.test.ts` / `build.ts --check`: оновлений `stamps-data.ts` (+36).

## 6. Батчі й порядок

Порядок: **A → B → C** (A дає найбільшу користь, C залежить від конвеєра штампів, а не текстур). Кожен батч — окрема гілка-коміт-група, окремий підсумок.

На кожен батч:
1. Рядки в маніфест `docs/assets/texture-prompts/textures.csv` (або `stamps.csv` для C).
2. Пробний прогін 3–5 зображень → перегляд → корекція промптів.
3. Повний прогін генерації — **один процес, без паралелі** з тестами/lint/іншою генерацією.
4. Пост-обробка: seamless → 256×256 → WebP → метрики (§7).
5. **Контакт-лист:** один скриншот усього батчу (сітка тайлів + кожен тайл 2×2 для перевірки шва), масштаб ≤ 0,6; власник/рев'юер дивиться один кадр.
6. **KiB-звіт:** таблиця розмірів, сума, порівняння з бюджетом.
7. Підключення в каталог/мітки/тести; `pnpm test:related` на змінені файли.

Один повний `pnpm test:run` — у кінці всього S4, не по батчах.

## 7. Критерії приймання

| Критерій | Поріг |
| --- | --- |
| Розмір | 256×256, без alpha (тайли); ≤ 24 KiB на тайл WebP; сума нових тайлів ≤ 1,5 MiB; штампи — наявні ліміти `slice.ts` (≤ 200 KiB), ціль ≤ 40 KiB на клітинку |
| Безшовність | метрика `edgeSeam` = середня абсолютна різниця RGB між протилежними краями (стовпець 0 ↔ 255, рядок 0 ↔ 255), нормована до 0..1; **≤ 0,06** і не більше ніж 1,5× від середнього градієнта всередині тайла (щоб не карати «шумні» текстури). Поріг калібрувати на наявних 90 тайлах перед батчем A (перевірити) |
| Яскравість/контраст | середня luma у [0,18; 0,62], σ luma ≤ 0,18 — токени й лінії сітки лишаються читабельними; стіни можуть бути темнішими (нижня межа 0,10) |
| Однорідність | немає одного фокального об'єкта: max локальна σ (блок 64×64) ≤ 2× медіани блоків; візуально — на контакт-листі 2×2 нема очевидного повтору |
| Чистота | без тексту, підписів, водяних знаків, рамок, віньєтки (візуально на контакт-листі + негативний промпт) |
| Ліцензія | рядок у `public/assets/textures/LICENSES.md` для кожного файлу: файл, джерело (`FLUX.1 schnell` / ambientCG ID), seed, дата; для штампів — аналогічна таблиця `public/assets/map-stamps/LICENSES.md` |
| Каталог | id перших 154 тайлів незмінні; мітки uk/en для всіх нових ключів |

**Калібрування (Task 3, `scripts/assets/textures/calibrate.ts`, 102 наявні тайли).** p50/p95: `edgeSeam` ground 0,035/0,115, wallfill 0,077/0,270, textures 0,041/0,439; luma mean ground 0,292/0,796, wallfill 0,336/0,649; σ ground 0,071/0,194; `focusRatio` ground 1,20/1,57 (max 2,49). Через p95 > 0,06 для seam взято стелю 0,06. `TEXTURE_LIMITS` у `metrics.ts`: seam ≤ 0,06, luma [0,18; 0,62] (стіни ≥ 0,10), σ ≤ 0,18, focus ≤ 2. 55 з 102 наявних тайлів (старі PNG + 2 ambientCG) цих порогів не проходять — вони в явному списку винятків у `calibrate.test.ts` з точними невдалими перевірками; нові тайли мають проходити без винятків.

## 8. Тести

| Тест | Де | Що перевіряє |
| --- | --- | --- |
| Контракт каталогу | `catalog.test.ts` | оновлені лічильники шарів, унікальні id/key/assetFile, мітки uk+en для кожного ключа |
| Стабільність id | `catalog.test.ts` (новий кейс) | перші 154 записи snapshot збігаються поелементно (append-only guard) |
| Ліцензія/джерело | `catalog.test.ts` | файли з `/assets/textures` мають `source` згідно з маніфестом (жоден generated не позначений `cc0`) |
| Матеріали | `materials.test.ts` | 144 ground + 24 wallfill, анімовані префікси, `WALL_MATERIALS` унікальні id + мітки `maps.editor.art.wallMaterial.<id>` uk/en, `EMISSIVE_FLOOR_CODES` ⊂ коди ground |
| Бюджет розміру | `scripts/assets/textures/__tests__/budget.test.ts` | кожен файл у `public/assets/textures` ≤ 24 KiB (ambientCG-винятки явним списком), сума ≤ поточна + 1,5 MiB, 256×256, `validateTileAsset` проходить |
| Безшовність | там само | `edgeSeam` і luma-діапазон на закомічених ассетах (sharp raw, ~70 файлів — швидко) |
| Маніфест ↔ каталог | там само | кожен рядок `textures.csv` має тайл з тим самим ключем і файл; кожен generated-тайл у `/assets/textures` має рядок; `LICENSES.md` згенерований = закомічений |
| Штампи | наявні `scripts/assets/stamps/__tests__` + `build.ts --check` | нові рядки CSV валідні, `stamps-data.ts` актуальний, мітки в `mapStamps.json` |
| Скрипт | `scripts/assets/textures/__tests__/*.test.ts` | чисті функції: `edgeSeam`, `lumaStats`, парсер CSV, рендер `LICENSES.md` на синтетичних буферах |

Генерацію (Draw Things) тестами не викликаємо.

## 9. Ризики і відкриті питання

**Ризики:**
- Шви й повтор фокусу після half-roll — ловить `edgeSeam` + контакт-лист 2×2; перегенерація з іншим seed.
- Дрейф стилю між батчами / версіями Draw Things — фіксуємо модель, кроки (8), розмір, sampler і версію застосунку в шапці CSV; детермінованість не гарантується між версіями, тому файли комітимо, а CSV — це рецепт, не джерело істини.
- Фотореал ambientCG поруч з painterly — обмежуємо ≤10 і окремою категорією «Textures».
- Зсув id при помилковій вставці — тест-guard на префікс snapshot.
- Хибна CC0-ліцензія для generated WebP — явні поля `Seed` + тест.
- Ріст ваги для гравців — бюджет 1,5 MiB на ~67 тайлів (проти ~105 KiB за кожен наявний PNG).

**Хенд-офи в наступну сесію (UI):**
- Палітри показують 168 підлог плоским списком: потрібне групування за біомами/сімействами (один тайл-представник + варіанти) у `TexturePalette`/`FloorMaterialPicker`.
- Бейдж «світиться» для emissive (зараз лише `AnimatedBadge`).
- Фільтр біому для декалей у палітрі штампів, якщо їх стане незручно шукати.

**Відкриті питання власнику:** джерело (§4.3, головне); бюджет KiB; emissive для `crystal-floor`/`glow-moss`; чи перекодовувати 90 наявних PNG у WebP окремою задачею.

## 10. Повторне використання

| Що | Як |
| --- | --- |
| `scripts/assets/tiles/validate.ts` (`validateTileAsset`, `TILE_ASSET_MAX_BYTES`) | валідація кожного нового тайла в скрипті й у budget-тесті |
| `scripts/assets/stamps/*` (`csv.ts`, `prompts.ts` зі `STAMP_STYLE_CORE`, `slice.ts`, `validate.ts`, `build.ts`) | батч C цілком на наявному конвеєрі; лише нові рядки CSV |
| `docs/assets/tile-prompts/tiles.csv` | стильовий префікс і формат промптів для нового `textures.csv` |
| `~/Downloads/fantasy-tokens/generate_tiles.py` | логіка `seamless()`, `seed_for()` (sha256 від імені), 2×2 preview, resumable — переносимо в `scripts/assets/textures/generate.py` (або TS-обгортку), шлях до CSV — відносний до репо |
| `sharp` (вже в залежностях) | ресайз, WebP-енкод, raw-пікселі для метрик, контакт-лист |
| `TILE_CATALOG`, `tileAssetPath`, `tileDefinition` | без змін API; лише нові seed-и й явні поля |
| пресети `shallow`/`deep`/`lava` у `materials.ts` | анімація нової води без нового коду |

Нове: `scripts/assets/textures/` (`generate`, `encode.ts`, `metrics.ts`, `contact-sheet.ts`, `licenses.ts`, тести) і маніфест `docs/assets/texture-prompts/textures.csv` (`key,layer,family,variant,biome,source,prompt,seed,source_ref`). Причина: ні tile-, ні stamp-конвеєр не має WebP-енкоду безшовних тайлів, метрики шва й генерації `LICENSES.md`.

## 11. Оцінка вартості виконання

- **Агенти (Sonnet):** ~8–10 диспатчів — скрипт+метрики+тести (1–2), калібрування порогів на наявних тайлах (1), по батчу: підключення каталогу/міток/тестів (3), батч C build+мітки (1), фінальні docs/STATUS (1). Плюс одне фінальне рев'ю Opus.
- **FLUX (якщо обрано):** ~103 зображення × ~80 с ≈ 2,3 год + ~30 % перегенерацій ≈ **3 год** локального часу, у три окремі прогони (по батчу), без паралелі з тестами. Для ambientCG-only — ~1 год ручної роботи замість цього.
- **Перевірка:** 3 контакт-листи (по одному скриншоту ≤0,6) + один live-прогін на preview-стенді в кінці (палітра «Вигляд» і Art editor показують нові матеріали).
- Перед стартом ланцюжка перевірте `/usage`; S4 вміщується в одну-дві сесії, після батчу B — handoff і свіжа сесія.
