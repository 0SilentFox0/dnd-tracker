# Покриття здібностей, частина 1 — `grantAbility` (spec)

Епік: `docs/superpowers/plans/2026-11-28-ability-coverage-epic.md` (частина 1). Гілка `feat/ability-coverage-p1`, worktree `../dnd-tracker-grant`, від `main` 0da5420b8 (з частиною 0).

## Мета

Заклинання вішає на ціль повну здібність `{trigger, condition, effects, limits}` на N раундів. Здібність живе, доки живе її `ActiveEffect`, і зникає разом із ним (тривалість, концентрація, `removeEffects`, відкат).

## Перевикористовуємо

- `ActiveEffect` + `upsertTimedEffect` (`engine/effects/timed-effects.ts`) — носій; ключ `${ability.key}#${index}@${casterId}` (конвенція `hitRider`), тож `sustain.tag` автоматично прив'язує ефект до концентрації.
- Шаблон спел-only ефекту — `hitRider`: схема в `SPELL_ONLY_EFFECTS`, `SPELL_ONLY_KINDS` (`cast/state.ts`), аплаєр у `castSpell` після `applyHitRiders`, `describe-spell-only.ts`, `spell-only-editors.ts`, `HitRiderEditor.tsx`, дефолт у `lib/utils/spells/editor/spell-only.ts`.
- `AbilitySchema` (без змін структури), `runAbilities`, `triggerMatches`, `withinLimits`/`recordUse`, `resolveTargetIds` (`eventActor` = атакувальник у `hit`), тригер `hit {role:'target'}`, `lethalDamage` + `heal {revive}` (шаблон `survive`), умова `hasMark`.
- `AbilityListEditor` — для редагування вкладеної здібності (одноелементний список).
- `redactAbilities` — для приховування секретних прапорів наданих здібностей у вигляді гравця.

## Рішення

1. **Схема.** Спел-only ефект
   `grantAbility { ability: Ability; target: 'self' | 'targets'; duration: Duration; consumeOnUse?: true }`.
   `targets` — усі цілі заклинання (одиночна, area/template). Валідація: у вкладеній здібності немає `grantAbility` (глибина 1, схема не рекурсивна — бере наявний `AbilitySchema`); пасивні `modifyStat` лише на небейкнуті стати (`TIMED_STATS`), бо бейк виконується один раз при створенні учасника.
   **Ability-ефект з тим самим ім'ям (скіл/артефакт дає здібність союзнику) — відкладено**: потребує рекурсивної схеми `EffectSchema ↔ AbilitySchema`; записати в «Відкрито».
