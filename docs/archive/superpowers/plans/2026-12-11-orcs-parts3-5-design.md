# Орки, частини 3–5: затверджений дизайн

Доповнює `2026-12-11-orcs-part3-handoff.md` (там вимоги й канон кличів). Гілка `feat/orcs-race`. Дослідження зроблено (3 read-only агенти), рішення власника отримано 2026-12-11. Код ще не писався. Не мерджити, не пушити, не публікувати шаблон без «так».

## Рішення власника

1. **Кличі = звичайні заклинання** з однією відмінністю:
   - рівні гілки «Кличі» (basic/advanced/expert) лише збільшують силу кличів, заклинань не видають;
   - внутрішні скіли гілки вивчають по одному кличу на скіл (`grantedSpellKey`), 6 кличів.
2. **Приглушення магії = аура**: усі вороги в радіусі 3 клітинок від героя отримують дебаф, що зменшує дію їхніх заклинань школи на 10/20/30 %. Це не резист героя.
3. **Horde's Anger**: бонус шкоди за кожного союзника на полі (нова змінна формули з кількістю союзників).
4. Усе реалізується в новій сесії.

## Частина 3: шкода союзникам (+ виправлення жертвоприношення)

- Поле здібності `targetSide: 'enemy'|'ally'|'any'` у `lib/utils/abilities/schema/ability.ts` поруч із `maxTargets` (не на ефекті: `schema/effects.ts` закріплений у `ratchets/file-size-exempt.json`). Правило superRefine: лише для bonusAction/action і якщо є ефект на `eventTarget`; `changeTriggerEvent` (`editor.ts`) скидає поле для не-кнопкових тригерів; селект у `LimitsSection.tsx`; ключі uk/en.
- `bonusTargetSide` (`lib/utils/battle/view/hero.ts`) читає поле першим; `bonusTargetCandidates` обробляє `any` і виключає самого героя.
- `assertAbilityTargets` (`lib/utils/battle/validation/ability-targets.ts`) відхиляє ціль не тієї сторони й неактивну ціль.
- Бюджети: виміряти OpenAPI (`OPENAPI_MAX_CHARS`, запас ~500 символів) і `AI_LIMITS`; запасний варіант `allyTarget: z.literal(true)`.
- Вбивство союзника: нагороди `kill` немає (тригер рахує лише ворогів), персонажі йдуть у death saves, юніти гинуть. Для підношення додати `killIfHpAtMost`, щоб жертва гинула одразу.
- Підношення додати в `racial-dark-elves-{advanced,expert}`: ціль-союзник, `dealDamage` 100 % maxHp на `eventTarget`, сильніший `damageBonus` на героя. Правити вручну обидва джерела (`data/library/races.ts` і `data/templates/heroes-homm/skills.json`), далі `pnpm template i18n extract|apply|status heroes-homm uk` (stale/missing/orphan 0).
- Баг витраченої дії нижче 11 % HP: `hpAbove self` не обчислюється в момент використання. Розширити `lib/utils/abilities/registry/condition-known-at-use.ts` на `hpAbove/hpBelow/hpAtMost` з `who: self`, розширити гейт у `lib/utils/battle/pipeline/ability-use.ts` (~171–197), у UI фільтрувати `abilityOptions` (`view/hero.ts`, `useMyTurn.ts`) тим самим обчисленням.
- Тести: side override/any/self у `hero` тесті, `ability-targets` (союзник ок, ворог/мертвий відхилені), пайплайн (дія не витрачається), kill-тест, схема/редактор, OpenAPI-розмір, оновити `dark-elves-sacrifice.test.ts`.

## Частина 4: гілка «Кличі»

