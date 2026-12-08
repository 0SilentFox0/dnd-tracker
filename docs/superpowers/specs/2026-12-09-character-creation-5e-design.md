# Створення персонажа D&D 5e: характеристики, saves, навички, бекграунди

Дата: 2026-12-09. Гілка: `feat/character-creation-5e` (worktree `../dnd-tracker-char-creation`, від `main`).
Джерело: фідбек клієнта по SRD 5.2, п. 1–5.

## Мета й рамки

Гравець (чернетка) і DM (`NewCharacterForm`) на кроці створення бачать: три способи розкидати характеристики; saves, проставлені за класом; зведений облік навичок («обрано N з M» по джерелах); рівень володіння кожної навички з поточним модифікатором; DM може створити власний бекграунд, а решту (зокрема Tasha's/Xanathar's) імпортує зі свого джерела.

Не входить: вшитий контент Tasha's/Xanathar's (не SRD, ліцензія WotC); серверні кидки кубів; зміни боїв. Система-нейтральність ядра зберігається: назви фіч (Jack of All Trades) і правила рівнів знає лише `systems/d20`.

## Рішення, узгоджені з власником

1. Рівень володіння **виводиться** з джерел, ручна правка DM іде поверх.
2. `character.skills` стає `Record<string, 0 | 0.5 | 1 | 2>` (множник бонусу майстерності); `true` читається як `1`, `false`/відсутній ключ як «не задано». Явного «заборонено» (`0` поверх класу) не вводимо.
3. Кидки 4d6: сервер довіряє клієнту, перевіряє лише діапазон 3–18; чернетку схвалює DM.
4. Власні бекграунди створює лише DM; гравець обирає з наявних, зокрема імпортованих. Імпорт через наявний `compendium-import`.

## Reuse (що беремо, що нове і чому)

| Є | Використання |
|---|---|
| `lib/utils/characters/generate` (`STANDARD_ARRAY`, `POINT_BUY_BUDGET`, `AbilityMethod`, `rng`, `reveal`) | розширюємо методом `rolled`, `rollAbilityArray` у `abilities.ts` |
| `AbilityScoresPicker` (`player-draft/`), `HudChipTabs`, `SelectField`, `useRollReveal` | picker виносимо в `components/characters/abilities/` і ділимо між формами |
| `validateAbilityScores` (сервер) | третій режим `rolled` |
| `savingThrows` у `GameClassData`, `recommendedScores`, `p.abilities.saveProficiencies` | джерело class saves, нова логіка лише у формі |
| `GameClassData.skillChoices`, `resolveChoiceCount`, `ChoicePicker` («N / M») | ledger читає ліміти звідси, picker не чіпаємо |
| `DND_SKILL_META` (ability на скіл), `getAbilityModifier`, `checkBonus` | модифікатор у ledger |
| `choices.selections.skills/expertise`, `BackgroundData.skillProficiencies` | джерела рівня |
| `useBackgroundForm`, `BackgroundForm`, `BackgroundPicker`, `compendium-import` (адаптер background) | діалог «Створити власний», імпорт |

Нове, бо аналога нема: `skillLedger` (чиста функція), гачок `halfProficiency` у `SystemRules`, нормалізація `skills` до чисел.

## Дизайн

### 1. Характеристики (п. 1)

- `AbilityMethod = 'standard' | 'pointBuy' | 'rolled'`. `rollAbilityArray(rng)`: шість разів 4d6, відкинути найменший; повертає масив із шести чисел і самі кидки для показу.
- Режим `rolled`: кнопка «Кинути» (анімація `useRollReveal`, Esc пропускає), далі гравець розподіляє шість значень по характеристиках (`SelectField` обмежений набором кинутих, дублікати дозволені лише за наявності в масиві). Перекидати можна без обмеження до збереження; збережений результат не перекидається в чернетці після відправки на схвалення.
- Сервер: `validateAbilityScores` для `rolled` приймає цілі 3–18; метод не зберігається окремо (як і зараз для standard/point-buy).
- DM-форма: спільний picker з усіма трьома способами, плюс вільне поле (як зараз), без валідації.

### 2. Saves (п. 2)

- Чиста `classSaves(classes): AbilityKey[]` (перший клас, як у 5e; мультиклас не додає).
- `CharacterSkillsSection` ставить ці saves checked із підписом «від класу». У форму/БД пишемо лише відхилення від класових (ручні додавання; зняття класового явно не підтримуємо, у лист воно все одно потрапляє через `saveProficiencies`).
- Зміна класу в формі оновлює checked, ручні додавання зберігаються.

