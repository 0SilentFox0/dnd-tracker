# Покриття здібностей, Ч2 — нові події-тригери (spec)

Епік: `docs/superpowers/plans/2026-11-28-ability-coverage-epic.md` (розділ «Частина 2»). База — main з Ч1 (`grantAbility`, `effectExpired`).

## Мета

Додати події `miss`, `damageTaken`, `healed`, `saveResolved`, `moved`, ефекти `repeatSave`, `endEffect`, ціль `grantSource`; зняти два блокери Ч1 (`hit` для spell-атак, `grantAbility` у `chooseOne`). Дані: Dominate ×4 + Hideous Laughter, Sanctuary, Invisibility, Mislead, Warding Bond, Acid Arrow, Fire Shield, Hex/Hunter's Mark (перевірка), Grim/HOMM — лише рядки, що стають FULL.

## Перевикористовуємо

`fire(flow, event)` (`battle/common/action-flow.ts`), `runAbilities`/`runAbilityList`, `AbilityRunContext.depth`, `withGrantExpiry` як зразок події поза flow, `removeEffects` (`battle/conditions/query`), `savesOf(rules)` + `rollEnds`, `eventDamage`/`eventActorId`/`eventTargetIds` (`engine/core/events.ts`), `amount.of: 'eventDamage'`, `grantAbility` носій `ActiveEffect.granted` (Ч1). Нового нічого поза переліченим.

## Рішення

### Події (`TriggerSchema` + `AbilityEvent` + `TRIGGER_REGISTRY` + `events.ts` + i18n + summary)

| Тригер | `AbilityEvent` | Де стріляє |
|---|---|---|
| `hit { role, whose?, attackKind?, source?: 'weapon'\|'spell'\|'any' }` | `hit` + `spellId?` | як зараз + **spell-атака** після застосування шкоди цілі (`spell/cast/effects.ts`, гілка attack-resolution) |
| `miss { role: attacker\|target, attackKind?, source? }` | `miss {actorId,targetId,attackKind,spellId?}` | `attack/process/miss.ts`, `critical-fail.ts`; spell — гілка `!hit` у `cast/outcome.ts` |
| `damageTaken { role: target\|source, damageKinds?, minAmount? }` | `damageTaken {actorId\|null,targetId,amount,damageType?}` | `applyFlowDamage` (зброя, заклинання, райдери, thorns), ability `dealDamage`, DoT на початку ходу, hazard/зона |
| `healed { role: target\|healer }` | `healed {actorId\|null,targetId,amount}` | ability `heal`, spell heal (`cast/effects.ts`), `hit-effects.ts`, HoT (`turn/effects.ts`); лише `amount > 0` |
| `saveResolved { result: success\|fail\|any, role: saver\|caster, ability? }` | `saveResolved {actorId\|null,targetId,ability,success}` | spell save (`cast/outcome.ts`), ability initial save, зона, end-of-turn `saveEnds`, ефект `repeatSave` |
| `moved { cause: voluntary\|forced\|any }` | `moved {actorId\|null,targetId,forced}` | `finishMove` (voluntary, `actorId`=сам), `applyPush` (forced, `actorId`=штовхач) |

- **Зворотна сумісність `hit`:** без `source` = `'weapon'` (старі `hit`-здібності не починають стріляти від заклинань). `miss.source` за замовчуванням `'any'`.
- `eventDamage` повертає `amount` для `damageTaken`/`healed` (формули `eventDamage` працюють).
- **Глибина:** `damageTaken`/`healed`/`moved` стріляють лише при `depth === 0` (шкода/лікування/поштовх від ефекту, запущеного іншою подією, нові події не породжує) — без петель `damageTaken → dealDamage → damageTaken`. Кожна подія — рівно один раз на одне застосування (на ціль).
- `role: source` у `damageTaken` = власник — той, хто завдав шкоди (`actorId`).
- `moved`: `phase start` не робимо (YAGNI); умову відстані — не в цій частині.
- `rollEnds` у `saves`-контракті отримує опційне поле результату `results?: Array<{effectId, ability, success}>` (d20 заповнює; інші системи — без змін) — з нього стріляє `saveResolved` у `finishTurnEffects`.

### Ефекти (`schema/effects.ts` BASE_EFFECTS + registry + редактор + summary + i18n)

