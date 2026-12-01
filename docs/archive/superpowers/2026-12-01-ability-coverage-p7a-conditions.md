# Покриття здібностей, частина 7a — стани й контроль (spec)

Епік: `docs/superpowers/plans/2026-11-28-ability-coverage-epic.md` («Частина 7», «Глобальні обмеження», «Що перевикористовуємо», «Фокус рев'ю»). Частину 7 розбито: **7a** (цей документ) і **7b** (`forcedAction` + Confusion, `grantAction only/actionOrBonus`, `breakConcentration`, `stabilize`) — окрема сесія.

## Що вже є (перевірено в коді, не писати вдруге)

- Зачарований не атакує чарівника: `lib/utils/battle/attack/assert-allowed.ts` (`BattleRuleError` → 422), ворожі заклинання фільтрують чарівника (`spell/targeting/resolve.ts:~249`), виняток з OA (`systems/opportunity`). Джерело стану — `ActiveEffect.source.participantId`, запити — `conditionSourceIds` (`lib/utils/battle/conditions/query.ts`).
- Переляканий: перешкода атакам, поки джерело активне (`attack/bonus-math.ts:~177`), заборона ходу ближче (`grid/path.ts` `frightenedBlocksMove`, `move-mutation.ts`).
- `saveEnds` (кінець ходу, `systems/d20/rules/saves/save-ends.ts`, виклик з `turn/end-turn-cleanup.ts`), `repeatSave` на `damageTaken` (`scripts/srd/overrides/grants.ts`).
- `escapeDc: true` → DC кастера на `ActiveEffect.escapeDc` (`registry/effects/state.ts` `withEscapeDc`); втеча — `systems/d20/rules/actions/grapple.ts` лише для `grappled`.
- Recharge X–6 для пулів заклинань-грантів юнітів (`turn/turn-start.ts` `rechargePools`, `lib/constants/battle.ts` `RECHARGE_THRESHOLDS`). Ліміти здібностей — `LimitsSchema` + `engine/core/usage.ts` (`cooldownRounds`, `withinLimits`, `recordUse`). У заклинань полів лімітів немає.
- Дія `help` у `systems/d20/rules/actions/`.

## Рішення 7a

1. **Стани d20.**
   - `charmed`: механіки бою вже є. Додати: (а) явна ціль-чарівник для ворожого заклинання з однією ціллю → `BattleRuleError` 422 (як атака), а не тихий фільтр; (б) `breakOnDamage: 'sourceSide'` — стан знімається, коли носію шкодить джерело або його союзник (Charm Person/Monster RAW 2024). Старе `true` = будь-яка шкода. Соціальна перевага на перевірки чарівника — свідомо не моделюється (поза боєм), записати в abilities.md.
   - `frightened`: перешкода й заборона наближення — лише поки джерело **видно** (активне + не невидиме для носія/не в затемненні; переиспользувати наявні хелпери видимості атаки `isObscured`/sees). Без джерела — як зараз.
   - `deafened`: свідомо без флагів (у рушії немає перевірок, що потребують слуху); у реєстрі коментар-одиничка, у вердиктах Cacophony → FULL.
2. **`saveEnds.tally`** — `{ successes: number (1–5), failures: number (1–5), onFail: SpellEffect[] }` (опційно). З tally один успіх не знімає ефект: лічильник `ActiveEffect.saveTally { s, f }`; `s` досягло порогу → `removeEffects`; `f` досягло → `removeEffects` + застосувати `onFail` до носія від імені початкового джерела (DC/кастер з ефекту). Лог показує прогрес «2/3». Без tally — поведінка як була. Дані: Flesh to Stone (onFail → petrified без тривалості), Contagion (onFail → той самий стан на 7 днів = до кінця бою).
3. **`escapeDc: true | number`** — число = фіксований DC (стат-блоки: Constrict DC 14…), `true` = DC кастера як раніше. Втеча (`grapple.ts`) підтримує ефект зі станом `grappled` **або** `restrained` і `escapeDc` (закриває ESCAPE_RESTRAINED для Web/Entangle/Constrict). Редактор: поле видно для `grappled`/`restrained`, тумблер «DC кастера» + число.
4. **`endsOn`** на `applyCondition` → `ActiveEffect.endsOn?: ('ownAttack' | 'ownCast' | 'ownDamage' | 'allyHelp')[]`.
   - `ownAttack`/`ownCast`/`ownDamage` — носій атакує / кастує / завдає шкоди → ефект знімається (`removeEffects`). Sanctuary, Mislead.
   - `allyHelp` — союзник у межах досяжності витрачає дію (наявна d20 `help` або нова дія «Звільнити/розбудити» на ціль; вибір — у плані) → ефект знімається. Nightmare (incubus), Entangling Rope/Infernal Tail — наближено (вердикт лишаємо PARTIAL, якщо RAW вимагає зламу об'єкта/перевірки).
   - `objectDestroyed` — НЕ в 7a (потребує об'єктів на мапі, Ч8a/8b).
5. **Ліміти заклинань.** `SpellSchema.limits?` = підмножина `LimitsSchema`: `perTurn`, `perRound`, `perBattle`, `cooldownRounds`, + `recharge?: { min: 4|5|6 }`. Ключ лічильника `abilityUsage['spell:<id>']` (через `usage.ts`). Перевірка на сервері в касті (422 `spellOnCooldown`), стан у UI (кнопка неактивна з причиною «Перезарядка 5–6» / «до вашого ходу»). Recharge кидається на `turnStart` власника тим самим механізмом, що й `rechargePools` (спільна функція, не копія). «Не можна знову до початку свого наступного ходу» = `cooldownRounds: 1` — перевірити семантику `cooldownLeft` (має звільнятися на початку наступного ходу власника, не через повний раунд).

## Поза обсягом 7a

`forcedAction`/Confusion, `grantAction only`, `actionOrBonus`, `breakConcentration`, `stabilize` (→ 7b); IMMUNITY_AFTER_SAVE; CONDITION_END_BY_LOS; `objectDestroyed`; соціальна перевага charmed.

## Сумісність і обмеження

Усі нові поля опційні; старі рядки без них — як раніше (тест на кожне). Ядро не називає систем: стани — у `systems/d20/rules/conditions`, втеча — у `systems/d20/rules/actions`, ядро бачить лише загальні поля `ActiveEffect`. Кожне нове поле: Zod + реєстр ефектів (`registry/effects/index.ts` fields + describe) + редактор (FieldRenderer) + `summary` + i18n `uk`/`en`. Стан бою — лише `runBattleMutation`, `snapshotHash`, дельти.

## Тест-кейси

1. Зачарований кастує ворожий single-target спел у чарівника → 422; атака → 422 (є, регресія).
2. Charm Person `breakOnDamage: 'sourceSide'`: шкода від третьої сторони не знімає, від союзника кастера — знімає.
3. Переляканий бачить джерело → перешкода; джерело невидиме → без перешкоди; рух ближче до видимого джерела → 422.
4. Flesh to Stone: 3 провали → petrified без тривалості, restrained знято; 3 успіхи → знято; 1 успіх ≠ кінець; старий `saveEnds` без tally знімається з першого успіху.
5. `escapeDc: 14` → втеча проти 14 незалежно від DC кастера; втеча з `restrained` (Web) працює; `true` — як раніше.
6. Sanctuary `endsOn: ['ownAttack','ownCast']` — атака носія знімає; Nightmare `allyHelp` — союзник поруч знімає, ворог/далекий — ні (422).
7. Спел `limits.recharge {min:5}`: після використання недоступний (422), на `turnStart` власника кидок 5–6 повертає, лог; `cooldownRounds: 1` — доступний знову на початку наступного ходу власника.
8. d20-редактор не показує WFRP-ключів (і навпаки) — фільтр `isEffectInSystem`.

## Дані (після коду)

`scripts/srd/overrides/{spells,monster-actions,spells-riders}.ts`: Charm Person/Monster, Animal Friendship (sourceSide), Flesh to Stone, Contagion (tally), Constrict ×6 + Quick Grapple/Vortex/Whelm (escapeDc число), Web/Entangle (escape з restrained), Sanctuary/Mislead (endsOn), Nightmare (allyHelp), ACTION_COOLDOWN ×18 (`limits.cooldownRounds: 1`), Fear/Dreadful Glare/Horrific Visage (frightened із джерелом). Потім `verdicts.json` + `pnpm content:coverage` до/після.
