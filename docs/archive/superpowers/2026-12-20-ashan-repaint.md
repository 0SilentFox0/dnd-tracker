# Перемалювання «Асхан» під еталон: план

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development (Sonnet-виконавці; браузерні цикли — один агент із власним циклом «правка → білд → браузер»). Steps use `- [ ]`.

**Goal:** коренева карта HOMM5 «Асхан» (`cmvrfobu10001la08ihans388`) перемальована в редакторі світу й збігається з `terrain-src/audit-2026-12-18/ref-ashan.webp` за метриками спеки; Inkarnate для інших карт не змінився.

**Spec:** `docs/archive/superpowers/2026-12-20-ashan-repaint-design.md` (рішення D1–D9, пороги приймання). Ledger: `.superpowers/sdd/2026-12-18-terrain-rework-b2-atlas/` (продовжувати `progress.md`, звіти `ashan-*-report.md`), правила виконавців — `common-rules.md` там же.

**Порядок:** 1 → 2 → 3 → 4 → 5 → 6 → **7 (браузер 1)** → **8 (браузер 2)** → **9 (браузер 3, якщо треба)** → 10. Пакетування: 1+5 (скрипти, без білду), 3+4 одна диспатч-задача.

## Global Constraints

- `common-rules.md` діє повністю: чужі незакомічені файли (`components/world/*`, `world-atlas.css`, `scripts/terrain/*` **крім** `scripts/terrain/look/`, `lib/constants/terrain/stamps*.ts`, `public/assets/terrain/stamps/*`, `stamp-decisions.md`); ключі `messages/*/terrain.json` і `whatsNew.json` — лише через staged-blob.
- Числа — лише в `lib/constants/terrain/atlas.ts`; `atlasDefines('inkarnate')` == нинішній `atlasDefines()` байт-у-байт (пін-тест, Task 2).
- Схематичний вигляд, бій, локація — без змін, їхні тести зелені без правок. Нових спрайтів не генерувати.
- **«Асхан»: жодного PUT/Save, доки `terrain-backup backup` і `protect --apply` не виконані й маніфест не перевірено** (Task 7, крок 1). Генерацію на «Асхані» не запускати.
- Білд/сервер/браузер — лише в задачах 7–9 (≤ 3 білди кожна; білд ≈ 10 хв; перед білдом `ps` — не паралельно з іншим важким процесом; сервер :3000 узгоджує контролер).
- Тести — лише свої файли, один процес; повний `pnpm test:run` — раз у кінці епіка.
- Файли ≤ 500 рядків, `@/` імпорти, коментарі англійською лише «чому». Нічого не пушити; коміти в `feat/terrain-painter`, трейлер `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Рішення (зафіксовані, деталі — у спеці)

1. Пер-картковий тон `scene.atlasTone: 'inkarnate' | 'bright'` через define-варіанти, кеш програм за тоном (D1).
2. Берегове сяйво — гілка під `#if GLOW_K > 0` (D3); тон в анім-масці — G третьої секції = 255.
3. Обриси з еталона + ручні правки; ґрунти рас — за полігонами маркерів-зон (D4).
4. Гори — килим + 15–25 ручних акцентів; кораблі — поза кроком (D5, D6).
5. Підписи англійською, `LABEL_STYLE[tone][kind]`, новий `kind: 'city'` (D6).
6. Бекап/захист/відновлення — `scripts/maps/terrain-backup.ts` (D7); ін'єкція — шлях recreate (D8); прод — поза кроком (D9).

## Review Focus

1. Inkarnate не змінився: пін define-ів, D (Arturia) один скрін.
2. Старі сцени без `atlasTone` відкриваються як раніше; схема відкидає `atlasTone` поза `world`.
3. Анім-маска: старі формати (200/220/240) декодуються як раніше; `bright` не ламає `animFormatOf`.
4. Бекап-скрипт: dry-run за замовчуванням, `protect` змінює лише локальний рядок, `restore` ідемпотентний.

---

### Task 1: Профіль `ashan` у compare.py

**Files:** `scripts/terrain/look/compare.py`, `scripts/terrain/look/README.md`.

