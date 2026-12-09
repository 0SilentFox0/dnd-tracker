# 11d — спільні правила виконавця

Спека: `docs/superpowers/specs/2026-12-09-ability-coverage-p11d-srd-spells-design.md`. План: `docs/superpowers/plans/2026-12-09-ability-coverage-p11d-srd-spells.md` (спершу прочитай «Global Constraints» і «Review Focus»). Виконуй лише свої задачі з плану. Канон рядка — `docs/superpowers/research/2026-12-09-p11d-srd-spells-recount/group-*.md` і `description` у `data/templates/srd-5.2/spells.json`.

## Де працювати

- Лише у worktree `/Users/silentfox/Work/dnd-tracker-p11d`. Основну теку `/Users/silentfox/Work/dnd-tracker` не чіпай (там інша сесія), крім цієї теки SDD.
- Гілка `feat/ability-coverage-p11d`. На початку: `git -C /Users/silentfox/Work/dnd-tracker-p11d branch --show-current`; інша — BLOCKED.
- Тека SDD: `/Users/silentfox/Work/dnd-tracker/.superpowers/sdd/2026-12-09-ability-coverage-p11d-srd-spells/`. Перед стартом прочитай `progress.md`: що вже зроблено й які concerns лишили попередні задачі.

## Тести й перевірки

- Тести лише в передньому плані (Bash з `timeout: 600000`, без `run_in_background` і Monitor), точкові: `pnpm test:run <конкретні файли>` (`-t "name"`), `pnpm test:related <touched files>` лише для вузьких файлів.
- **Заборонено:** повний `pnpm test:run`, `tsc` (будь-який — tsc запускає власник), `pnpm lint`, `pnpm lint:dirs` без шляхів, важкі задачі паралельно.
- Лінт: `pnpm exec eslint --fix <touched files>`.
- Тест, що висить понад ~5 хв, — убий і запусти вужче.

## Git

- **Заборонено:** `git stash`, `git reset`, `git checkout` (файлів і гілок), `git clean`, `git push`, rebase, amend. Єдиний дозволений `git restore` — описаний у плані для T15/T23.
- Коміт — один наприкінці кожної задачі (пара = 2 коміти), повідомлення з плану. Email автора — з `git -C /Users/silentfox/Work/dnd-tracker-p11d config user.email`; порожній — BLOCKED.
- Останній рядок повідомлення коміту: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`
- `git add <paths>` лише файлів своєї задачі, не `-A`.

## Код

- Шари й правила — `CLAUDE.md` репо: ядро не називає систем (жодних назв систем/`kind ===` у `lib`/`components`/`app`), d20-речі в `systems/d20/rules`, `@/` імпорти, хуки замість `fetch`, i18n-ключі замість тексту.
- Коментарі англійською й мінімальні: лише неочевидне «чому», один рядок.
- i18n — завжди в обох локалях (`messages/uk/*.json` і `messages/en/*.json`).
- Нове поле ефекту = Zod-схема + рядок реєстру (`fields`, `describe`) + i18n обох локалей + тест схеми + тест читача.
- Дані — лише `scripts/srd/overrides/*.ts` + їхні тести; `pnpm srd:build`, `data/templates/srd-5.2/*.json`, вердикти й метрика — лише контролер (T15/T23).

## Ратчети й бюджети

- Ліміт 500 рядків (`lib`, `components`, `app`, `systems`) і `ratchets/*.json` (file-size, cyrillic-comments, i18n, system-imports, system-literals, ui-scale) **не ростуть**. Файли на бюджеті перелічені в спеці §4 — логіку виносити в нові файли.
- OpenAPI-стелю (`lib/server/content/__tests__/openapi.test.ts`) можна підняти до виміряного значення з коментарем `11d <id> ~N KB, measured X KB` і числами у звіті.
- Будь-який інший бюджет (scope-size, i18n route budgets, pack budgets, file-size) **не піднімай** і не запускай `--write`/`--allow-growth`. Запиши у звіт «budget request: <ратчет>, <файл>, було N → треба M, чому».
- Розмір торкнутих файлів: `wc -l <files>`.

## Звіт (останнє повідомлення, по кожній задачі пари)

```
STATUS: DONE | DONE_WITH_CONCERNS | BLOCKED
Task: <номер і назва>
Commit: <sha> (<повідомлення>)
Changed files: <список>
Tests: <команди> → <результат, кількість>
Data rows: <slug → що змінено>
Concerns: <розбіжності зі спекою, пропущені тест-кейси, budget request>
```

Після звіту допиши в `progress.md` рядок на кожну задачу: `| <task> | <status> | <sha> | <коротко concerns> |`. Детальний звіт пари — у файл `task-<a>-<b>-report.md` у цій теці.

## Додатково (після T8)

- Якщо створюєш новий файл, що містить i18n-ключі-літерали (напр. `spellEditor.validation.*`), або переносиш такі літерали — прожени `pnpm exec vitest run --project ratchets lib/i18n/__tests__/route-scopes.test.ts`. Файли схем, що лише повертають ключі валідації, додаються в `lib/i18n/test/route-scope-allow.ts` (зразок — `schema-grants.ts`).
- OpenAPI-стеля дубльована в `openapi.test.ts`, `openapi-4f2.test.ts`, `openapi-4f4.test.ts` — піднімай усі три разом.

## Додатково (11d-2)

- Пари: (16,17), (18,19), (20,21), 22 — один виконавець на пару; звіт пари — `task-<a>-<b>-report.md` (для T22 — `task-22-report.md`).
- Затверджені власником бюджети 11d-1: OpenAPI 234_800, `AI_LIMITS.toolResultChars` 30_500, uk scope-size spells/[spellId] 73.9, units/[unitId]/edit 89.1, units/new 88.4. OpenAPI піднімай (усі 3 тести) до виміряного з числами у звіті; `toolResultChars`, scope-size та решту **не піднімай** — «budget request» у звіт. Якщо тест бюджету через це червоний — назви його у звіті й `progress.md` як KNOWN RED, не обходь.
- Перед стартом пари: `git -C /Users/silentfox/Work/dnd-tracker-p11d log --oneline -3` і рядки 11d-2 у `progress.md` — що лишили попередні пари.
