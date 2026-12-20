# Terrain painter — плани по частинах

Spec: `docs/archive/superpowers/2026-12-17-terrain-painter-design.md` (нотатки — `…-design-notes.md`, прототипи — `docs/research/terrain-painter-spike/`).

| # | План | Гілка / worktree | Старт | Злиття |
|---|---|---|---|---|
| 1 | [part1-core](2026-12-17-terrain-painter-part1-core.md) | `feat/terrain-painter` (основна папка) | зараз | — |
| 5 | [part5-assets](2026-12-17-terrain-painter-part5-assets.md) | `feat/terrain-assets`, worktree `../dnd-tracker-terrain-assets` | паралельно з 1 (від `feat/terrain-painter@3e4aca5c5`) | у `feat/terrain-painter` після задачі 1.2 (контракт маніфесту) |
| 2 | [part2-world](2026-12-17-terrain-painter-part2-world.md) | `feat/terrain-world`, worktree `../dnd-tracker-terrain-world` | після злиття 1 | у `feat/terrain-painter` |
| 3 | [part3-battle](2026-12-17-terrain-painter-part3-battle.md) | `feat/terrain-battle`, worktree `../dnd-tracker-terrain-battle` | після злиття 1 | у `feat/terrain-painter` |
| 4 | [part4-location](2026-12-17-terrain-painter-part4-location.md) | `feat/terrain-location`, worktree `../dnd-tracker-terrain-location` | після злиття 1 (лінії доріг — з 2, якщо вже злита; інакше задача 4.1 бере їх з ядра) | у `feat/terrain-painter` |

```
1 core ───────────────┬─▶ 2 world ─────┐
5 assets (паралельно) ─┤─▶ 3 battle ────┼─▶ feat/terrain-painter ─▶ local main (push лише на «так»)
                       └─▶ 4 location ──┘
```

## Правила для всіх частин

- Worktree: `git worktree add ../dnd-tracker-terrain-<x> -b feat/terrain-<x> feat/terrain-painter`; після злиття — `git worktree remove` (пам'ять: single checkout).
- Нічого не пушити. Злиття в `main` — лише локально, push — на явне «так».
- Межі файлів, щоб паралельні частини не конфліктували: набір матеріалів — свій файл (`lib/constants/terrain/materials/{world,location,battle}.ts`), генератор — своя папка `lib/utils/terrain/generate/<mode>/`, UI — `components/terrain/<mode>/`, i18n — свій підрозділ `terrain.<mode>.*` у `messages/*/terrain.json` (конфлікти лише в одному JSON — вирішуються механічно).
- Спільні файли ядра (`types/terrain.ts`, `lib/utils/terrain/{scene,mask,mechanics}`, рендерер) частини 2–4 **не змінюють**; потрібна зміна ядра → окремий коміт `core:` у `feat/terrain-painter`, потім rebase/merge у worktree.
- Тести під час роботи — `pnpm test:related` / `pnpm test:changed`; повний `pnpm test:run` — раз у кінці частини, ніколи паралельно з іншою частиною (перевір `ps`).
- Лінт — `pnpm exec eslint --fix <files>` або `pnpm lint:dirs --changed`.
- Моделі: виконавці й live-прогони — Sonnet; фінальний рев'ю кожної частини — Opus.
- Кінець частини: `/simplify` (1–2 агенти), оновити `docs/architecture/terrain.md` + `docs/STATUS.md`; live-перевірка на preview — лише після «так» власника на preview-push; без неї частина вважається «злита, не перевірена наживо».