- [ ] `--profile {arturia,ashan}` (типово `arturia` — поточна поведінка незмінна). `ashan`: маска моря `hue 185–230 ∧ S > .12` (без порогу V); регіони (px еталона 800×600): `hge (380,250,440,290)`, `ranaar (560,250,640,300)`, `silver (220,410,300,470)`, `irollan (230,110,300,160)`, `grimheim (340,100,400,160)`, `heresh (490,380,540,440)`, `sea_w (20,330,90,420)`, `sea_n (640,10,780,60)`; `--ours` масштабується до розміру еталона без кропу (аспект однаковий).
- [ ] Нові метрики профілю: `land_iou` (суша ours ∩ ref / ∪), `islands` (компоненти суші ≥ 20 px, обидва), `glow_v` (середнє V води в смузі 0–6 px від берега), `sea_rgb` для `sea_w/sea_n`.
- [ ] Кропи ×3 для 6 регіонів (`<tag>-crops.jpg`, еталон зверху) + `<tag>-compare.jpg` і `<tag>-outline.jpg` (контур суші еталона поверх нашого).
- [ ] `--self-test`: еталон проти самого себе → `land_iou == 1`, різниці 0; еталон проти себе зі зсувом 4 px → `land_iou < 1`.

### Task 2: Тон атласу — ядро (`core:` коміт)

**Files:** `types/terrain.ts`, `lib/schemas/terrain.ts`, `lib/constants/terrain/world-channels.ts` (`atlasToneOf`), `lib/constants/terrain/atlas.ts`, споживачі `atlasDefines()` (`world/shaders.ts`, `world/relief-glsl.ts`, `world/river-layer.ts`, `world/anim-renderer.ts`, `canvas/terrain/shaders.ts`), `world/pass.ts`, `world/scatter-key.ts`, `stamp-draw.ts`, `lib/utils/terrain/world/anim-mask.ts`, `bake.ts`.

```ts
export type AtlasTone = 'inkarnate' | 'bright';
export const atlasToneOf = (s: Pick<TerrainScene, 'mode' | 'stampLook' | 'atlasTone'>): AtlasTone =>
    s.mode === 'world' && stampLookOf(s) === 'painted' ? (s.atlasTone ?? 'inkarnate') : 'inkarnate';
export const ATLAS_TONES: Record<AtlasTone, AtlasToneOverrides>; // inkarnate = {}
export function atlasDefines(tone: AtlasTone = 'inkarnate'): string;
export function atlasTable<K extends keyof AtlasToneOverrides>(tone: AtlasTone, key: K): ...; // CPU-side merged table (carpet, stamp grade)
```

- [ ] Тест-пін: `atlasDefines('inkarnate')` === рядок до зміни (знімок з HEAD у фікстурі); `atlasDefines('bright')` відрізняється лише рядками з overrides (порівняння множин рядків).
- [ ] Схема: `atlasTone: z.enum(['inkarnate','bright']).optional()`; поза `world` → issue (як `stampLook`). Тести: прийнято у світі, відхилено в бою/локації, відсутнє = `inkarnate`.
- [ ] Кеш програм за тоном (ключ `${tone}`), зміна тону в `renderer.setScene` → перекомпіляція; тест на фабрику кешу (два тони → дві програми, той самий тон → та сама).
- [ ] `scatter-key` включає тон; `stampGrade`/килим читають `atlasTable(tone, …)`.
- [ ] Анім-маска: `worldAnimMaskPixels(..., tone)` пише G третьої секції = 255 для `bright`; `animFormatOf` повертає `tone`. Тести: старі 200/220/240 і `painted` — як раніше; `bright` декодується; A-байт не змінюється.
- [ ] Порожні overrides для `bright` у цій задачі (числа — Task 3), тож візуально нічого не змінюється.

### Task 3: Тон `bright` — числа й берегове сяйво

**Files:** `lib/constants/terrain/atlas.ts`, `lib/utils/canvas/terrain/world/atlas-glsl.ts`, `blur-pass.ts` (лише якщо `dpx` коротший за 23 ref-px), тести `atlas-light`/`shaders`.

