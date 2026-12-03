Виконай хвилю Q8 «якість + reuse до 8» за §5 звіту docs/superpowers/research/2026-12-03-mini-reaudit.md
(деталі по зрізах — research/2026-12-03-reaudit-slices/*.md). Розмова українською; сесія оркеструє (Sonnet).
Live-run у браузері НЕ проводити — лише гейти й тести.

## Крок 0 (перша сесія хвилі)
- Якщо звіт, зрізи й рядок «Міні-аудит 2026-12-03» у docs/STATUS.md ще не закомічені в main — закомітити їх одним docs-комітом.
- Створити трекер docs/superpowers/plans/2026-12-03-q8-quality-reuse.md: пункти L1/L2/L3 нижче з `[ ]`, файлами, критерієм
  приймання й актуальними числами (перевір grep-ом Haiku-субагентом на main: касти, `eslint-disable`, файли >500, хуки >300,
  `setPointerCapture`, prisma у `page.tsx`, pan/zoom-стеки). Показати трекер і оцінку вартості, далі — L1.

## Смуги (непересічні файли; одна смуга = одна свіжа сесія; можна паралельно в різних сесіях)
- **L1 — ratchet-и якості (S).** Shrink-only ratchet `{file: count}` на `as never` / `as unknown as` / `eslint-disable`
  (у `RATCHET_TESTS`, з `--write`/`--allow-growth` і перевіркою `ratchets:vs-main`, як у наявних ratchet-ів);
  `file-size-exempt` (файли >500 у lib/components/app/systems без тестів); `page-no-prisma` для `app/(app)/**/page.tsx`
  (baseline 18 — перенести, що просто, у `lib/server/*` loader-и, решту в baseline). Чистка: `as never` ≤45, `eslint-disable` ≤20
  (17 `react-hooks/exhaustive-deps` — виправити залежності або стабілізувати колбеки, не міняючи поведінки).
- **L2 — вершини декомпозиції (M).** Розбити `lib/utils/battle/spell/cast/outcome.ts` (`resolveSpellAttack` 296) і `cast/effects.ts`
  на кроки (функція ≤120, оркестратор ≤80, файл ≤500); `useSpellBook`, `useAttackActions` (з клоном `useAttackWizard`),
  `useBattleMapEditor` — <300 рядків. Поведінка не змінюється; правила battle з CLAUDE.md (removeEffects, applyDamageConsequences,
  advanceTurn, snapshotHash) не порушувати.
- **L3 — reuse (M, 1–2 сесії).** `usePointerDrag` у `lib/hooks/common` → ≥8 з 11 файлів із ручним `setPointerCapture`;
  pan/zoom-стеки 5 → ≤3 навколо одного примітива камери (`viewport-math` vs `battle/camera/camera.ts`, wheel-лістенери);
  спільний шар Create/Edit-форм (Feat/Race, Unit Create/Edit) і `WindowDialog` для Counter/ReactionWindowDialog;
  хелпер «зняти N HP» у wfrp (канон `rules/combat/direct-damage.ts`, 3 місця: `grapple-mutation.ts`, `steps/fumble.ts`, `miscast.ts`);
  `RestBadges` d20 ↔ wfrp → компонент core-kit. Перед новим — пошук у `lib/hooks/common`, `components/common|ui|hud`.

Свідомо поза хвилею: межа понад 8.0 (`CONTENT_KINDS`, morale в ядрі, імпорти поза kit), функції >120 у лінійних формах, `api-errors.ts`, wfrp-аддони.

## Правила виконання кожної смуги
- Worktree `../dnd-tracker-q8-l<N>` від main, гілка `refactor/q8-l<N>-<slug>`; перед стартом перевір, що main у основній теці не перемкнено іншою сесією.
- SDD Sonnet-виконавцями: 2–3 суміжні пункти на відправлення; тести пишуть/переносять, але не запускають.
- Одне фінальне Opus-ревʼю по `git diff main...HEAD` (дифф файлом) → одна хвиля виправлень → scoped re-review Sonnet.
- /simplify одним агентом (пропустити для малого диффу).
- Гейти смуги: tsc (`NODE_OPTIONS=--max-old-space-size=8192`), `pnpm cycles`, `pnpm lint:dirs --changed main`, `pnpm test:changed main`, `pnpm test:ratchets`.
  Повний `pnpm test:run` — ОДИН раз на хвилю, після злиття всіх смуг (або на інтеграційній гілці), не в кожній смузі.
- Live-run/браузер — не проводити.
- Пункт трекера → `[x]` з хешем у тому ж коміті; оновити docs/STATUS.md і торкнуті docs/architecture/*.md.
- Мердж у main — за моїм «так»; перед мерджем злити main у гілку й повторити tsc. Після мерджу видалити worktree і гілку.
- Контекст >150k — зупинись, онови трекер і дай промпт продовження.

## Критерій закриття хвилі
Ratchet-и в `RATCHET_TESTS`; `as never` ≤45; `eslint-disable` ≤20; 0 хуків >300; файлів >500 ≤25; pan/zoom ≤3; ручний pointer-drag ≤3;
повний test:run зелений. Потім — коротке Opus-перерахування оцінок якості й reuse по цих метриках (без нового повного аудиту) у §6 звіту.
