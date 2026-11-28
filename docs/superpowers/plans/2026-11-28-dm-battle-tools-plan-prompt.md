# Промпт для нової сесії: інструменти ДМ у бою — план і виконання

Модель сесії: Opus (план), виконавці — Sonnet-субагенти (SDD), фінальне ревʼю — Opus. Розмова з власником українською.

Робоча тека: worktree `../dnd-tracker-dmtools`, гілка `feat/dm-battle-tools` (spec закомічено 86460ce6e). Головну теку не чіпати.

## Вхід
- Spec (погоджений): `docs/superpowers/specs/2026-11-28-dm-battle-tools-design.md`.
- Прототип (варіант C, погоджений): `docs/superpowers/specs/2026-11-28-dm-battle-tools-prototypes.html` — еталон компонування, анімацій і шейдера небезпек (GLSL у ньому можна брати за основу).
- Прочитай: `CLAUDE.md`, `.claude/rules/components.md`, `docs/architecture/{battle,ui-layers,map-modes,onboarding,i18n}.md`, `docs/STATUS.md`.

## Кроки
1. `superpowers:writing-plans` → план `docs/superpowers/plans/2026-11-28-dm-battle-tools.md` за трьома етапами spec: (1) компонування, (2) WebGL-текстури небезпек, (3) старт бою. План стислий: сигнатури, тест-кейси, рішення; повний код лише там, де неочевидно. Перед планом — перевір відкриті місця spec у коді: координати/камера `BattleMap` для canvas, `MapToolsSlotContext`/`BattleMapPanel` (`noHost/inRow`, `busy`), що з `DrawerRail`/`railKeys` і їх тестами, де зараз резерв для не-ДМ, тригер PREPARED→ACTIVE на клієнті.
2. Покажи план власнику, дочекайся «так».
3. Виконання — `superpowers:subagent-driven-development`, Sonnet-виконавці, 2–3 сусідні дрібні задачі в одному диспатчі; агенти пишуть тести, але не ганяють повний набір (лише `pnpm test:related`/`test:changed` + `eslint --fix` на зміненому). Етапи 2 і 3 незалежні від 1 — можна паралельно в окремих задачах.
4. Наприкінці: один повний `pnpm test:run`, `pnpm cycles`, `pnpm lint:dirs --changed main`, `/simplify` (1–2 агенти), фінальне Opus-ревʼю, оновити `docs/architecture/battle.md` (+ `ui-layers.md`), `docs/STATUS.md`, `whatsNew` (uk/en), демо-тури.
5. Живий прогін через Sonnet-субагента (`pnpm build:local` з `NODE_OPTIONS=--max-old-space-size=6144`, `next start` з `RATE_LIMIT_ALLOW_MEMORY=1`): ДМ десктоп+телефон, гравець у другому вікні, кожна стихія небезпеки, старт бою, вигляд гравця. Мердж у `main` — лише після «так» власника.
6. Контекст ~150k — зупинись, онови памʼять і дай промпт на продовження.