- [ ] `ATLAS_TONES.bright` — стартові числа з D2 спеки (море, суша, градація, `ATLAS_SHADE`, `ATLAS_COAST` з `rippleW: 0`, `ink .25`, `beachPx ≈ 5`, `GLOW_K/GLOW_PX/GLOW_GAMMA`, `PAL_GLOW`; килим: `mountSize`, вага `mountain-range`, `sets.hills.density 0`, `sets.grass.density 0`).
- [ ] Сяйво в `atlasColor` під `#if GLOW_K > 0` (D3). Тест: рядок `atlasDefines('inkarnate')` має `GLOW_K 0.0`, шейдер компілюється (наявний тест компіляції GLSL-тексту) для обох тонів.
- [ ] Виміряти, до якої відстані `dpx` коректний; якщо < 23 ref-px — розширити поле лише для `bright` (визначити `#define`, не нова ціль розмиття). Записати вимір у звіт.
- [ ] Піни `atlas-light`/`shaders` — свідомо оновлені лише для `bright`; `inkarnate` — без змін.

### Task 4: Підписи за тоном, `kind: 'city'`, відтінок символів, перемикач тону

**Files:** `types/terrain.ts` (`TerrainLabel.kind` += `'city'`), `lib/schemas/terrain.ts`, `lib/utils/canvas/terrain/world/labels.ts`, інструмент підпису (вибір класу), шейдер/пакет штампів (якщо треба `hue`), `components/terrain/world/WorldToolPanels.tsx`, `messages/{uk,en}/terrain.json`, `lib/onboarding/whats-new.ts` + `messages/*/whatsNew.json`.

```ts
export const LABEL_STYLE: Record<AtlasTone, Record<LabelKind, { font: string; fill: string; halo: string }>>;
```

- [ ] `LABEL_STYLE.inkarnate` = нинішні `LABEL_FONTS` + палітра `color/ink` (тест: рендер-параметри inkarnate незмінні; `city` = як `area`). `bright`: region — `700 Cormorant SC`, fill ≈ `rgb(58,40,24)`, halo кремовий; sea — `700 Cormorant SC`, fill ≈ `rgb(32,58,104)`; city — `italic 500 Alegreya`, fill ≈ `rgb(170,30,24)`; area — `italic 500 Alegreya`, fill ≈ `rgb(40,96,48)`. Ключ кешу підписів включає тон.
- [ ] Інструмент підпису: клас `city` у переліку класів (i18n `terrain.world.label.kind.city`).
- [ ] `stamp.hue` для painted ручних символів: перевірити, чи застосовується; якщо ні — поворот відтінку в шейдері штампів лише для ручних символів суші (автоштампи — без змін). Тест на пакет інстансів (hue доходить до атрибута).
- [ ] Перемикач тону: `HudChipTabs` під «Вигляд», видно лише для `color` + `painted`; `api.updateScene({ atlasTone })`. i18n `terrain.map.tone.{label,inkarnate,bright}` (uk «Тон»: «Приглушений» / «Яскравий»).
- [ ] What's new: запис `atlas-bright-tone` + ключі в обох `whatsNew.json` (правило onboarding).

### Task 5: Бекап / захист / відновлення

**Files:** `scripts/maps/terrain-backup.ts`, `scripts/maps/lib/terrain-backup-plan.ts`, `scripts/maps/__tests__/terrain-backup-plan.test.ts`.

```ts
export interface BackupManifest { mapId: string; campaignId: string; takenAt: string;
    worldMap: { imageUrl: string; width: number; height: number };
    terrainArt: TerrainArtRow | null; markers: MarkerRow[]; files: { url: string; path: string; sha256: string }[] }
export function filesToBackup(map, art): string[];                 // imageUrl, bakedUrl, animUrl, scene.masks — без дублікатів і null
export function protectPlan(map, newKey): { copyFrom: string; copyTo: string; setImageUrl: string };
export function restorePlan(manifest, current): { deleteTerrainArt: boolean; setWorldMap: {...}; reupload: string[] };
```

- [ ] Тести планів: карта без `terrain_art` → лише `imageUrl`; дублікати URL зливаються; `protectPlan` кладе копію в `<campaign>/` того ж бакета; `restorePlan` на вже відновленій карті — нічого (ідемпотентність); оригінал зник → `reupload` містить його.
- [ ] CLI: `backup --map <id> [--out]`, `protect --map <id>`, `restore --manifest <path>`; dry-run друкує план, `--apply` виконує; `protect` відмовляє, якщо немає свіжого маніфесту для цієї карти. Сховище — service-role клієнт з наявних `lib/supabase/*`, копія — `storage.from(bucket).copy`.
- [ ] Не запускати проти «Асхана» в цій задачі (лише dry-run на тестовій карті D).

