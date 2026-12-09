# 11c — спільні правила виконавця

Спека: `docs/superpowers/specs/2026-12-08-ability-coverage-p11c-grim-talents-design.md`. План: `docs/superpowers/plans/2026-12-08-ability-coverage-p11c-grim-talents.md`. Виконуй лише свою задачу з плану. Канон рядка — у `docs/superpowers/research/2026-12-06-p11c-grim-talents-recount/group-*.md`.

## Де працювати

- Лише у worktree `../dnd-tracker-p11c2` (абсолютний шлях `/Users/silentfox/Work/dnd-tracker-p11c2`). Основну теку `/Users/silentfox/Work/dnd-tracker` не чіпай: там може працювати інша сесія.
- Гілка з плану: 11c-1 (задачі 1–9) — `feat/ability-coverage-p11c`; 11c-2 (задачі 10–18) — `feat/ability-coverage-p11c2`. На початку перевір `git -C ../dnd-tracker-p11c2 branch --show-current`. Якщо гілка інша — BLOCKED.
- Ця тека SDD: `/Users/silentfox/Work/dnd-tracker/.superpowers/sdd/2026-12-08-ability-coverage-p11c-grim-talents/`. Перед стартом прочитай `progress.md` у цій теці: що вже зроблено й які concerns лишили попередні задачі.

## Тести й перевірки

- Тести лише в передньому плані (Bash з `timeout: 600000`, без `run_in_background` і Monitor) й точкові. `test:related` на широкі файли може бути довгим — краще `pnpm test:run <конкретні файли>`: `pnpm test:related <touched files>` або `pnpm test:run <file>` (`-t "name"` для фільтра).
- **Заборонено:** повний `pnpm test:run`, repo-wide `tsc`, `pnpm lint`, `pnpm lint:dirs` без шляхів, запуск важких задач паралельно.
- Лінт: `pnpm exec eslint --fix <touched files>`.
- Тест, що висить понад ~5 хв, — убий і запусти вужче.

## Git

- **Заборонено:** `git stash`, `git reset`, `git checkout` (файлів і гілок), `git clean`, `git push`, rebase, amend чужих комітів.
- Коміт — один наприкінці задачі, повідомлення з плану. Email автора — з `git -C ../dnd-tracker-p11c2 config user.email`; якщо порожній — BLOCKED, а не вигаданий email.
- Останній рядок повідомлення коміту:
  `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`
- До коміту додавай лише файли своєї задачі (`git add <paths>`, не `-A`).

## Код

- Шари й правила — `CLAUDE.md` репо: ядро не називає систем (жодних `'wfrp'`/`kind ===` у `lib`/`components`/`app`), `@/` імпорти, хуки замість `fetch` у компонентах, i18n-ключі замість тексту.
- Коментарі англійською й мінімальні: лише неочевидне «чому», один рядок.
- i18n — завжди в обох локалях (`messages/uk/*.json` і `messages/en/*.json`). Зміна `description`/`name` у `data/templates/grim-d100/feats.json` → той самий запис у `data/templates/grim-d100/i18n/uk.json` (`en` + український `text`).
- UI — DS-правила `.claude/rules/components.md` і спека §5.
- Новий вид ефекту: схема в `systems/wfrp/rules/ability-effects-talent.ts`, рядок у `ability-effect-rows-talent.ts`, запис у `scripts/templates/systems/wfrp/feat-effects.ts`, i18n `wfrpRegistry`.

## Ратчети й бюджети

- Ліміт 500 рядків (`lib`, `components`, `app`, `systems`), `ratchets/file-size-exempt.json`, `cyrillic-comments-exempt`, `i18n-exempt`, `system-imports-exempt`, `system-literals-exempt`, `ui-scale` **не ростуть**. Файли біля ліміту (`mitigate.ts` 469, `psychology.ts` 461, `melee.ts` 415, `ability-effect-rows.ts` 487, `effects.ts` 803/803) — логіку виносити в нові файли.
- Якщо задачу неможливо виконати без росту бюджету — **не піднімай його** і не запускай `--write`/`--allow-growth`. Запиши в звіт «budget request: <ратчет>, <файл>, було N → треба M, чому».
- Перевірка розміру торкнутих файлів: `wc -l <files>`.

## Звіт (останнє повідомлення)

```
STATUS: DONE | DONE_WITH_CONCERNS | BLOCKED
Task: <номер і назва>
Commit: <sha> (<повідомлення>)
Changed files: <список>
Tests: <команди> → <результат, кількість>
Data rows: <slug → що змінено>
Concerns: <розбіжності зі спекою, пропущені тест-кейси, budget request>
```

Після звіту допиши рядок у `progress.md`: `| <task> | <status> | <sha> | <коротко concerns> |`.
