# Terrain painter — частина 5: ассети. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Повний набір штампів (усі категорії × стилі `color`/`ink`) і текстур ґрунтів/дахів у `public/assets/terrain/` + маніфест, що генерує TS-каталог ядра.

**Architecture:** Генерація локально через Draw Things (FLUX schnell, HTTP :7860) скриптами-нащадками spike (`docs/research/terrain-painter-spike/stampgen/`), перенесеними в `scripts/terrain/stampgen/`. Аркуш на пурпуровому тлі → key-out → нарізка → dHash-дедуп → WebP з альфою. `scripts/terrain/build-stamp-catalog.ts` перетворює `manifest.json` у `lib/constants/terrain/stamps-data.ts`.

**Tech Stack:** Python 3 (Pillow, numpy — лише локальний тулінг, не в `package.json`), Draw Things FLUX schnell, `tsx`, Vitest.

**Spec:** `docs/archive/superpowers/2026-12-17-terrain-painter-design.md` (§3 «Ассети»); контракт маніфесту — план частини 1, Task 2.

## Global Constraints

- Worktree `../dnd-tracker-terrain-assets`, гілка `feat/terrain-assets` від `feat/terrain-painter@3e4aca5c5`; змінює **лише** `scripts/terrain/`, `public/assets/terrain/`, `lib/constants/terrain/stamps-data.ts`, тести каталогу ассетів.
- Маніфест: `{ version: 1, styles: { color|ink: { [category]: { variants: string[]; baseScale: number; footprint: number } } } }`, шляхи від `public/`.
- Обидва стилі для кожної категорії; ≥ 6 варіантів на категорію; WebP з альфою; без тексту/літер на штампах.
- Бюджет ваги: штамп ≤ 60 КБ, усі штампи стилю ≤ 6 МБ, текстура ≤ 150 КБ (як наявні `public/assets/textures`).
- 0 $: лише локальна генерація; ліцензії — запис у `public/assets/terrain/LICENSES.md` (власна генерація, модель FLUX.1 schnell Apache-2.0).
- Генерація довга (~3–5 год): запускати `nohup` у фоні, стан — `scripts/terrain/stampgen/state.json`, перезапуск продовжує з місця.

## Review Focus