2. **Носій.** `ActiveEffect.granted?: { abilities: ResolvedAbility[]; casterId: string; saveDc?: number; consumeOnUse?: true }`. Ключ наданої здібності — `grant:${spellAbilityKey}#${index}:${ability.id}` (**без** кастера): два касти того самого заклинання на одну ціль дають одну здібність (дедуп за ключем у `resolvedAbilitiesOf`, перемагає свіжіший ефект), лічильники `abilityUsage` не плодяться. `source = { type: 'effect', id: effect.id, name: <назва заклинання> }` — новий `CoreAbilitySourceType` `'effect'` (+ i18n-мітка).
3. **Читання.** `resolvedAbilitiesOf(p)` = `resolvedAbilities` + здібності з живих ефектів (той самий фільтр живості, що в `collectModifiers`). У snapshot нічого не пишеться (`activeEffects` — у мутабельному state), тож `snapshotHash` не змінюється. Прямі читачі `battleData.resolvedAbilities`, що мають бачити надані здібності, перевести на хелпер: `pipeline/ability-use.ts` (дії/бонусні дії), `view/turn-exhausted.ts`. Решта прямих читачів (legendary, lair, hero view, limit-formulas, refresh-from-source, resources) свідомо лишаються на власних здібностях.
4. **DC кастера.** `ability.save.dc` у схемі — фіксоване число, формул від власника для DC немає. Тож `grantAbility.useCasterDc?: true`: при гранті `save.dc` вкладеної здібності (і `save` у її ефектах, якщо є) замінюється на `saveDc` касту. Кількості/формули у наданій здібності резолвляться від носія (як у будь-якої здібності) — свідоме спрощення, у даних використовуються фіксовані кубики.
5. **`consumeOnUse`.** Після спрацювання наданої здібності її ефект знімається через `removeEffects` (Death Ward).
6. **Тригер `effectExpired`.** `{ event: 'effectExpired' }` без параметрів = «ефект, що надав цю здібність, закінчився»; на звичайних подіях не спрацьовує ніколи. Одна точка: post-mutation крок `withGrantExpiry` (`lib/utils/battle/pipeline/post-mutation.ts`) порівнює `granted`-ефекти до й після мутації; для кожного зниклого ефекту (носій ще в бою) виконує його здібності з `effectExpired` проти носія (`runAbilities` з подією `{type:'effectExpired', actorId: holderId, effectId}` по одному носію, здібності беруться зі знятого ефекту). Ловить усі шляхи зняття (тривалість, концентрація, dispel/cleanse, `consumeOnUse`). Не стріляє для операції `rollback`, для носія, якого прибрали з бою, і при завершенні бою.
7. **UI.** `GrantAbilityEditor` (ціль, тривалість, `consumeOnUse` + вкладений `AbilityListEditor` на 1 елемент; `campaignId` прокинути в редактор заклинань). Опис у `describe-spell-only.ts` («Надає «X» на N раундів: <опис здібності>»). Чіп на учаснику — звичайний активний ефект; у тултіпі — опис наданої здібності. Тригер `effectExpired` — у реєстрі тригерів + редакторі + `summary.ts`. i18n `uk`/`en`.
8. **Системи.** WFRP-читачі (`traits/read.ts`, морал) уже йдуть через `resolvedAbilitiesOf`, тож пасивні модульні ефекти (`wfrpArmour`, `wfrpWard`, …) у наданій здібності працюють автоматично; фільтр `isEffectInSystem` діє для вкладеної здібності так само. Валідатор пакета Grim розширити на `grantAbility`.

## Дані (після рушія)

- SRD: Death Ward (`lethalDamage` → heal 1 revive, `consumeOnUse`), Fire Shield (у кожній опції `chooseOne`: `hit role:target attackKind:melee` → `dealDamage 2d8` fire/cold на `eventActor`), Armor of Agathys (перевірити, чи вже FULL), Hex / Hunter's Mark (кастеру: `hit role:attacker` + умова `hasMark` на цілі → +1d6), Haste (`effectExpired` → incapacitated + speed 0 на 1 раунд), Blink (`turnEnd` + `chance 50` — PHASE_OUT лишається відкритим), Holy Aura / Dispel Evil and Good / Conjure Minor Elementals — наскільки виражається. Finger of Death / Life Drain (ON_KILL_SUMMON) — за можливості через `kill` + `summon`, інакше лишити.
- Grim TT (24 заклинання): трейт-ефекти в наданій пасивній здібності з `target: 'targets'`.
- `verdicts.json` оновити для закритих рядків; `pnpm content:coverage` до/після; STATUS; `docs/architecture/abilities.md`.

## Тест-кейси

- Death Ward: летальна шкода → HP 1, ефект знято (`consumeOnUse`).
- Blink: `turnEnd` + `chance 50` спрацьовує за детермінованого кидка.
- Fire Shield: атакувальник у ближньому бою отримує шкоду; дальня атака — ні.
- Hex: +1d6 лише по позначеній цілі.
- Haste: природне закінчення, втрата концентрації і dispel → летаргія; `rollback` — ні.
- Зняття концентрації кастера прибирає здібність (вона більше не в `resolvedAbilitiesOf`).
- Два касти на одну ціль → одна здібність, один лічильник.
- `useCasterDc`: `save.dc` наданої здібності = DC касту.
- `snapshotHash` не змінюється від гранту; відкат повертає стан без гранту.
- Вигляд гравця: секретні прапори наданої здібності редаговані.
- Схема: старі заклинання без `grantAbility` валідні; вкладений `grantAbility` відхилено; бейкнутий стат у пасиві відхилено.
- WFRP: наданий `wfrpArmour` враховується в броні цілі.

## Поза межами

Ability-ефект `grantAbility` від скілів/артефактів; PHASE_OUT; RESTRICTED_EXTRA_ACTION; події частини 2.
