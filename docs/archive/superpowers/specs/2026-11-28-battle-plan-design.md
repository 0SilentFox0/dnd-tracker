# План бою (тригери ДМ) — дизайн

Дата: 2026-11-28. Гілка: `feat/battle-plan` (worktree `../dnd-tracker-plan`).

## Мета

ДМ заздалегідь задає для бою тригери «коли X → зробити Y», щоб не виконувати заплановані зміни вручну під час активного бою. Приклади: на початку 3-го раунду з резерву виходять істоти; у 6-му раунді змінюється фон, вимикається «Рух», клітинки стають небезпечними; у 5-му починається дощ; коли бос < 50% HP — підкріплення.

## Рішення власника

- Кожен тригер має режим `auto` (сервер застосовує сам) або `ask` (ДМ підтверджує картою); за замовчуванням `ask`.
- Тригер спрацьовує один раз; опція `repeat`.
- Тригери v1: раунд (початок/кінець), початок ходу учасника, HP нижче порогу, вибуття/смерть, «залишилось ≤ N живих» на стороні, плюс умови через «І». Позиційні тригери (зони на карті) — поза v1.
- Нові істоти з'являються **лише з резерву бою**; редактор плану має кнопку «додати в резерв».
- План живе лише в конкретному бою (без шаблонів і без прив'язки до сценарію у v1).
- Тригери перевіряються на сервері в пайплайні мутацій (одна мутація — одна версія, одна дельта).

## Що перевикористовується

| Що | Звідки | Навіщо |
|---|---|---|
| Резерв і виведення | `lib/server/battles/mutations/reveal-participant/`, `lib/utils/battle/participant/reserve.ts` | дія `revealReserve` |
| Погода, рух, фон | `mutations/map-weather`, `map-motion`, `map-background` | однойменні дії |
| Клітинки | `mutations/map-terrain` (`applyTerrain`, `mapTerrainSchema`) | дія `terrain` |
| Музика | `mutations/audio/audio-handler.ts` | дія `audio` (побічний ефект) |
| HP і стан | `hpPercent` (abilities conditions), `isUp`/`isDown` (`lib/utils/battle/participant/state.ts`) | події й умови |
| Сторона | `originalSide` (`lib/utils/battle/turn/original-side.ts`) | `who: {side}` не змінюється від зачарування |
| Очікування ДМ при перемозі | `awaiting_dm` (резерв) | `ask` + перемога |
| Пензель клітинок | `components/battle/map/panels/MapTerrainToolbar.tsx`, `components/battle/setup/map/shared/MapCellToolsSection.tsx` | вибір клітинок у редакторі |
| DM-подія в лозі | `dmEvent` (`lib/utils/battle/store`) | «План: …» |
| Приватність для гравців | шаблон `publicPending` / DM-канал Pusher | `plan` не йде гравцям |

Нове: модель плану, рушій `lib/utils/battle/plan/`, мутації `plan-update` і `plan-resolve`, UI редактора й картки «Очікує».

## Модель даних

Колонка `battle_scenes.plan Json?` (міграція expand-only, нових таблиць немає). Типи — `types/battle-plan.ts`, Zod — `lib/schemas/battle-plan.ts`.

```ts
BattlePlan = {
  triggers: PlanTrigger[];               // ≤ 30
  state: { fired: Record<string, number>; pending: PendingPlanItem[] };
}

PlanTrigger = {
  id: string; label: string;             // label ≤ 80
  mode: 'auto' | 'ask';                  // default 'ask'
  repeat: boolean;                       // default false
  enabled: boolean;
  when: PlanEvent;
  conditions: PlanCondition[];           // AND, може бути порожнім
  actions: PlanAction[];                 // 1..10
}

Who = { side: 'ally' | 'enemy' } | { participantId: string } | 'any';

PlanEvent =
  | { type: 'roundStart'; round: number }
  | { type: 'roundEnd'; round: number }
  | { type: 'turnStart'; participantId: string }
  | { type: 'hpCrossBelow'; who: Who; percent: number }   // 1..99
  | { type: 'down'; who: Who }
  | { type: 'dead'; who: Who }
  | { type: 'aliveAtMost'; side: 'ally' | 'enemy'; count: number };

PlanCondition =
  | { type: 'roundAtLeast'; n: number }
  | { type: 'hpBelow' | 'hpAbove'; who: Who; all?: true; percent: number }
  | { type: 'alive'; participantId: string };

PlanAction =
  | { type: 'revealReserve'; participantIds: string[]; cells?: string[] }
  | { type: 'background'; url: string }                   // https:// або /battle-maps/…, не data:
  | { type: 'motion'; motion: MotionConfig | null }
  | { type: 'weather'; weather: WeatherKind | null }
  | { type: 'terrain'; cells: string[]; kind: 'wall'|'barrier'|'hazard'|'difficult';
      label?: string; rounds?: number; damage?: TerrainDamage }   // = тіло map-terrain
  | { type: 'audio'; trackId: string | null }              // null = стоп
  | { type: 'message'; text: string; audience: 'dm' | 'players' | 'all' };  // text ≤ 500

PendingPlanItem = { id: string; triggerId: string; firedAt: { round: number; seq: number } };
```

Семантика:

- **Сторона** — через `originalSide`; об'єкти й учасники в резерві не рахуються, приклики рахуються.
- **`hpCrossBelow`** — перехід: до мутації > X %, після ≤ X %. Умови `hpBelow`/`hpAbove` — перевірка стану після мутації; `who: {side}` без `all` — «хоч один», з `all` — «усі».
- **`down`** — `isUp → isDown` (спільне для систем); **`dead`** — перехід у статус «мертвий» (5e: не 0 HP, а смерть).
- **`aliveAtMost`** — перехід кількості живих на стороні через поріг.
- **`turnStart`** — лише фінальний поточний учасник після мутації; ходи, пропущені всередині `advanceTurn`, не рахуються.
- **Фон** зберігається лише посиланням: `plan` вантажиться з кожною мутацією, base64 тут б'є по egress. Файл з диска редактор спершу вантажить у сховище.
- **Клітинки появи** (`revealReserve.cells`) — нова логіка: зайнята клітинка → найближча вільна; без `cells` — наявна авторозстановка `withPlacement`.

## Рушій

Чиста функція в `lib/utils/battle/plan/`:

```ts
evaluatePlan(before: { scene; participants }, after: MutationResult, plan: BattlePlan, ctx)
  → { result: MutationResult; plan: BattlePlan; sideEffects: { audio?: … } }
```

1. `detectEvents(before, after)` — події з розділу вище.
2. Відбір: `enabled`, (`fired[id]` = 0 або `repeat`), подія збігається, усі `conditions` істинні на стані «після».
3. `auto`: дії по черзі через `applyPlanAction(result, action, ctx)` поверх результату мутації (той самий `scene.map`, ті самі учасники); `fired++`; DM-подія `battleLog.dm.planFired` з `label`.
4. `ask`: додається `PendingPlanItem`, `fired++`, DM-подія `battleLog.dm.planPending`.
5. Без ланцюжків: дії плану не запускають тригери в тій самій мутації.

`applyPlanAction` викликає ядра, винесені з наявних мутацій як чисті функції «сцена → сцена»: `revealReserveCore` (з `reveal-participant`), `applyWeather`, `applyMotion`, `applyBackground`, `applyTerrainCells` (з `map-terrain`), `message` (подія з аудиторією). `audio` повертається в `sideEffects` і пишеться після збереження тим самим шляхом, що `audio-handler` (у тому ж запиті; атомарність не потрібна — відкат музику й зараз не відновлює).

### Місце в пайплайні

`runGuardedBattleOperationCore` (`lib/utils/battle/pipeline/run-battle-mutation.ts`):

```
mutate → guardTurnOrder → ★ evaluatePlan → withPlacement → sweepDeadZones
       → withVictory → timedTerrain → mode settle → save
```

- До `withPlacement` — щоб виведені з резерву учасники розставлялися наявним кроком.
- До `withVictory` — авто-підкріплення на смерть останнього ворога продовжує бій.
- Не працює в `dryRun`.
- Якщо після мутації є невирішені `pending` і бій мав би завершитися перемогою — бій переходить у `awaiting_dm` (як із непорожнім резервом).
- Після завершення бою `pending` очищається.

### Мутації

- **`plan-update`** (ДМ, будь-який статус крім `completed`): `PUT /api/campaigns/[id]/battles/[battleId]/plan` з `{ triggers }`. Через пайплайн із версією, без події в лозі; `state` зберігається, `fired`/`pending` для видалених тригерів прибираються. Валідація: учасник у `revealReserve` існує і в резерві; `participantId` у подіях/умовах існує; фон не `data:`; ліміти 30 тригерів / 10 дій.
- **`plan-resolve`** (ДМ, активний бій або `awaiting_dm`): `{ itemId, apply: 'all' | 'none' | number[] }`. Кожна дія перед застосуванням перевіряється знову (учасник уже виведений, клітинка — стіна, ціль мертва → дія пропускається з DM-рядком у лозі, без помилки). Після рішення в `awaiting_dm` — звичайна перевірка перемоги.

### Збереження, відкат, дельта

- `saveBattle` пише `plan` лише коли змінився (порівняння за посиланням).
- `battle_snapshots` тримає `plan.state` → відкат відновлює `fired`/`pending`; самі тригери (правки ДМ) не відкочуються.
- `ClientBattleDelta.plan` (повний `plan`, він малий) — **лише** в DM-каналі `private-battle-dm-<id>` і у відповіді ДМ; публічна сцена й дельта поле не містять (як `publicPending`). Лог «План: …» — DM-подія навіть коли тригер спрацював у мутації гравця.

## UI

`components/battle/plan/`:

- **`BattlePlanEditor`** — на сторінці налаштування бою (секція «План бою» поруч з резервом) і у вкладці «План» `DmPanel`. Список карток-тригерів (згорнута — резюме «Раунд 3, початок → з резерву: 2 гобліни; дощ · спитати», перемикачі «увімк.» і «авто/спитати», «спрацював ×N»).
- **Редагування тригера**: «Коли» (`SelectField` з групами Раунд / Хід / Здоров'я / Вибуття; «хто» — будь-хто з героїв / ворогів / конкретний учасник), «Якщо» (умови через «І»), «Що робити» (список дій з власними формами: вибір учасників резерву + «додати в резерв»; фон з бібліотеки; контроли руху й погоди з панелей карти; клітинки — «Вибрати на карті» тим самим пензлем, вибране підсвічується пунктиром; трек з бібліотеки; текст + аудиторія).
- **`PlanPendingCard`** у `overlays` (як `DmRevivePrompt`): назва й причина, дії з галочками, «Застосувати» / «Пропустити» / «Пізніше» (згорнути в значок у `DmPanel`); кілька — чергою.
- Гравці: лише наслідки й повідомлення (лог + тост для `players`/`all`).

Шари: `lib/api/battles.ts` (`updateBattlePlan`, `resolvePlanItem`), хуки `lib/hooks/battles/` (`useBattlePlan`, `usePlanResolve`), ключі з `keys.ts`, типи `types/battle-plan.ts`, тексти `messages/{uk,en}/battlePlan.json` + рядки лога в `battleLog`. Запис у `lib/onboarding/whats-new.ts` (`whatsNew.battlePlan`) і коротка довідкова стаття.

Ядро не називає систем: HP і вибуття — через спільні `hpPercent`/`isDown`/статус, без `kind`-перевірок.

## Тести

- `lib/utils/battle/plan/__tests__`: `detectEvents` для кожної події на переходах, зачарування (`originalSide`), виключення об'єктів і резерву; відбір (один раз / `repeat`, умови «І», `enabled`); кожна `applyPlanAction`; повторна перевірка в `plan-resolve`.
- Пайплайн: останній ворог помер + авто-підкріплення → бій триває, нові учасники розставлені; `ask` + перемога → `awaiting_dm`; без ланцюжків; відкат відновлює `state`; публічна дельта без `plan`; `dryRun` не спрацьовує.
- `lib/__tests__/d6pool-battle.test.ts`: HP-тригер і вибуття без 5e-специфіки.
- Наявні тести `reveal-participant`, `map-terrain`, `map-weather`, `map-motion`, `map-background` зелені без змін після винесення ядер.
- Live на стейджі: три тригери (раунд 3 — підкріплення авто; бос < 50 % — дощ + небезпечні клітинки, `ask`; усі вороги вибули — повідомлення), бій до кінця, вигляд гравця в другому акаунті.

## Порядок реалізації

1. Винесення ядер мутацій (`reveal`, `terrain`, `weather`, `motion`, `background`) у чисті функції; міграція `plan`; типи й схеми.
2. Рушій `lib/utils/battle/plan/` + крок у пайплайні + `awaiting_dm` + знімки + дельта для ДМ.
3. Мутації `plan-update`/`plan-resolve`, API-обгортки, хуки.
4. UI: редактор (налаштування + `DmPanel`), вибір клітинок, картка «Очікує», i18n, whats-new, довідка; docs (`battle.md`, `STATUS.md`).

## Поза v1

Позиційні тригери (зони на карті); шаблони планів; план у рядку сценарію; додавання нових істот з бібліотеки без резерву; ланцюжки тригерів.