### 3. Навички (п. 3 і 5)

`lib/utils/characters/skills/ledger.ts`: `skillLedger({ scores, proficiency, classes, choices, background, race, manual, rules }) → SkillRow[]`.

```ts
type SkillLevel = 0 | 0.5 | 1 | 2;
interface SkillRow { skill: DndSkill; ability: AbilityKey; mod: number; level: SkillLevel; bonus: number; sources: SkillSource[] }
```

- Рівень = максимум із джерел: `1` від background/класу/раси/виборів, `2` від `choices.selections.expertise`, `0.5` від `rules.halfProficiency`, ручне значення DM. Половинне не перекриває володіння (максимум).
- `bonus = mod + floor(proficiency × level)`; `mod` береться з поточних балів форми й оновлюється наживо.
- Зведення: `skillBudget(...)` повертає `{ source, picked, allowed }[]` (background 2, клас `skillChoices.count`, раса) для підпису «обрано N з M»; ліміти з `resolveChoiceCount`/`skillChoices`.
- `SystemRules.halfProficiency?: (ctx) => boolean`; d20 повертає `true` для класу з відповідною ознакою (Bard: Jack of All Trades). Ядро не називає фічу; `ruleSystemOf` — єдина точка доступу.
- UI: блок «Навички» у кроці створення (обидві форми): рядки «Перцепція · МУД +3 · володіння» з джерелами, заголовок джерела «Обрано 2 з 2», DM може клацнути рівень (0/½/1/2) для ручної правки. Сам вибір скілів лишається в `ChoicePicker`.
- Дані: `skills` (JSON) нормалізується при читанні (`true→1`, `false→відсутній`); пишемо числа. Лист (`d20SheetBlock`) і `character-form.ts` читають через ту саму нормалізацію; `choices.selections.expertise` лишається джерелом, не дублюється. Міграції БД нема (JSON), лише код читання.

### 4. Бекграунди (п. 4)

- `BackgroundPicker`: кнопка «Створити власний» тільки для DM, відкриває діалог на `useBackgroundForm`/`BackgroundForm`; після збереження новий бекграунд обирається автоматично й додається в кеш списку.
- Порожній/короткий список: підказка про імпорт контенту (посилання на існуючу сторінку імпорту). Гравцю кнопки нема.
- Перевірити, що адаптер background у `compendium-import` покриває навички/інструменти/origin feat; прогалини закрити в межах цього пункту.

## Шари й обмеження

Нові ендпоінти не потрібні (використовуємо наявні мутації героя та бекграундів). Нова логіка: `lib/utils/characters/skills/`, `generate/abilities.ts` (utils), хуки в `lib/hooks/characters` (`useSkillLedger`), компоненти лише рендерять. Тексти — `messages/{uk,en}/*.json` (`characters`, `gameTerms`), без кирилиці в коді. Нові коментарі англійською, мінімум. Нова фіча для користувача додає запис у `lib/onboarding/whats-new.ts` і ключі `whatsNew.<id>` в обох локалях.

## Тести

Чисті: `rollAbilityArray` (drop lowest, діапазон), `validateAbilityScores` rolled (межі), `classSaves`, `skillLedger` (максимум джерел, ½ не перекриває 1, floor, наживо mod, експертиза), `skillBudget`, нормалізація `skills` (true/false/числа). Компонентні (happy-dom): picker з трьома табами, блок навичок, кнопка «Створити власний» лише для DM. Тільки `test:changed`/`test:related`; повний прогін один раз перед merge. Жива перевірка в браузері на dev-стенді: створення героя (DM і гравець), кидки, saves за класом, ledger, власний бекграунд.

## Робота за частинами

A) `rolled` + спільний picker (обидві форми). B) saves за класом. C) `skillLedger`, `halfProficiency`, нормалізація `skills`, UI блок. D) бекграунди (діалог, імпорт-перевірка). E) i18n, whats-new, `docs/architecture/characters.md`, STATUS, жива перевірка, `/simplify`, один фінальний Opus-рев'ю. Виконання subagent-driven, Sonnet-виконавці.

## Ризики

- Розширення `skills` до чисел зачіпає лист, бій (`from-character/stats.ts`), імпорт і демо-сид: перед C знайти всі читачі `skills` (`grep` по `\.skills`) і пройти їх через нормалізатор.
- DM-форма не має спільного місця для характеристик: винесення picker може зачепити `usePlayerDraftForm`; покривати тестами існуючу поведінку.
