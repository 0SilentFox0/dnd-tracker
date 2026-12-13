# Редизайн екранів контенту (скіли, карʼєри, бекграунди, раси, риси, класи)

Статус: чернетка на затвердження. Гілка `feat/content-screens-redesign` (від `main` 704c5153c).

## Мета
Привести listing-екрани і внутрішні edit-сторінки шести доменів до мови редизайну юнітів і спелів. Референс: `Fantasy RPG Skill and Career UI Comparison (1).png`, **варіант V2** (банер зі статистикою + список рядками).

Поза обсягом: перегенерація іконок (окрема робота після редизайну), живописні банерні картинки (лише слот), зміни даних і API.

## Домени і де вони живуть
| Домен | Listing | Edit |
|---|---|---|
| skills | `systems/skilltrees/ui/content/skills/SkillsList`, `components/skills/list/SkillCard` | `skills/form/SkillCreateForm`, `EditSkill` |
| main-skills | `systems/skilltrees/ui/content/main-skills/*` | `MainSkillEditForm` |
| careers (лише WFRP) | `systems/wfrp/ui/dm/CareersPage`, `CareerCard` | `systems/wfrp/ui/careers/*` |
| classes | `systems/d20/ui/content/classes/ClassesList`, `ClassCard` | `ClassForm` + редактори |
| races | `components/races/RaceCard`, `dm/races/page-client` | `RaceEditForm` |
| backgrounds | `systems/d20/ui/content/backgrounds/*` | форма не локалізована (знайти на етапі плану) |
| feats («риси») | `components/feats/FeatCard`, `dm/feats/page-client` | `FeatForm` |

«Риси» = feats: окремого `ContentKind` немає.

## Аналіз референсу V2
- Заголовок serif small-caps + підзаголовок (`HudPageHeader`, `.hud-sc`).
- Банер зі статистикою: скіли (Skills / Categories / Effects), карʼєри (Careers / Progressions / Guilds).
- Рядок керування: пошук, Filters, сортування, золота головна дія; рейл категорій зліва (для скілів).
- Рядок списку: медальйон, назва, тип, опис, чіпи **WHEN / THEN / LIMIT**, Edit + меню.
- Карʼєри: шкала рівнів-нод (Novice → … → Master).
- Палітра: чорний фон, золото лише акцентом (наявні токени `hud-accent`, `ds-panel`).

## Reuse (що вже є) і що нове
Перевикористовуємо: `HudPage`, `HudPageHeader`, `HudChipTabs`, `HudCard`, `HudPill`, `HudStatChip`, `GroupRail`, `GroupHeader`, `useGroupOpen`, `DmEntityCard`, `EntityIcon`, `ZoomableEntityIcon`, `ActionsMenu`, `SearchInput` + `useSearch`, `EmptyState`/`LoadingState`, `HudFormPage`, `HudTabs`, `HudSection`, `EntityPreviewCard`, `AbilityFlow`/`AbilityFlowList`, `ContentCopyButton`.

Нове (бо аналога немає): `CatalogBanner` (статистика), `CatalogRow` (каркас рядка), `CatalogShell`; `LevelTrack` додається у хвилі 2 (перший споживач: карʼєри). `FlowChips` не потрібен: `AbilityFlowList` уже малює чіпи WHEN/THEN/LIMIT, а шар `common` не може його імпортувати, тож рядок отримує його слотом `details`. `SkillCard` лишається для друку (`dm/print/skills`) і `SYSTEM_UI_KIT`; для списку додається `SkillRow`. Спільна оболонка `CatalogShell` замінює дублювання між `UnitCatalog` і `SpellCatalog`; їх міграція на неї не входить у цей обсяг (лише зафіксувати як борг).

## Дизайн
Каталог `components/common/catalog/` (шар `common`, без доменних типів і без імпортів `systems/*`):
- `CatalogShell`: `HudPage` + `HudPageHeader` + `CatalogBanner` + `CatalogToolbar` + опційний `GroupRail`, дітям віддає список.
- `CatalogBanner`: `{stats: {icon, value, label}[], art?: ReactNode}`. Без `art` показує тонкий градієнт. Значення обчислює сторінка з уже завантаженого списку (нових запитів немає).
- `CatalogRow`: `{icon, title, eyebrow?, description?, chips?, aside?, onEdit, menu?}`.
- `FlowChips`: `{lines}` з `lib/utils/abilities/summary.ts`.
- `LevelTrack`: `{levels: {key, label}[]}`.
Доменні рядки (`SkillRow`, `CareerRow`, `ClassRow`, `RaceRow`, `BackgroundRow`, `FeatRow`) лишаються поряд з доменом і складають `CatalogRow`.

Edit-сторінки: `HudFormPage` + `HudTabs`/`HudSection` + `EntityPreviewCard` як живе прев’ю, за зразком `UnitFormPage` / `components/spells/form/`.

## Хвилі
0. Оболонка + скіли (перший споживач).
1. main-skills + edit скілів.
2. Карʼєри, класи, раси (listing + edit).
3. Бекграунди, feats (listing + edit).
4. Артефакти і школи магії (`dm/artifacts`, `dm/spell-groups`) — той самий стек (`CatalogShell`, банер, орнаментні рядки, табличка групи).

Кожна хвиля в окремому сеансі, завершується live-перевіркою на `next start`.

## Обмеження
- Шари й ESLint: `ui-layers/zone`, заборона `@/lib/api/*` і `fetch` у компонентах; `pnpm cycles`.
- i18n: нові тексти в `messages/{uk,en}/*.json`, кирилиця в коді заборонена.
- Теми `tavern` і `parchment`, mobile (рейл → `SelectField`), шрифти не менше 12px.
- Egress: дельти, нових polling немає.
- Карʼєри без іконки: слот з fallback-літерою до окремої роботи над іконками.

## Тести
- Компоненти оболонки: рендер зі stats/без `art`, порожній стан, пошук.
- Рядки доменів: що показують `FlowChips` / `LevelTrack` для типових даних.
- Існуючі тести доменів лишаються зеленими; виправляємо їх лише там, де змінилась розмітка.
- Рівень «повний `test:run`» один раз перед merge.

## Відкриті питання
- Де форма бекграунда (не знайдено агентом).
- Чи показувати рейл категорій для рас, класів і feats (у референсі рейл є лише для скілів).
- Чи даємо банеру статистику для всіх шести доменів, чи лише для скілів і карʼєр (як у референсі).

## Відхилення, знайдені під час хвилі 0

- `FlowChips` не створюємо: `AbilityFlowList` (`components/abilities/flow`) уже малює чіпи WHEN/IF/THEN/LIMIT, а `common` не імпортує `abilities`; доменний рядок передає його слотом `details`.
- `LevelTrack` переїздить у хвилю 2 (перший споживач — карʼєри).
- `SkillCard` не переписуємо: його використовують сторінка друку (`printMode`) і кіт систем (`SYSTEM_UI_KIT`); меню винесено в `SkillMenu`, а `SkillRow` додано до кіта.

## Банери і табличка групи
- Банери: `public/catalog/{skills,careers,backgrounds,races,feats,classes}-banner.webp` (2400x1030, webp, згенеровано в Gemini); для артефактів і шкіл магії банери ще не згенеровано. Підключаються через `CatalogShell.banner.art`.
- Табличка групи (`GroupAccordionItem`): орнаментна рамка, медальйон із літерою/іконкою, назва `hud-sc` 2xl, лічильники скілів і ефектів, коло-шеврон, золотий розділювач із ромбом над вмістом, підсвітка кольором групи.
