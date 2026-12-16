# Map textures content fill — план

> **Для виконавців:** superpowers:subagent-driven-development (Sonnet-агенти по задачах/батчах, Opus лише фінальний огляд). Кроки з чекбоксами. Lean-план: сигнатури, тест-кейси, рішення; код — лише де неочевидний.

**Мета:** +67 тайлів (36 біомних підлог, 16 стін, 15 вода/спец) і +36 штампів (декалі/підземні об'єкти), без UI.

**Архітектура:** FLUX.1 schnell (Draw Things, локально) → `seamless` → 256×256 WebP → метрики → контакт-лист; тайли в `public/assets/textures/`, seed-и дописуються в кінець `SEEDS`; штампи йдуть наявним конвеєром `scripts/assets/stamps/*`.

**Стек:** TypeScript (tsx), sharp, vitest, Python (PIL/numpy, перенос з `~/Downloads/fantasy-tokens/generate_tiles.py`).

**Spec:** `docs/superpowers/specs/2026-12-14-map-textures-design.md` (рішення власника — у шапці).

## Global Constraints
- id тайлів лише дописуються в кінець `SEEDS`; перші 154 записи snapshot не змінюються.
- Тайл: 256×256, без alpha, WebP, ≤ 24 KiB; сума нових тайлів ≤ 1,5 MiB.
- Без кирилиці в коді; тексти — `messages/{uk,en}/*.json`; коментарі англійською і мінімальні.
- Не чіпати `components/**`, шаблони, міграції, Supabase. Не пушити; мердж у локальний main лише після «так».
- Emissive не додаємо (`EMISSIVE_FLOOR_CODES` без змін).
- Важкі прогони (генерація, повний `test:run`, контакт-листи) — по одному; перед стартом `ps -Ao pid,pcpu,command -r | grep -E "eslint|vitest|next|DrawThings|python"`.
- Тести: `pnpm test:related <файли>`/`test:changed`; один повний `pnpm test:run` — перед мерджем. Lint: `pnpm exec eslint --fix <файли>`.

## Review Focus
1. Згенерований WebP у `/assets/textures` отримує `source: cc0` і `autotile: none` (див. `toDefinition`) → тест на явні поля.
2. Вставка seed-у не в кінець → зсув id → тест-guard на префікс snapshot.
3. Тайл із помітним швом/фокальним об'єктом проходить на око → метрики `edgeSeam`/`focus` + 2×2 у контакт-листі.
4. Стіна без підпису в `maps.editor.art.wallMaterial.<id>` → «сирий» ключ у палітрі → тест uk+en.
5. Штамп із файлом, але без мітки в `mapStamps.json` → `build.ts --check` + тест міток.

## Структура файлів
- Create `scripts/assets/textures/`: `csv.ts` (маніфест), `metrics.ts` (`edgeSeam`, `lumaStats`, `focusRatio`), `encode.ts` (WebP з бюджетом), `contact-sheet.ts`, `licenses.ts`, `generate.py`, `calibrate.ts`, `run.ts` (post-process CLI), `__tests__/`.
- Create `docs/assets/texture-prompts/textures.csv` (`key,layer,family,variant,biome,source,prompt,seed,source_ref`).
- Modify `lib/constants/tilesets/catalog.ts` (поля `Seed`, `GENERATED_TEXTURES`), `lib/constants/map-art/materials.ts` (`ANIMATIONS`, `WALL_MATERIALS`), `messages/{uk,en}/{tileLabels,maps,mapStamps}.json`, тести каталогу/матеріалів, `public/assets/textures/LICENSES.md`, `docs/assets/stamp-prompts/stamps.csv`.

---

### Task 1: Інструментарій скрипта (метрики, енкод, маніфест, ліцензії)

**Files:** Create `scripts/assets/textures/{csv,metrics,encode,licenses,contact-sheet,run}.ts`, `generate.py`, `__tests__/{metrics,csv,encode,licenses}.test.ts`.

**Interfaces — Produces:**
```ts
// metrics.ts — raw RGB, 0..1
export function edgeSeam(px: Uint8Array, w: number, h: number): number; // mean |col0-colW-1|, |row0-rowH-1|, normalised
export function lumaStats(px: Uint8Array, w: number, h: number): { mean: number; sigma: number };
export function focusRatio(px: Uint8Array, w: number, h: number): number; // max block(64) sigma / median block sigma
// encode.ts
export async function encodeTile(src: Buffer, maxBytes = 24 * 1024): Promise<Buffer>; // 256x256, no alpha, q80→70, effort 6; throws if still > maxBytes
// csv.ts
export interface TextureRow { key: string; layer: 'ground'|'wallfill'; family: string; variant: number; biome: string; source: 'flux'|'ambientcg'; prompt: string; seed: number; sourceRef: string }
export function parseTextureCsv(text: string): TextureRow[];
// licenses.ts
export function renderLicenses(rows: readonly TextureRow[], legacy: string): string; // deterministic markdown
```
`generate.py`: порт `generate_tiles.py` (Draw Things `127.0.0.1:7860`, FLUX schnell 8 кроків, `seamless()`, seed = sha256(key), resumable, `--only KEY`, `--redo KEY`), читає `textures.csv` за відносним шляхом до репо, пише сирі PNG у scratch, не в `public/`.
`run.ts`: сирі PNG → `encodeTile` → `public/assets/textures/<key>.webp` → метрики → звіт KiB + `contact-sheet` (одна PNG, сітка, кожен тайл 2×2, scale ≤ 0.6) → `LICENSES.md`.

- [ ] Тести (падають): `edgeSeam` синтетичний безшовний градієнт ≈ 0, плитка з різкою різницею країв > 0.2; `lumaStats` на однотонному; `focusRatio` рівномірний ≈ 1, з яскравою плямою > 3; `encodeTile` повертає 256×256 WebP без alpha ≤ 24 KiB і кидає на шумі (>24 KiB); `parseTextureCsv` (лапки, коми в промпті, дубль key → помилка); `renderLicenses` детермінований, відсортований.
- [ ] Реалізувати до зелених; `pnpm test:run scripts/assets/textures`.
- [ ] Commit `feat(assets): texture pipeline tooling`.

### Task 2: Явні source/license/autotile в `Seed` + `GENERATED_TEXTURES` + guard

**Files:** Modify `lib/constants/tilesets/catalog.ts`, `lib/constants/tilesets/__tests__/catalog.test.ts`.

**Interfaces — Produces:** `Seed` отримує `source?: TileDefinition['source']`, `license?: string`, `autotile?: TileDefinition['autotile']`; `toDefinition` бере їх раніше за виведення з `assetUrl` (для наявних 154 результат ідентичний). `GENERATED_TEXTURES: readonly (readonly [family: string, layer: 'ground'|'wallfill', variants: number])[]` розгортається в `{key: `${family}-${n}`, assetFile: `${key}.webp`, assetUrl: `/assets/textures/${key}.webp`, source: 'generated', license: 'Proprietary generated asset', autotile: layer==='ground' ? 'ground-16' : 'none'}` **після** `...textureSeeds()`. Порожній на цьому кроці.

- [ ] Тест (падає): префікс-guard — `TILE_CATALOG.slice(0,154)` ≡ `catalog-snapshot.json.slice(0,154)` поелементно; тест: тайл із `assetUrl` і `source:'generated'` не отримує `cc0`/`attribution`.
- [ ] Реалізувати; snapshot не регенерувати (порожній масив); `pnpm test:related lib/constants/tilesets/catalog.ts`.
- [ ] Commit `feat(tiles): explicit source/license/autotile on seeds`.

### Task 3: Калібрування порогів

**Files:** Create `scripts/assets/textures/calibrate.ts`; Modify spec §7 (фіксувати фактичні пороги).

- [ ] Прогнати метрики по наявних 90 ground + 6 wallfill PNG; вивести p50/p95 `edgeSeam`, luma, `focusRatio`; встановити пороги (`edgeSeam ≤ p95 наявних`, але не вище 0.06; luma [0.18, 0.62], стіни ≥ 0.10; `focusRatio ≤ 2`) і зафіксувати константами в `metrics.ts` (`TEXTURE_LIMITS`). Тест: усі наявні тайли проходять `TEXTURE_LIMITS` (вийнятки — явним списком у тесті з причиною).
- [ ] Commit.

### Task 4: Батч A — 36 біомних підлог (12 сімейств × 3)

Список і підписи — spec §5.1. **Files:** Modify `textures.csv`, `catalog.ts` (`GENERATED_TEXTURES` += 12 рядків `[family,'ground',3]`), `messages/{uk,en}/tileLabels.json` (`<family>-<n>`: uk «<назва> · n», en «<name> (variant n)»), тести (`catalog.test.ts`: ground 93→129; `materials.test.ts`: 129), snapshot, `LICENSES.md`, `public/assets/textures/*.webp`.

- [ ] CSV-рядки з промптами (префікс як у `tiles.csv`, seed = sha256(key)).
- [ ] Пробний прогін 5 зображень (`generate.py --only …`), переглянути, скоригувати префікс/негатив; рішення про fallback ambientCG (≤ 10 на весь S4) — лише для матеріалу, що не вдається за 3 спроби.
- [ ] Повна генерація (один процес) → `run.ts` → метрики; відхилені — `--redo` з іншим seed (зафіксувати в CSV).
- [ ] **Контакт-лист**: один скрін (scale ≤ 0.6) — показати власнику/контролеру; **KiB-звіт** (сума ≤ 1.5 MiB накопичувально).
- [ ] Підключити каталог/мітки/тести; регенерувати snapshot, перевірити, що diff лише дописує; `pnpm test:related` на змінені файли.
- [ ] Commit `feat(textures): batch A biome floors`.

### Task 5: Батч B — 16 стін + 15 вода/спец

Список — spec §5.2. **Files:** ті самі + `materials.ts`: `ANIMATIONS` += `water-murky-{1,2,3}` (`shallow`), `sewer-water-{1,2}` (`deep`); `WALL_MATERIALS` += 16 пар `[id,key]` (`mine-timber-1`→`wall-mine-timber-1` …); `messages/{uk,en}/maps.json` → `editor.art.wallMaterial.<id>`.

- [ ] Тести: wallfill 8→24, ground 129→144; кожен id з `WALL_MATERIALS` має мітку uk+en; нові анімовані ключі мають `animation`; `crystal-floor`/`glow-moss` БЕЗ animation і не в `EMISSIVE_FLOOR_CODES`.
- [ ] Далі як у Task 4: пробні 5 → повний прогін → контакт-лист → KiB → підключення → тести → commit `feat(textures): batch B walls and water`.

### Task 6: Батч C — 36 штампів (декалі + підземні об'єкти)

**Files:** Modify `docs/assets/stamp-prompts/stamps.csv` (+7 рядків зі spec §5.3), `messages/{uk,en}/mapStamps.json` (+7 міток), згенеровані `public/assets/map-stamps/*.webp`, `lib/constants/map-art/stamps-data.ts` (через `scripts/assets/stamps/build.ts`), `public/assets/map-stamps/LICENSES.md`.

- [ ] Спершу прочитати `scripts/assets/stamps/run.ts` і запустити конвеєр на 1 листі (9 штук) → перегляд → повні листи (25 декалей: усі 17 priority-1 + 8 priority-2 nature/settlement/building; 4 підземні об'єкти; 7 нових).
- [ ] `build.ts --check`, `pnpm test:run scripts/assets/stamps lib/constants/map-art`: `STAMP_DATA` +36, мітки є.
- [ ] Контакт-лист (1 скрін), KiB (≤ 40 KiB/клітинка ціль, ліміт 200).
- [ ] Commit `feat(stamps): batch C decals and underground objects`.

### Task 7: Завершення

- [ ] Бюджет-тест `scripts/assets/textures/__tests__/budget.test.ts` (файл ≤ 24 KiB, сума нових ≤ 1.5 MiB, 256×256, manifest↔catalog, `LICENSES.md` = згенерований) і тест метрик на закомічених ассетах.
- [ ] Один повний `pnpm test:run` (перевірити `ps`), `pnpm cycles`, tsc.
- [ ] `/simplify` на diff (1 агент); фінальний огляд Opus (1 агент).
- [ ] `docs/architecture/map-modes.md` (розділ про текстури: джерела, append-only id, пайплайн, бюджет), `docs/STATUS.md`, рядок S4 у `.superpowers/coord/2026-12-14-polish.md`; у STATUS — хенд-офи для UI (групування палітри по біомах, бейдж, фільтр біомів декалей) і відкладена задача «90 PNG → WebP».
- [ ] Чекати «так» → мердж у локальний main (без push) → прибрати worktree/гілку; TaskStop для завершених агентів.

## Самоперевірка
- Покриття spec: §5.1→T4, §5.2→T5, §5.3→T6, §5.4/§8→T2,T4–T7, §7→T3,T7, §10→T1. Emissive (§5.2) знято рішенням власника.
- Типи узгоджені: `TextureRow`/`TEXTURE_LIMITS`/`GENERATED_TEXTURES` визначені до використання.
- Контрольні точки контексту: після Task 5 — handoff і нова сесія (≈150k).
