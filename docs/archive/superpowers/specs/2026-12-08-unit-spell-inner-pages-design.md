# Внутрішні сторінки юніта і заклинання: дизайн

Підпроєкти 2 і 3 після списків (`docs/archive/superpowers/`, merge 9d26b72d8). Візуальна мова: референс `docs/superpowers/prototypes/2026-12-08-inner-pages/reference-cards.png`, прототипи `unit-page.html`, `spell-page.html` у тій самій теці.

## Мета і успіх

DM відкриває картку юніта чи заклинання зі списку і бачить сторінку для читання в мові листа персонажа, а не форму. Редагування лишається окремою дією. Успіх: сторінка читається за секунди, на телефоні одна колонка без hover, працюють обидві палітри і світлі теми, нічого не «плаває» на фоні (плоска панель під секціями).

## Поточний стан

- `/dm/units/[unitId]` і `/dm/spells/[spellId]` зараз є лише формами (`UnitEditForm`, `SpellEditForm`). Сторінки перегляду немає.
- `UnitCard.href` і `SpellCard.href` вже ведуть на `[id]`, тобто після зміни маршруту відкриватимуть перегляд.
- Даних для сторінки заклинання достатньо. Для юніта немає lore, facts, gallery.

## Рішення

1. **Маршрути.** Перегляд на `[id]`, форма на `[id]/edit` для обох сутностей. Зачіпає: `SpellCardMenu` (пункт «Редагувати» → `/edit`), `router.push(listHref)` після збереження в `SpellEditForm` і `useUnitEditForm` (повертаємо на перегляд), `layout.tsx` обох маршрутів (route scope i18n дублюється для `/edit`).
2. **Порядок і планування.** A (заклинання, без міграції) → B (юніт без нових даних) → C (lore/facts/gallery + міграція). Три окремі плани, кожен у свіжій сесії. Крок 0 спільний: `GroupHeader`/`useGroupOpen` (відкладене зі списків).
3. **Схема C: окрема таблиця `unit_profiles`**, не колонки в `units`. Причина: egress (списки вантажать усі рядки `units`).

## Перевикористання (і чому нове потрібне)

| Є | Де | Використання |
|---|---|---|
| `HeartBadge/ShieldBadge/HexBadge/TallHexBadge` | `components/common/badges` | hero, статпанель, рівень/CR |
| `EntityPortrait`, `ornate-card`, `OrnateCorners`, `IconStatRow`, `IconChip`, `Reveal` | `components/common/entity` | hero, ряд статів, чіпи |
| `AbilityFlow` (WHEN/IF/THEN) | `components/abilities/flow` | риси юніта, панель заклинання; нового `FlowRow` не створюємо |
| `unitCardModel`, `spellCardModel` | `lib/utils/{units,spells}/card-model.ts` | база view-моделей сторінок |
| `UnitMagicBlock`, `UnitFacts`, `UnitActionRows`, `UnitTraitRows` | `components/units/list/card` | розширюємо, не копіюємо |
| `SpellClasses`, `SpellCardMeta`, `SpellCardStats`, `SpellComponentsLine`, `SpellIcon`, `spellHeaderFacts`, `class-icons` | заклинання | hero, ряд статів, класи |
| `SpellCardMenu` (copyId, move), `SpellPrintCard` | списки | дії сторінки заклинання |
| `useUnit`, `useSpell`, `useSpellsByIds`, `useUnitSpellIndex`, `groupSpellsByLevel` | `lib/hooks`, `lib/utils/spells` | дані, без нових запитів |
| `toSpellReferencePreview`, `SpellRules`, `describeEffect` | `lib/utils/spells`, `lib/utils/abilities` | джерело панелі «Тригери / Як працює / Ефект» |
| `MonsterStatblock` | `components/units` | **лишається** (його використовує `battle/participants/ParticipantDetails`); логіка чуттів і руху виноситься в `page-model.ts` |
| `LocationRichText/RichEditor/Gallery/facts`, `useLocationPageDraft`, `location-page-store`, `fromJson/jsonContentInput` | `components/world/location`, `lib/hooks/world`, `lib/server/world` | шаблон для C; редактори виносяться в `components/common/` |
| `useCopyToClipboard`, `useMoveSpellToGroup` | хуки | дії |