1. **Залишки пурпурового ореолу** на краях після key-out — видно на темних і пергаментних тлах (Task 2: тест «no magenta fringe»: частка пікселів з `r>200,b>200,g<80` і альфою > 0 < 0.1%).
2. **Штамп, що торкається краю аркуша** (обрізаний об'єкт) — має відкидатися, а не потрапляти в набір (Task 2: тест на синтетичному аркуші).
3. **Майже дублікати** — dHash-відстань < 6 між варіантами однієї категорії → відкидається (Task 2).
4. **Невідповідність масштабу між категоріями** (дерево більше за гору) — `baseScale` у маніфесті нормалізує (Task 3: тест порядку `footprint` гора > пагорб > дерево).
5. **Категорія без `ink`-варіантів** — каталог має давати `[]`, а збірка маніфесту має падати з переліком пропущених (Task 3).

---

### Task 1: Перенесення тулінгу і перелік категорій

**Files:**
- Create: `scripts/terrain/stampgen/{spec,gen,run,slice,contact}.py` (з `docs/research/terrain-painter-spike/stampgen/` — `spec.py`, `gen.py`, `run3.py`→`run.py`, `slice3.py`→`slice.py`, `contact3.py`→`contact.py`), `scripts/terrain/stampgen/README.md` (запуск, вимоги, Draw Things налаштування)
- Modify: `spec.py` — додати категорії: `swamp-tree`, `bush`, `rock`, `cliff`, `jungle-tree`, `cactus`, `dune`, `crater`, `crystal`, `ice`, `reef`, `ship-wreck`, `dock`, `bridge`, `camp`, `farm-field`, `standing-stone`; групи для бою (top-down): `boulder`, `log`, `crate`, `barrel`, `bush-top`, `tree-top` — з окремим `STYLE_TOPDOWN`.

- [ ] **Step 1:** Перенести файли, прибрати абсолютні шляхи старого scratchpad (усі шляхи — від `scripts/terrain/stampgen/` або аргумент `--out`).
- [ ] **Step 2:** `python3 scripts/terrain/stampgen/spec.py --list` друкує категорії × стилі × кількість аркушів; перевірити, що кожна категорія має ≥ 12 описів варіантів.
- [ ] **Step 3:** Пробний прогін 1 аркуша (`run.py --only mountain --style color --sheets 1`) — аркуш у `raw/`.
- [ ] **Step 4:** `git commit -m "chore(terrain): stamp generation tooling"`

### Task 2: Key-out, нарізка, дедуп, WebP

**Files:**
- Modify: `scripts/terrain/stampgen/slice.py`
- Create: `scripts/terrain/stampgen/test_slice.py` (pytest-free: `python3 -m unittest`)

**Interfaces:**
- Produces: `slice.py raw/<style>/<category>/*.png --out public/assets/terrain/stamps/<style>/<category>/` → `NN.webp`; правила: key-out пурпурового з м'яким краєм і despill (зменшення `r,b` на межі); компоненти зв'язності за альфою; відкинути компоненти, що торкаються краю аркуша, і з площею < 1.5% аркуша; обрізка до bbox + 4 px; довша сторона 256 px; dHash 64-bit, відкинути відстань < 6 до вже збережених; WebP `quality 85`, `alpha_quality 90`.

- [ ] **Step 1: Тести** на синтетичних аркушах (Pillow малює кола на `#FF00FF`): 3 кола → 3 файли; коло, що торкається краю → відкинуто; два однакові кола → 1 файл; **ореол: частка пурпурових пікселів з альфою < 0.1%**; результат ≤ 60 КБ.
- [ ] **Step 2:** `python3 -m unittest scripts/terrain/stampgen/test_slice.py` → FAIL → реалізація → PASS.
- [ ] **Step 3:** `git commit -m "feat(terrain): stamp slicing with key-out, dedupe and WebP"`

### Task 3: Маніфест → TS-каталог

**Files:**
- Create: `scripts/terrain/build-stamp-catalog.ts`, `public/assets/terrain/stamps/meta.json` (ручний: `baseScale`, `footprint` на категорію), `lib/constants/terrain/__tests__/stamp-assets.test.ts`
- Modify: `lib/constants/terrain/stamps-data.ts` (генерується), `package.json` (`"terrain:stamps": "tsx scripts/terrain/build-stamp-catalog.ts"`)

**Interfaces:**
- Consumes: схема маніфесту з `lib/constants/terrain/stamps.ts` (частина 1, Task 2).
- Produces: `pnpm terrain:stamps` сканує `public/assets/terrain/stamps/<style>/<category>/*.webp`, зливає з `meta.json`, пише `public/assets/terrain/stamps/manifest.json` і `stamps-data.ts`; падає з переліком категорій, яким бракує стилю або < 6 варіантів.

- [ ] **Step 1: Тести** — кожен шлях у `stamps-data.ts` існує; кожна категорія має `color` і `ink` з ≥ 6 варіантами; розмір кожного файлу ≤ 60 КБ, сума на стиль ≤ 6 МБ; `footprint`: `mountain` > `hill` > `tree`.
- [ ] **Step 2–4:** FAIL → скрипт → PASS на фікстурі `lib/constants/terrain/__tests__/fixtures/stamps/` (2 категорії × 2 стилі × 6 крихітних WebP; скрипт приймає `--root`). Тест на реальному наборі вмикається в Task 4 крок 5.
- [ ] **Step 5:** `git commit -m "feat(terrain): stamp manifest and catalog generator"`

### Task 4: Генерація повного набору (довгий фон)

> Стан 2026-12-17: окрема сесія `stamp-gen` уже генерує набір скриптом spike `run3.py` (color згенеровано й нарізано, ink у процесі). Спершу **перенести її готовий результат** (`stamps/<style>/<category>/`) у `public/assets/terrain/stamps/` через `slice.py` з Task 2 (повторна нарізка з despill/дедупом) і запускати `run.py` лише для категорій, яких бракує (нові з Task 1 і недобори < 6 варіантів).

- [ ] **Step 1:** Перевірити Draw Things на :7860 (`curl -s localhost:7860/sdapi/v1/options | head`); якщо недоступний — зупинитись і сказати власнику.
- [ ] **Step 2:** `nohup python3 scripts/terrain/stampgen/run.py --all --styles color,ink > scripts/terrain/stampgen/run.log 2>&1 &` (≈ 3–5 год); `raw/` у `.gitignore`.
- [ ] **Step 3:** По завершенні — `slice.py` по всіх категоріях, `contact.py` → контактні аркуші `docs/research/terrain-painter-spike/contact/<style>-<category>.webp` для рев'ю власника.
- [ ] **Step 4:** Власник переглядає контакт-аркуші; відбраковані — видалити, категорії з < 6 варіантами — догенерувати (`run.py --only <cat> --style <s>`).
- [ ] **Step 5:** `pnpm terrain:stamps`, тести Task 3 → PASS; `git commit -m "feat(terrain): generated stamp set (color + ink)"`

### Task 5: Текстури ґрунтів і дахів

**Files:**
- Create: `public/assets/terrain/textures/*.webp` (з `docs/research/terrain-painter-spike/tex/` + догенерація: `snow`, `swamp`, `jungle-floor`, `savanna`, `tundra`, `volcanic`, `sea-floor`, `parchment` для `ink`, дахи `roof-*`), `public/assets/terrain/LICENSES.md`
- Test: розширити `stamp-assets.test.ts`: кожна текстура ≤ 150 КБ, безшовна (різниця середнього кольору протилежних країв 8 px < 6/255).

- [ ] **Step 1:** Генерація текстур (`gen.py --texture <name>`, 1024² → тайлинг-перевірка → WebP 512²).
- [ ] **Step 2:** Тести → PASS.
- [ ] **Step 3:** `git commit -m "feat(terrain): ground and roof textures"`

### Task 6: Злиття

- [ ] `pnpm test:related lib/constants/terrain/stamps-data.ts`, `pnpm lint:dirs --changed feat/terrain-painter`.
- [ ] Злиття в `feat/terrain-painter` (після Task 2 частини 1 — контракт маніфесту вже там): `git -C ../dnd-tracker-terrain-assets rebase feat/terrain-painter`, потім `git merge --no-ff feat/terrain-assets` в основній папці; `git worktree remove ../dnd-tracker-terrain-assets`.
