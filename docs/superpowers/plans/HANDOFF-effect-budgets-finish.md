# Handoff: close the effect-registry-budgets epic in one session

Копіюй у нову сесію (рекомендовано `/model sonnet`; Opus лише для фінального рев'ю як підагента). Пиши українською.

## Задача
Довести епік «бюджети реєстру ефектів» до кінця: Task 4 (живий прогін), Task 5 (фініш) із плану, потім merge у ЛОКАЛЬНИЙ main. **Дозволено: merge у локальний main. Заборонено: push (git push) будь-куди.** Підйом лімітів не авторизований (див. нижче).

## Стан (worktree /Users/silentfox/Work/dnd-tracker-effect-budgets, гілка feat/effect-registry-budgets, не запушена)
Основна папка /Users/silentfox/Work/dnd-tracker не чіпати; merge робити через тимчасовий worktree на main. Ledger: `.superpowers/sdd/2026-12-10-effect-registry-budgets-round2/progress.md` (звіти task-N-report.md там же; `git clean -fdx` їх знищить). Скіл: superpowers:subagent-driven-development, `scripts/sdd-workspace` за планом.
- Спека + додаток раунду 2: `docs/superpowers/specs/2026-12-10-effect-registry-budgets-design.md`; спайк + вимірювання раунду 2: `...-spike.md`; варіанти запасу й пробний merge p12: `...-headroom-options.md`.
- План: `docs/superpowers/plans/2026-12-10-effect-registry-budgets-round2.md` (+ перший план 2026-12-10-effect-registry-budgets.md, його Task 6–8 НЕ будуємо).
- Зроблено: Task 0 вимір (d43a9e6e4); Task 1 OpenAPI B.2 — немає виграшу, 233 142, коду нема; Task 2 (4bd593206); Task 3 звуження scope edit-маршрутів (fe46327cc: spells edit/new 82,7→68,0 KB uk, units 89,5→74,2); Task 3b flag-підмножини через `content_schema` (cf6e906b7, `schemaToolChars` 18_600→15_750, 3b-тести писались разом з імплементацією, tsc після 3b ще не бачений — запусти `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`).
- Per-task рев'ю Tasks 0–3b свідомо пропущені (правило власника: одне фінальне Opus-рев'ю).

## Що лишилося
1. **tsc** + `pnpm cycles` + `pnpm test:ratchets` на HEAD гілки.
2. **Task 4 — живий прогін** (окремий Sonnet-агент із браузером, `pnpm build && pnpm start`, не dev; тестові акаунти — memory `reference-test-accounts`; лист лише на player-адресу): edit/new спела і юніта в uk і en, спел із core-kinds та з рідкісним kind, меню додавання ефекту, сторінка спела view, battle і character sheet без регресій; нуль сирих ключів, нічого не зламано після зняття namespace (особливо `characterProfile`, `editors`, `choices`). Якщо stage/локальна БД недоступні — сказати прямо, не «done». Після звіту агента — TaskStop.
3. **Task 5:** один Opus-рев'ю diff `git merge-base main HEAD`..HEAD (дай йому ledger-рядки Ruling/minor); виправлення — ОДИН Sonnet-dispatch; `/simplify` з 1 агентом; доки `docs/architecture/{i18n,abilities,ai,content-api}.md` + `docs/STATUS.md` чесно (i18n досягнуто зміною scope −14,7 KB uk, а не kind-шардами; B.2 без виграшу; ціль ≈228K OpenAPI не досягнута, запас ≈558; list/view SPLIT-allowlist лишається окремою задачею); один повний `pnpm test:run` (відомо падають `components/choices/editor/__tests__/og.test.tsx` і `SkillsField.dialog.test.tsx` — це й на main).
4. **Merge:** `git mv` обох спек/планів/HANDOFF у `docs/archive/superpowers/` в merge-коміті; merge у локальний `main` через тимчасовий worktree (feedback-shared-checkout / update-ref-checked-out-main: після руху ref синхронізуй кожен worktree на main, зокрема /Users/silentfox/Work/dnd-tracker-epic-end); **без push**. Оновити memory `project-effect-registry-budgets.md` і MEMORY.md.

## Рішення власника, що вже є
- Підйом `OPENAPI_MAX_CHARS` дозволено ЛИШЕ для заходу p12 (feat/ability-coverage-p12, merged = 235 768 проти 233 700; ставити merged measured + ~500) — і застосовувати його в момент merge p12, не в цьому епіку. Цей епік p12 не мерджить; жоден інший ліміт не піднімати. Пробний merge p12 чистий текстуально; 18 tsc-помилок у p12 — його власні. Занотуй у STATUS.
- Публічний контракт OpenAPI без окремого «так» не змінювати.

## Правила процесу
Sonnet виконує, один dispatch на пов'язану групу, ніколи паралельно; підагентів зупиняй TaskStop одразу; на ~150k контексту — зупинись і віддай новий промпт; грубу оцінку вартості дай перед стартом (орієнтир: Task 4 ≈1 Sonnet, рев'ю 1 Opus, fix ≈1 Sonnet, simplify 1).