Нове і чому: `flow-model.ts` (чиста view-модель панелі заклинання з рушійного визначення; у списках її немає), `page-model.ts` юніта (збереження, чуття, мови, руху, імунітети; у `card-model` є лише картковий зріз), `SpellPageHero`, `SpellFlowPanel`, `UnitPageHero`, `UnitFactsPanel`, `LegendaryPanel`, пункт меню «Перемістити в групу» для юніта, таблиця `unit_profiles`.

## A. Сторінка заклинання (без міграції)

Hero: іконка/арт (`EntityPortrait`), школа і група, рівень-гексагон, концентрація/ритуал плоскими позначками (іконка + текст, стан читається і коли вимкнено). Ряд статів (час, дистанція, шкода золотом, тривалість, компоненти), матеріали окремим рядком під рядом. Повний опис і «на вищих рівнях». Класи з іконками. Блок «юніти, що знають заклинання» (стрічка малих токенів, клік веде на сторінку юніта; `useUnitSpellIndex`). Дії: редагувати (`/edit`), копіювати ID, друк.

**Панель «Тригери / Як працює / Ефект»** будується з рушійного визначення (`casting`, `targeting`, `resolution`, `spellEffects`, `describeEffect`) чистою функцією `lib/utils/spells/flow-model.ts`; компонент лише рендерить.

- Тригери: для реакцій блок починається з тексту тригера, а не з вартості дії.
- Як працює: ціль → розв'язання (атака / save / auto) → кубики і тип шкоди → апкаст.
- Ефект: розділення «save успішний / провалений» двома вкладеними інсетами; порожні категорії (стани, зона, виклик, рух) схлопуються в один приглушений рядок.
- Чіпи: WHEN і IF одного синього тону, THEN червоний лише коли наносить шкоду (crimson тільки для HP/шкоди), інакше нейтральний. Стани зі строком показуємо чіпом із кінцевим строком.
- Для заклять без структурованих правил (native без rules) панель схлопується в один приглушений рядок.
- Панель замінює блок «Mechanics»; лишається компактна таблиця апкасту і тільки коли масштабування існує.

## B. Сторінка юніта (без нових даних)

Hero: арка-портрет + CR-гексагон, тип-рядок (`creatureType · size · alignment`), ім'я, зліва дії і риси; праворуч HP-серце, AC-щит, ініціатива, швидкість, CR/XP/сприйняття, шість характеристик (`TallHexBadge` + півщит), основна атака. Lead-підзаголовок лише якщо є дані (з'явиться в C).

- Факти: збереження (`saveProficiencies`), чуття, мови, телепатія, рух, імунітети. Навичок у типі `Unit` немає, не вигадуємо; порожні групи не показуємо.
- Риси: рядки `AbilityFlow`; пасивні без тригера показують WHEN «завжди», порожній IF не рендериться; ефект в один рядок з `line-clamp` і розкриттям по тапу.
- Легендарна панель: лише коли `legendaryActions > 0` або є стійкості; вартість дії окремим бейджем біля назви.
- Магія: DC, атака, заклинання за рівнями (`groupSpellsByLevel`), піпи слотів лише для читання; один запит `useSpellsByIds`, стани завантаження і помилки (закриває відкладене зі списків). Клік веде на сторінку заклинання.
- Дії: «Редагувати» в шапці; «Перемістити в групу» в меню картки і на сторінці.
- Спільний `UnitPageClient`: `page.tsx` серверна, дані через `useUnit`, логіка в `page-model.ts`.

## C. Lore, facts, gallery