- Шість заклинань-кличів у `data/library/spells.ts` і `data/templates/heroes-homm/spells.json` (канон у handoff-файлі, числа не вигадувати, UNVERIFIED питати власника). Заклинання від `noSpellcasting` не залежить, але вимога: прибрати `noSpellcasting` з героїв-орків (`data/library/race-passives.ts` ~288, дзеркало `races.json` ~808, текст «Не вміє чаклувати», тест `orc-rage.test.ts:69`). Орки не мають шкіл у `branchKeys`, тож звичайні закляття не вивчать.
- Гілка орків «Кличі» без `spellSchool` (інакше стане школою магії): 3 рівні basic/advanced/expert, у внутрішніх слотах 6 скілів із `grantedSpellKey` (патерн: `branches.ts` eternal-light ~1037). Сила клича має залежати від рівня гілки. **Перевірити першим кроком**, як сила закляття залежить від рівня школи-майстерності (мабуть, через `spellGroupId` і рівень гілки) і як прив'язати її до гілки без групи; якщо потрібен код, він малий і в окремому файлі.
- Форма 3/2/1 слотів не збігається з 6 кличами (по 2 на тир): змінити форму гілки або `spares`.
- Слоти героя-орка: порожня `spellSlotProgression` = генеральна крива. Кличі краще зробити без комірок (`casting.limits` perBattle/cooldown) або задати орочу прогресію; вирішити в імплементації.
- Маппінг на ефекти: Call of Blood = позначка люті; Rallying Cry = `damageBonus` + `changeMorale` на `allAllies` (виняток для нежиті/механізмів не перевірений); Battlecry = `modifyStat` атаки/швидкості; Fear My Roar = save Мудрості + `forcedAction` flee + initiative (шанс апроксимується); Word of the Chief = `spellRoll` + `grantAction` (апроксимація); Horde's Anger = нова змінна формули «кількість союзників на полі» (`lib/utils/abilities/engine/core/variables.ts`, нова змінна в окремому файлі).
- Три бонусні кличі з `orc-rage.ts` (~168–226) переходять у нову гілку; `racial-orcs-*` (драбина люті, Absolute Rage) лишаються.
- Тести, що зміняться: `library.test.ts` ~817 (8 гілок, 3/2/1), ~946 (orc `branchKeys`), ~983 (школи); маніфест; roundtrip-тест.

## Частина 5: приглушення магії (аура)

- 4 школи: Хаос, Темрява, Світло, Природа (`spell-groups.json`). 4 нові головні скіли (гілки `suppression-light|dark|chaos|nature`) × 3 рівні = 12 рядків скілів. Маніфест: main-skills 11→15, skills 124→136 (+ кличі: гілка і 6 скілів + 3 рівні, порахувати наприкінці), дерев 8 (змінюється лише дерево орків).
- Шаблон гілки: `defense` (`branches.ts` ~563), `slots: [[],[],[]]`, `spares: []` (порожній `slots: []` ламає `seed-library-lib.ts`), без `spellSchool`; ключі в `branchKeys` орків (`races.ts` ~558). `pickHighestPerLine` бере лише найвищий рівень, відсотки не складаються.
- Механізм: аура героя, що накладає на ворогів у радіусі 3 клітинок дебаф «приглушення» школи (10/20/30 %) на вихідну дію їхніх заклинань цієї школи. Це знімає обмеження «зачіпає й союзних кастерів». **Дослідити першим**: готова механіка аур (приклади `chaosVulnerabilityAura` у `unit-abilities.ts` ~503, аура магів `units/mages.ts` ~56, радіус/`aura`-ефект у схемі) і як дебаф ворога зменшує його заклинання школи (`damageBonus` з `filter` школи і негативним відсотком, або новий прапор). Відомі прогалини: DoT-тіки закляття не несуть `school` (`turn/effects.ts` 22–32), ефекти без шкоди відсотком не зменшуються; описати це в тексті скіла.
- Нові ефекти/прапори лише в нових файлах (ліміт `effects.ts` 632 і `registry/effects/index.ts` 600). Нові i18n-ключі можуть уперти uk scope-size бюджети: піднімати лише з дозволу власника.

## Порядок і гейти

1. Прочитати `CLAUDE.md`, memory `project-orcs-race`, цей файл і handoff. Нагадати про `/usage` перед довгим ланцюгом.
2. Окремі коміти: частина 3, частина 4, частина 5. Імплементатори Sonnet, один Opus-рев'ю в кінці, без рев'ю на кожен таск.
3. Гейти: `tsc` (`NODE_OPTIONS=--max-old-space-size=8192`), один повний `pnpm test:run`, `pnpm test:ratchets`.
4. Живий прогін Sonnet-субагентом на `next start`: імпорт шаблону в тестову кампанію, герой-орк (кличі вчаться по одному, закляття їх каститься), бій змішаних рас (лють, пороги, шаманки-юніти кастують), темний ельф (жертвоприношення, підношення союзника, дія не витрачається нижче 11 % HP), аура приглушення проти ворожого кастера.
5. Публікація: бекап (`scripts/db/backup-database.sh`) → dry-run → явне «так» → `pnpm template import heroes-homm --publish --allow-remote` → мерж у локальний main. `git push origin main` лише за окремим «так».