### Task 6: Розкладка Ашана — маски й сцена офлайн

**Files:** `scripts/terrain/look/ashan-masks.py`, `scripts/terrain/look/ashan-scene.py`, `scripts/terrain/look/ashan-layout.json`, README.

- [ ] `ashan-masks.py --ref <ref> --zones <manifest.json> --out <dir>`: профіль D4 (суша/море з сяйвом як морем, острівці ≥ 12 px, ліс, гори, сніг Грімхельму, пагорби, зони рас з полігонів маркерів) → 8 RGBA PNG 1024×768 у порядку `WORLD_CHANNELS` (список каналів імпортувати з одного місця: згенерувати `channels.json` з `world-channels.ts` невеликим tsx-кроком або звірити тестом), `preview.png`, stdout `land_iou`/`islands` проти еталона. Ціль до ручних правок: IoU ≥ .93.
- [ ] `ashan-layout.json` (px еталона): символи (`t`, `v`, `x`, `y`, `s`, `hue`) для всіх міст еталона (перелік — D6 спеки, назви — з кропу ×3), 15–25 гірських акцентів, ріки (точки), підписи (`text`, `kind`, `x`, `y`, `size`, `r`) — регіони, моря, міста, Twilight Archipelago. Кораблі не ставити.
- [ ] `ashan-scene.py` → `scene-patch.json` (stamps/labels/paths у координатах сцени 4096×3072, `atlasTone: 'bright'`, `stampLook: 'painted'`, `worldScale: 1`, `style: 'color'`).
- [ ] Самоперевірка: `preview.png` + накладка символів/підписів поверх еталона (`layout-overlay.jpg`) у `steps/`.

### Task 7: Браузерний цикл 1 — бекап, ін'єкція, перше запікання

Агент Sonnet, ≤ 3 білди. Скріни — `terrain-src/audit-2026-12-18/steps/AS-1-*`.

- [ ] **Крок 1 (обов'язково першим):** `terrain-backup backup --map cmvrfobu10001la08ihans388 --apply` → перевірити маніфест (файл картинки збігається з еталоном ≈ 2/255, 7 полігонів зон); `protect --apply` → у локальній БД `imageUrl` = копія, оригінальний URL відкривається.
- [ ] Білд; Task 6 на маніфесті (зони) → маски; DM-сторінка: `upload-url` + аплоад 8 масок → `PUT terrain` (scene-patch + маски, `expectedSceneVersion` з GET) — перевірити, що перша PUT для наявної карти без `terrain_art` проходить (ризик 6 спеки); відкрити редактор → Save → запікання.
- [ ] `compare.py --profile ashan` → звіт; кропи; тюнінг чисел `ATLAS_TONES.bright` (≤ 2 додаткові білди). Перевірити D (Arturia): один скрін, без змін.
- [ ] Консоль без помилок шейдера; кадр/запікання/розсип у бюджетах.

### Task 8: Браузерний цикл 2 — ручні правки обрисів і композиції

- [ ] Пензлем у редакторі: протоки, острівці, край пустелі, межі зон рас — за `<tag>-outline.jpg`; символи/підписи — підсунути за накладкою. Save після кожного блоку правок.
- [ ] Тюнінг чисел за регіонами (гори Грімхельму/Хереша, крони Іролану, охра) — ≤ 3 білди. `compare.py` після кожного Save.
- [ ] Ціль: усі пороги таблиці приймання спеки, крім суб'єктивного «ідентична».

### Task 9: Браузерний цикл 3 (лише якщо пороги не пройдено) + перегляд гравцем

- [ ] Залишкові пороги; `restore --manifest` dry-run (не застосовувати) — показати, що відкат готовий.
- [ ] Перегляд гравцем (`world/view`, анім-шар `bright`) — власник логіниться тестовим гравцем; агент лише готує кроки.

### Task 10: Документи

- [ ] `docs/architecture/terrain.md` — розділ «Світ: тон `bright` і Асхан» (тон, сяйво, підписи за тоном, бекап-скрипт, правило спільного сховища).
- [ ] `docs/STATUS.md`, `HANDOFF-terrain-rework-b2.md` — критерій епіка: стан, відкрите (кораблі, прод-перенесення D9, sweep після push), маніфест бекапу.
- [ ] Звіти циклів у ledger; фінальне рев'ю Opus B+B2+B3+Ашан — після цього кроку.
