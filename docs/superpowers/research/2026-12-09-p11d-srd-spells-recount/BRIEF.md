# Бриф перерахунку 11d (для агентів групи A/B/C)

Робоча копія: `/Users/silentfox/Work/dnd-tracker-p11d` (гілка feat/ability-coverage-p11d = main 6bbfd94f0). Код НЕ змінювати, тести/lint/tsc НЕ запускати. Можна запускати лише read-only `pnpm -s content:coverage --template srd-5.2 [--json]` (з цієї теки).

## Мета частини
Епік «Покриття здібностей», частина 11d — SRD 5.2 spells + 3 NONE-риси. Метрика зараз: spells 340 = FULL 174 / PARTIAL 116 / NONE 38 / NARR 12. Ціль (власник): FULL ≥ 80 % і FULL+PARTIAL > 95 % від знаменника (NARRATIVE не в знаменнику) → при NARR 12 це FULL ≥ 263, NONE ≤ 16. Плюс 2 з 3 NONE-рис (feats: boon-of-dimensional-travel, boon-of-the-night-spirit, grappler).

## Джерела
- Канон: поле `description` (текст SRD 5.2) у `data/templates/srd-5.2/spells.json` / `feats.json` (слаг `srd-2024_<slug>`). Там же поточні дані рядка (targeting, resolution, spellEffects, executionMode...). Знайди, звідки ці дані збираються (`scripts/templates/srd-5.2/`, `scripts/srd/`), і вкажи файл-джерело для правок.
- Вердикти й gap-ключі: `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json` (ключ `srd-5.2`), класифікатор `scripts/content/lib/classify.ts` (mark+note-only = NONE автоматично; `executionMode: utility` + ручний FULL = FULL).
- Попередній аналіз: `docs/superpowers/research/2026-11-28-content-gaps/gap-srd-al.md`, `gap-srd-mz.md` (словник рушія), `docs/architecture/abilities.md`, `docs/architecture/battle.md`.
- Формат-зразок: `docs/superpowers/research/2026-12-06-p11c-grim-talents-recount/` (README + group-*.md) і `2026-12-05-p11b-grim-spells-recount/`.

## Політики (прецеденти)
- Utility-заклинання поза боєм — FULL за прецедентом SRD (`water-walk`, `locate-object`): подивись, як вони записані, і застосуй той самий стандарт чесно (рядок, у якого вся суть позабойова і бойового наслідку немає → utility FULL; якщо є бойовий наслідок, який рушій міг би грати — він має бути).
- Правило «†»: другорядні речення про підсистеми, яких у продукті немає (крафт, ціни, подорожі між планами, тривалий час), не блокують FULL, якщо бойове ядро зіграно.
- NARRATIVE — лише коли в заклинання взагалі немає механіки для трекера (чисто рольова комунікація тощо). Перевір чесність 12 наявних NARR і запропонуй зміни в обидва боки.
- Ілюзії: розглянь, чи вистачає наявного `phantom`/`obscured`/`blocksSight`/`flag`/`mark` + перевірки Investigation проти DC (Study action) для чесного FULL; або яка мінімальна спільна можливість потрібна.

## Що здати — файл `group-<X>.md` (українською, коротко, таблиці)
1. Таблиця рядків: slug | зараз (вердикт/ключі) | канон: бойово значущі речення | що рушій робить зараз (за даними) | чого бракує | пропозиція: D (лише дані/вердикт) / ID можливості | вердикт після | розмір S/M/L.
2. Можливості (спільні для кількох рядків): ID | розмір | що саме (сигнатура ефекту/поля, де в рушії — файли) | рядки. Спершу шукай перевикористання наявних ефектів/механізмів (`lib/utils/battle/`, `lib/utils/spells/`, `lib/utils/abilities/`), познач, що перевикористовується.
3. Баги даних і знахідки поза метрикою.
4. Підсумок групи: скільки рядків → FULL / PARTIAL / NONE / NARR при (а) лише D-правках, (б) + S-можливостях, (в) + усьому M/L.
5. Питання до власника з рекомендацією за замовчуванням.
