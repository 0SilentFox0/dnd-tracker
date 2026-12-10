# P12 — спільні правила виконавця

Спека: `docs/superpowers/specs/2026-12-10-ability-coverage-p12-cheap-wins.md` (рішення 1–23 — затверджені власником, обов'язкові). План: `docs/superpowers/plans/2026-12-10-ability-coverage-p12-cheap-wins.md` — виконуй лише свій диспетч (D1…D8). Деталі рядків, file:line і форми типів: `docs/superpowers/research/2026-12-10-p12-recount/{monsters,srd-spells-homm,grim-spells}.md` — прочитай розділи своїх рядків першими. Канон SRD — `data/templates/srd-5.2/*.json`; Grim — `~/Work/wfrp-extract/out/wfrp5/`.

## Де працювати
- Лише worktree `/Users/silentfox/Work/dnd-tracker-p12`, гілка `feat/ability-coverage-p12` (перевір `git branch --show-current`; інша — BLOCKED). Основну теку `/Users/silentfox/Work/dnd-tracker` не чіпай.
- Тека SDD: `/Users/silentfox/Work/dnd-tracker-p12/.superpowers/sdd/2026-12-10-ability-coverage-p12/`. Перед стартом прочитай `progress.md` і `git log --oneline -5`.

## Тести
- Тести ПИШЕШ (TDD-форма: схема, читач/рушій, дані), але НЕ ЗАПУСКАЄШ: жодних vitest/test:run/test:related/tsc/lint:dirs/pnpm lint. Контролер проганяє все один раз наприкінці.
- Дозволено: `pnpm exec eslint --fix <touched files>`, `pnpm cycles`, `pnpm content:coverage --template <key>` (для звірки вердикту).

## Git
- Заборонено: stash, reset, checkout, clean, push, rebase, amend. `git add <paths>` лише своїх файлів.
- Один коміт на задачу (T-номер у повідомленні, напр. `feat(p12): T4 regurgitate primitive`). Email — з `git config user.email` (має бути viksam8000@gmail.com, інакше BLOCKED). Останній рядок: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`

## Код
- Правила шарів — CLAUDE.md репо: ядро не називає систем, d20-речі в `systems/d20/rules`, WFRP-речі в `systems/wfrp*`, `@/` імпорти, i18n-ключі в обох локалях (`messages/uk`, `messages/en`), коментарі англійською, мінімальні.
- Нове поле ефекту = Zod-схема + рядок реєстру (fields/describe) + i18n обох локалей + тест схеми + тест рушія. Усі нові поля опційні (зворотна сумісність збережених даних).
- Запис `battle_participants.snapshot` → завжди і `snapshotHash`.
- Дані SRD — лише `scripts/srd/overrides/*.ts` (+ тести); після змін override прожени `pnpm srd:build` і закоміть згенеровані `data/templates/srd-5.2/*.json`. HOMM/Grim — їхні джерела шаблонів (див. research).
- Вердикти: онови `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json` для своїх рядків (FULL/PARTIAL + ключ/причина), звір через `pnpm content:coverage --template <key>`.

## Ратчети й бюджети
- Ліміт 500 рядків і `ratchets/*.json` не ростуть — логіку виносити в нові файли (`wc -l`).
- Жоден бюджет (OpenAPI, toolResultChars, scope-size, i18n route budgets, file-size) НЕ піднімай і не запускай `--write`/`--allow-growth`. Запиши у звіт «budget request: <що>, було N → треба M, чому».

## Звіт
Повний звіт — у `task-<D>-report.md` у теці SDD. Останнє повідомлення коротке:
```
STATUS: DONE | DONE_WITH_CONCERNS | BLOCKED
Tasks: <T-номери>  Commits: <sha — msg>
Rows: <slug → verdict after>
Concerns / budget requests: <…>
```
Допиши в `progress.md` рядок: `| <T> | <status> | <sha> | <concerns коротко> |`.
Ніяких субагентів не запускай.