- `repeatSave { match: EffectMatch }` — для кожної цілі ефекту: кожен її `ActiveEffect` з `saveEnds`, що підпадає під `match`, отримує повторний сейв (новий per-effect хелпер `saves.rollEffectEnds(p, effectId, …)`, витягнутий із d20 `rollSaveEnds`; `none`/WFRP — no-op); успіх → `removeEffects`; стріляє `saveResolved`.
- `endEffect { match: EffectMatch }` — знімає з цілей ефекти, що підпадають під `match`, через `removeEffects` (+ концентрація кастера не чіпається; якщо знято носія `granted` — надання закінчується як у Ч1).
- `EffectMatch = 'grant' | { condition?: string; markId?: string }` (об'єкт — хоча б одне поле, OR). `'grant'` — усі ефекти на носії від того самого заклинання того самого кастера, що надав здібність: `source.participantId === granted.casterId && source.abilityName === carrier.source.abilityName` (включно з усіма носіями `granted` цього касту). Поза наданою здібністю `'grant'` нічого не знімає.
- **Ціль `grantSource`** (у `targets.ts`): кастер з `granted.casterId` носія, з якого прийшла здібність (`ResolvedAbility` отримує опційне `grantedBy?: { casterId, effectId }` при резолві надань). Для Warding Bond.

### Блокери Ч1

- `ChooseOneSchema.options`: `NonRandomEffectSchema | GrantAbilitySchema` (без загальної рекурсії, без `z.lazy`); виконання обраної опції `grantAbility` іде тим самим `applyGrantAbilities`. Редактор опцій показує `grantAbility`.
- Spell `resolution.attack.halfOnMiss?: true` — при промаху `dealDamage` (крім DoT/райдерів) застосовується з половиною (Acid Arrow). Відсутнє поле — як зараз.

### Дані (джерела шаблонів, не прод)

- SRD: Dominate Beast/Person/Monster, Dominate Mind (Aboleth), Hideous Laughter → `grantAbility` цілі `{damageTaken role target → repeatSave {match:'grant'}}` (Hideous Laughter — з advantage не моделюємо, лишається нотою); Sanctuary → `{attack before attacker + spellCast before caster → endEffect {match:'grant'}}`; Invisibility, Mislead — те саме + `damageTaken role source`; Warding Bond → `{damageTaken role target → dealDamage grantSource amount eventDamage}`; Acid Arrow → `halfOnMiss`; Fire Shield → `chooseOne` з двома `grantAbility` (`hit role target attackKind melee → dealDamage eventActor 2d8`, + resistance).
- Grim/HOMM: лише рядки, які нові події роблять FULL (виконавець даних звіряє `gap-grim.md`/`gap-homm.md`).
- `verdicts.json` + `coverage-after.md` + `pnpm content:coverage` до/після.

## Тест-кейси

1. Кожна подія — рівно один раз на одну дію/ціль; `miss` для nat 1 і звичайного промаху, зброя і spell-атака.
2. `hit` без `source` не стріляє від spell-атаки; `source:'spell'` — стріляє; `spellId` у події.
3. `damageTaken` з `minAmount`, `damageKinds`; `role: source`; шкода від здібності, запущеної `damageTaken`, нову подію не породжує.
4. `healed` не стріляє при `amount 0` (повне HP).
5. `saveResolved` success/fail для spell save, initial save, end-of-turn `saveEnds`.
6. `moved` voluntary з `finishMove`, forced з `push` (`actorId` = штовхач).
7. `repeatSave` знімає стан при успіху, лишає при провалі; ефект без `saveEnds` ігнорує.
8. `endEffect` на `attack before` — ефект знято до розрахунку атаки (Sanctuary вже не дає disadvantage атакувальнику).
9. `grantSource` = кастер надання; Warding Bond: ціль отримує шкоду, кастер — стільки ж, без петлі.
10. `chooseOne` з `grantAbility` валідний і виконується; Acid Arrow `halfOnMiss`.
11. Старі рядки JSONB без нових полів валідні й поводяться як раніше; WFRP-кампанія не бачить d20-only опцій (`isEffectInSystem`).

## Поза обсягом

`REPEAT_SAVE_COUNTER` (Contagion/Flesh to Stone, лічильник), умова відстані для `moved`, `phase start`, `CONDITION_ENDS_ON_ALLY_ACTION` (Nightmare), вікно реакції (Ч3), повна рекурсія spell-only ефектів.
