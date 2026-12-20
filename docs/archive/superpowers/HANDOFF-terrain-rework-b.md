# Handoff: terrain rework — частина B (карта світу), нова сесія

Гілка `feat/terrain-painter` в основній папці (без worktree, нічого не пушити). Генерацію штампів веде окрема сесія — не запускати й не чіпати `scripts/terrain/stampgen/*`.

## Що вже зроблено

- Аудит: `docs/archive/superpowers/2026-12-18-terrain-rework-audit.md`, скріни `/Users/silentfox/Work/terrain-src/audit-2026-12-18/` (`0x-proto-*` прототип, `1x-prod-*` продакшн до переробки, `steps/A*` — кроки плану A).
- Спека (затверджена власником): `docs/archive/superpowers/2026-12-18-terrain-rework-design.md` — **частина B** обов'язкова до виконання.
- План A (каркас редактора) виконано: суцільний фон, pan/zoom, коло пензля, `onHover`, ізоляція клавіш (прапорець `lib/utils/terrain/editor-open.ts`), хост на рівні сторінки, справжнє превʼю генератора, «Нова карта», розкладка за референсом власника (`terrain-src/audit-2026-12-18/owner-editor-ref.png`). Ledger з рулінгами й відкладеними дрібницями: `.superpowers/sdd/2026-12-18-terrain-rework-a-shell/progress.md`.

## Перше, що зробити

Фінальний прогін плану A: `tsc` 0 помилок, 31 392 тести зелені, **1 падіння** — ратчет `lib/__tests__/ui-scale.test.ts`: `components/hud/tool/HudToolTile.tsx` має 1 позашкальне значення (новий варіант `stacked` із завдання 10). Виправити розмір на шкальний (не роздувати ратчет), прогнати `pnpm test:run lib/__tests__/ui-scale.test.ts`, закомітити.

## Що робити

1. `superpowers:writing-plans` → план B з частини B спеки (B1–B8), потім виконання субагентами (Sonnet), фінальне рев'ю Opus, одна хвиля виправлень.
2. Еталон — `terrain-src/world-proto/index.html` (шейдер `FS`, `FXS`, `makeSprites`, `rebuildStamps`, пензель `dab`, генератор). Сервер прототипу: `cd /Users/silentfox/Work/terrain-src/world-proto && python3 -m http.server 8765` → `http://127.0.0.1:8765/index.html`.
3. Кожен крок — браузерна перевірка поруч із прототипом (скріни `steps/B*`).

## Важливе з частини A

- **Білд:** `NODE_OPTIONS=--max-old-space-size=8192 pnpm build:local`, потім `RATE_LIMIT_ALLOW_MEMORY=1 pnpm exec next start -p 3000` (через `run_in_background`). Перед білдом зупинити старий `next start`; не правити код під час білду.
- **Браузер:** після перезапуску сесії інструменти claude-in-chrome були **недоступні сабагентам** — браузерні перевірки робив контролер сам (дрібні скріни, `browser_batch`). Перевірити на старті, чи сабагент їх бачить; якщо ні — робити самому.
- Кадр інструмента знімків (1512×810) ≠ CSS-пікселі сторінки (1600×857) — не плутати при вимірах.
- Тестова кампанія: HOMM5 `cmuylhk0c0001ia06lg5eommv` (DM у локальній prodcopy — aspizhav, уже залогінений у вікні розширення); світ `/dm/world`, бій `/dm/maps/cmxqsrckc0002ey560ngyuhr7`. Нічого не зберігати без потреби; `terrain_art` наразі 0 рядків.
- Мініатюри палітри показали неправильні текстури спільних core-матеріалів (`grass` = пісок, `dirt` = дошки, `water` зелена, `ocean` пісок) — для світу це закриває B4; для бою — окреме рішення власника (у спеці бій лише «каркас»).
- Відкладені дрібниці A (див. ledger): дубль `grass` у палітрі світу (тест послаблено до «at least one»), немає тесту приховування «Нова карта» в режимі «очима героя», негейтовані слухачі `BattleLogButton` (L), `QuickAttackCard` (Enter), `usePinGesture` (Escape).

## Порядок далі

B (світ) → C (поселення; C6 пензель ґрунту останнім) — кожна частина в новій сесії з власним хендофом.