**Таблиця `unit_profiles`:** `id`, `unitId @unique` (`onDelete: Cascade`), `lore Json` (TipTap-doc), `facts Json` (`{ tags, fields, text }`, як у `WorldLocationPage`), `gallery Json` (string[]), `version Int @default(1)`, `createdAt`, `updatedAt`. Профіль створюється при першому збереженні (порожнього рядка немає). Нових колонок у `units` немає.

**Міграція:** expand-only, ручний SQL з `ENABLE ROW LEVEL SECURITY` на `CREATE TABLE`; застосовується лише production-білдом з `main` (`.claude/rules/db-deploy.md`).

**API:** `GET/PUT /api/campaigns/[id]/units/[unitId]/profile` (Zod, `requireDM`, `loadOwned`, версія з 409 при конфлікті), `lib/api/unit-profile.ts`, хуки `useUnitProfile`, `useUnitProfileDraft` (автозбереження за зразком `useLocationPageDraft`), `types/unit-profile.ts`, `lib/server/units/profile-store.ts`.

**Інлайн-редагування** лору, фактів і галереї тими самими редакторами, що на сторінці локації. Для цього редактори (`RichText`, `RichEditor`, `Gallery`, `facts/*`) виносяться в `components/common/` без імпорту `components/world/*`; сторінка локації переходить на спільні. Це найбільший ризик C: ESLint-шари і цикли (`pnpm cycles`) перевіряємо одразу після виносу.

**Перенос і життєвий цикл:** копіювання контенту між кампаніями (`content-copy`) і імпорт (`sourceId/sourceHash`) переносять профіль через `upsert`; видалення юніта чистить профіль каскадом. Onboarding/what's-new: запис у `lib/onboarding/whats-new.ts` і ключі `whatsNew.<id>` в обох локалях.

## Крос-вимоги

- DS: текст ≥ 12px, без `text-[Npx]`, радіуси `rounded-lg/xl/sm`, токени без hex, золото лише за змістом, crimson лише HP/шкода, ≥ `ds-interactive` на клікабельних, плоска панель під секціями.
- Шари: компоненти не імпортують `lib/api` і не роблять `fetch`; логіка в хуках і `lib/utils`; ключі i18n `uk` + `en`; кирилиці в коді немає; жодних послаблень ratchet-лімітів (`--allow-growth` без згоди власника не використовуємо).
- Мобільний: одна колонка, дії без hover, довгі тексти не ламають розкладку (`min-w-0`, `line-clamp`, `break-words`). Обидві палітри і світлі теми.
- Egress: профіль вантажиться лише на сторінці юніта, списки його не торкаються.

## Тестування і перевірка

- Цільові тести (`test:related`) на `flow-model`, `page-model`, профіль-стор і API-маршрут; повний `test:run` один раз перед мерджем. `tsc` з `NODE_OPTIONS=--max-old-space-size=8192`, `pnpm cycles`, ratchets, eslint по папках.
- Перед «готово»: перевірка в браузері на ширині десктопа і телефона обох сторінок, обох палітр і світлих тем. Без stage-перевірки це явно зазначається.
- Візуальні ітерації малими кроками: власник кидає скріншоти на Desktop.

## Не в обсязі

Копіювання заклинання в бібліотеку (є в списку), відстеження слотів по бою, ARIA-дерево рейки списку, нові поля юніта, окрім `unit_profiles`.

## Ризики

1. Виніс редакторів зі світу (цикли, ESLint-зони, регресія сторінки локації).
2. `flow-model` для рідкісних режимів виконання: покриваємо таблицею тестів на реальних заклинаннях з бази.
3. Міграція застосовується лише після production-білда з `main`; до цього C не перевіряється на живій базі (локальна Docker-БД для розробки).
4. Зміна маршруту: усі виклики `/edit` і `router.push` перелічені в плані A/B, пропуск дає 404 або форму замість перегляду.
