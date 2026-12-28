R = /Users/silentfox/Work/dnd-tracker. C = /campaigns/{id}. Roles: D = DM, P = player, B = both. Shot = needs a screenshot.

## 0. "Довідник" / player reference page
- No such page exists. There is no route or component for it: `app/(app)/**` has no reference or info route. `messages/*/dashboard.json` `info.title` and the breadcrumb segment `info` ("Довідник") are unused leftovers.
- The article `player-reference` is at R/lib/onboarding/help/player.ts:102, with text at R/messages/uk/help.json:771 (and en). It describes a page that does not exist.
- The only place that links to it is the `/help` index, R/app/(app)/help/page.tsx, which lists every `HELP_ARTICLES` entry under "Для гравців". This makes `/help/player-reference` reachable. No hint, checklist, what's-new href or other article points to it.
- R/messages/uk/whatsNew.json:348 (history entry `2026-11-26-codex`) mentions "довідник /info". It is older than the 15 newest entries shown.

## 1. Content libraries

### Where they sit
Side rail, defined in R/lib/utils/campaigns/rail-model.ts and R/lib/constants/campaign/dashboard.ts. Dashboard tiles also lead there. Rail anchor: `rail.libraries`.
- "Персонаж / Character" flyout: Раси, Класи, Передісторії, Кар'єри, Риси.
- "Предмети й магія / Items & magic" flyout: Заклинання, Артефакти, Скіли, Дерева прокачки, Школи магії.
- Separate entries: Юніти, Правила, compendium.
- Players get read-only Заклинання, Юніти, Раси, Риси (`PLAYER_LIBRARY_KEYS`).
- Availability:
  - Класи, Передісторії, Риси need classes enabled.
  - Скіли and Дерева прокачки are hidden when classes are enabled and need module `skilltrees` (HoMM preset).
  - Кар'єри need `wfrpcareers`.
  - Artifact sets need `artifactsets`.
- Templates show the content libraries only.

### `dm/system/[section]` contributions

| Module | Sections |
|---|---|
| d20 (base of dnd5e and homm) | `classes`, `backgrounds` |
| skilltrees | `skills` (new, edit, print), `main-skills` (subpage), `skill-trees` |
| artifactsets | `artifact-sets` |
| wfrpcareers | `careers` |
| wfrp, wfrpmagic, wfrpcreation, wfrpcorruption, wfrpdowntime, wfrppsychology | no library section of their own; they add fields or tabs (noted below) |
| deathsaves, heroscaling, inspiration, lair, offhand, dnd5e, homm | no sections |

### Shared transfer buttons (R/components/content-import/shared/ContentTransferButtons.tsx)
- "Імпорт / Import": wizard with steps file, columns, preview, result.
- "Експорт CSV / Export CSV".
- "JSON-компендіум і звіти / JSON compendium and reports": only when the system reads compendiums.
- "Копіювати в кампанії… / Copy to campaigns…": pick, preview, result. Shown only if the DM has another campaign.
- "All transfer" below means these.
- Present on: races, classes, backgrounds, feats, spells, spell groups, units, artifacts, artifact sets, skills, main skills, careers.

### Races (`C/dm/races`; R/components/races/RaceRow.tsx)
- **Row:** medallion icon, name, creature type above the name, passive description. Pills: "Скілів: N / Skills", "Відключені: N / Disabled", one pill per modified ability (abbreviation). Delete menu, edit button.
- **List:** banner "Раси / Риси / Типи"; search "Пошук рас"; side rail grouped by "Тип істоти / Creature type" (+ "Без типу"); "Створити расу"; all transfer. No bulk delete.
- **Create dialog:** same tabs as edit, without Choices.
- **Edit `/races/{id}`** (R/components/races/useRaceFormTabs.tsx), with preview card:
  - "Основне": назва, іконка (URL), колір, "Опис пасивної здібності". wfrpcreation adds a species profile editor (tables, appearance, talent choices).
  - "Характеристики / Stats" (d20): per-ability checkboxes "Дати + (бонус)", "Зробити невід'ємним", "Завжди 0"; "Прокачка магічних слотів" (level / max slots).
  - "Здібності / Abilities": shared ability editor.
  - "Вибори й лінії / Choices and lineages" (d20).

### Classes (`C/dm/system/classes`; R/systems/d20/ui/content/classes/)
- **Row:** icon, name, caster type ("Не заклинач / Повний / Половинний / Третина / Пакт"), hit die `dN`, subclass count, each subclass with icon and name. Delete, edit.
- **List:** banner "Класи / Підкласи / Риси"; search; rail "Заклинання / Spellcasting"; "Новий клас"; all transfer.
- **Edit** (ClassForm.tsx), with preview side:
  - "Основне": sections Основне (назва, іконка, колір, кістка хітів), Володіння (рятівні кидки, броня, зброя, інструменти, половинне володіння, кількість і перелік навичок), Чаклунство (тип заклинача, характеристика, список заклинань).
  - "Карта / Map": level progression map.
  - "Таблиця класу / Class table": custom columns.
  - "Вміння за рівнями / Features by level".
  - "Підкласи / Subclasses".

### Backgrounds (`C/dm/system/backgrounds`; R/systems/d20/ui/content/backgrounds/)
- **Row:** icon, name, description, choice pills "{label} ×N". Delete, edit.
- **List:** banner "Передісторії / Вибори / Надані навички"; search; "Нова передісторія"; all transfer. No rail.
- **Edit**, with preview:
  - "Основне": sections Основне (назва, іконка, опис), Володіння та походження (володіння навичками, "Риса походження"), Спорядження ("Стартове спорядження та гроші").
  - "Вибори / Choices".

### Feats (`C/dm/feats`; R/components/feats/FeatRow.tsx)
- **Row:** icon, name, type ("Походження / Загальна / Стиль бою / Епічний дар"), description. Pills "Рівень N+", "Повторювана", choice pills. Delete, edit.
- **List:** banner "Риси / Типи / Повторювані"; search; type rail; "Нова риса"; all transfer.
- **Edit** (FeatForm.tsx), with preview:
  - "Основне": назва, іконка, тип; передумови (мінімальний рівень, "Будь-яка з характеристик не нижче", інші передумови текстом, повторювана); опис. In advancement systems, "Вартість у досвіді (за ранг)" and "Макс. ранг" replace type and level/ability prerequisites.
  - "Здібності".
  - "Вибори" (d20).

### Careers (`C/dm/system/careers`; R/systems/wfrpcareers/ui/dm/CareerRow.tsx)
- **Row:** icon, name, class, track of 4 tier names; delete; "Редагувати", or "Відкрити" when read-only.
- **List:** banner "Кар'єри / Рівні / Класи"; search; class rail; "Нова кар'єра"; all transfer.
- **Edit** (CareerForm.tsx), with preview:
  - "Основне": назва, клас, іконка (the icon field was not confirmed).
  - One tab per "Рівень 1–4": назва рівня, статус; "Характеристики"; "Навички й таланти"; "Спорядження".

### Spells (`C/dm/spells`; R/components/spells/list/card/SpellCard.tsx)
- **Card header:** portrait or school icon, hex badge with level, school or level line, name, pills "Концентрація" and "Ритуал".
- **Card stats:** Час, Дистанція, Шкода, Тривалість, Компоненти.
- **Card body:** material line, short description, school chip, target-type chip (На себе, Союзник, Ворог, Область …), dice count, saving-throw ability, class chips.
- **Card menu:** Редагувати, Копіювати ID, Перемістити в групу, Видалити з групи.
- **Grouping:** school, then level. Side rail with level children; top chips by class/list tag (anchor `libraries.filters`); search (`libraries.search`).
- **Group menu:** rename, remove all from group.
- **Level:** bulk delete of the level.
- **Page actions:** all transfer, create school, "+ Створити заклинання", "Версія для друку" (`libraries.print`), delete all.
- **Other anchors:** `libraries.group`, `libraries.level`, `libraries.card`.
- **Print** `C/dm/print/spells`: by school and level, button "Друкувати".
- **Read page `/spells/{id}`** (R/components/spells/page/):
  - level, concentration and ritual flags, stats, materials, tags, description;
  - "На вищих рівнях" table, "Механіка заклинання" flow, "Класи", "Знають" (units);
  - lore, facts, gallery, tags;
  - edit, copy ID, print.
- **Editor tabs** (R/components/spells/form/forms/SpellFormBody.tsx):
  - "Основне": execution mode (auto/manual), назва, рівень, вартість, школа, reaction trigger.
  - "Сила / Power": dice, die size, targets, shape, size, range, max targets, side, hazard zone, check/save, half on miss, exploding or fixed dice, damage bonus, lists, upcast dice/targets.
  - "Ефекти": effect list from a recipe or empty; hidden for utility spells.
  - "Механіка": description, components and ingredients, concentration, ritual, stacking, race modifiers.
  - "Анімація": animation and "Як це виглядає".
  - "Стихія". "Аура". "Додатково": image link. "Лор": lore, facts, gallery.
  - wfrpmagic adds magic fields (channelling, casting test).

### Spell schools (`C/dm/spell-groups`; SpellGroupRow.tsx)
- **Row:** glyph (color and icon), name, edit. No delete on the row.
- **List:** banner "Школи / З іконкою / З кольором"; search; all transfer; create.
- **Edit:** назва, колір, іконка (fixed set), preview. No tabs.

### Units / NPC (`C/dm/units`; R/components/units/list/card/UnitCard.tsx)
- **Card header:** portrait with CR hex, level, creature type, size, name, drag handle.
- **Card body:**
  - attack rows;
  - facts "Імунітети", "Мультиатака ×N", "Легендарні дії";
  - trait rows;
  - stat box: HP, КЗ, Ініціатива, Швидкість, extra movement, CR, XP, Сприйняття, ability scores, primary attack (to hit, damage, type);
  - "Магія" block: ability, DC, attack, spells by level.
- **Menu:** Відкрити, Редагувати, Видалити.
- **Grouping:** by race, with a rail. Drag a card onto a race; edit group button. Race chips filter; search.
- **Actions:** all transfer, "+ Раса", "+ Створити юніта", delete all.
- **Read page `/units/{id}`:** portrait, tags (Легендарний, Заклинач, Мультиатака), КЗ/Здоров'я/Швидкість, abilities, facts (saves, senses, languages, telepathy, movement, immunities, challenge, XP), traits, actions, legendary actions, magic, "Історія / Факти / Галерея / Теги".
- **Editor** (R/components/units/form/UnitFormFields.tsx):
  - "Основне": назва, раса, рівень, AC, max HP, швидкість, ініціатива, бонус майстерності, мін./макс. цілей, розмір на сітці (1×1 to 4×4), аватар.
  - "Бій": system stats (abilities, saves; WFRP characteristics), імунітети, шкали start values; with CR, statblock combat fields and "Легендарний опір у лігві" (lair).
  - "Дії": attacks (назва, вид, кубики, тип шкоди, дальність, примітка, ціль/AOE, бонус, гарантована шкода, макс. цілей).
  - "Риси": ability editor.
  - "Магія", or "Заклинання" for a statblock with CR: block ability, DC, attack bonus, spells with usage (at will, per battle, recharge), cast level.
  - "Лор": тип істоти, розмір, світогляд, мови, телепатія, senses, passive perception; lore, facts, gallery. Lore is available after the first save.

### Artifacts (`C/dm/artifacts`; R/components/artifacts/ArtifactRow.tsx)
- **Row:** icon, set name "Сет: …", name, description. Pills: rarity (Звичайний to Легендарний), "Властивість" or "Спорядження". Slot selector, editable inline. Ability summary lines. Delete, edit.
- **Grouping:** set panels (with `artifactsets`), then "Артефакти без сету" accordion by slot (Зброя, Дальнобійна зброя, Щит, Плащ, Кільце, Шолом, Амулет, Броня, Черевики, Артефакт).
- **Page:** banner "Артефакти / Сети / Задіяні слоти"; search; all transfer; delete all; "Сети артефактів"; "+ Створити артефакт".
- **Editor** (R/components/artifacts/form/ArtifactForm.tsx), with preview:
  - "Основне": назва, рідкість, слот, сет, опис, іконка URL.
  - "Зброя": damage dice, damage type, range, properties, attack type, weapon traits, attack and damage bonus, min/max targets.
  - "Броня": category, base AC, dex cap, strength requirement, stealth disadvantage.
  - "Предмет": gear toggle; property (applies to, attack type, bases, name template); parameter and spells; attunement; charges and recharge; consumable. The casting, attunement, charges and consumable fields need rules "Предмети" enabled.
  - "Характеристики": WFRP stats (qualities, flaws, armour).
  - "Здібності".

### Artifact sets (`C/dm/system/artifact-sets`; R/systems/artifactsets/ui/content/ArtifactSetCard.tsx)
- **Card:** icon, name, "Частин: N", description, "Ефект сету", member names or compact member cards, edit.
- **List:** search, "+ Новий сет", "До артефактів", all transfer.
- **Editor tabs:**
  - basic: назва, опис, іконка для бою, назва та опис бонусу;
  - "Артефакти": member picker;
  - abilities: set bonus.

### Skills (`C/dm/system/skills`; R/systems/skilltrees/ui/content/skills/list/)
- **Row/card:** icon, name, description, ability summary, "Покращення спела: X".
- **Menu:** choose main skill, copy/duplicate, delete.
- **Page:** banner "Скілів / Категорій / Ефектів"; search; category rail; all transfer; "+ Основний навик"; "+ Створити скіл"; "Версія для друку" (`C/dm/print/skills`); delete all.
- **Editor tabs:**
  - "Основне": назва, опис, іконка URL, основний навик;
  - "Заклинання": related spell, granted spell, spell upgrade;
  - "Здібності".

### Main skills (`C/dm/system/main-skills`)
- **Card:** color dot, name, ID, segment color, icon; edit/delete.
- **Page:** search, create, all transfer.
- **Fields:** назва, колір сегменту, іконка, роль (Напад, Стрільба, Захист, Магія, Лідерство, Раса, Ультимат, Персональні), група заклинань.

### Skill trees (`C/dm/system/skill-trees`; R/systems/skilltrees/ui/content/skill-tree/)
- One editor per race, chosen from a race selector.
- Table of branches: tiers Основи, Просунутий, Експерт; outer, middle, inner slots; racial level 5/10/15; ultimate.
- Add, move and remove branch; slot picker; unsaved marker and save.
- "Імпорт JSON / Експорт JSON". No CSV transfer or copy.

### NPC heroes
`C/dm/npc-heroes` only redirects to `C/dm/characters?type=npc_hero` (article 17).

### Compendium (`C/dm/compendium`; R/components/content-import/compendium/CompendiumImport.tsx)
- D; 404 unless the system supports it (d20).
- Steps: file, categories, check, confirm, result; reports.
- Imported entries show source notes on detail pages.

## 2. Characters
No `data-tour` anchors exist on the sheet or the character pages.

| # / article | Feature | Role | Route / place | Main file | Anchor | Shot | Dependency |
|---|---|---|---|---|---|---|---|
| **13 Creating a hero** | No-character state: "Створити" and "Згенерувати" | P | `C/character` | R/components/characters/player-draft/NoCharacterState.tsx | – | n | generate needs system support |
| | Quiz "Створення героя": Швидко/Детально; steps Основа, Бій, Здібності, Навички, Вибори, Історія; portrait, name generator | B | `C/character/new`, `C/dm/characters/new?type=player\|npc_hero` | R/components/characters/quiz/CharacterQuizForm.tsx, R/systems/d20/ui/hero/quiz/ | – | y | AI portrait needs plan `aiImages` |
| | Score methods: standard array, point buy, 4d6 | B | in the quiz | (d20 quiz) | – | y | d20 |
| | WFRP creation (species, career, talents, story) | B | same routes | R/systems/wfrpcreation/ui/WfrpDraftForm.tsx | – | y | wfrpcreation |
| **14 Draft approval** | Regenerate, edit, "Відправити DM", "Відкликати" | P | `C/character/draft`, sheet banner | R/components/characters/player-draft/DraftBanner.tsx | – | y | – |
| | "Очікують схвалення"; "Схвалити" / "Повернути з коментарем" | D | `C/dm/characters`, sheet | R/components/characters/review/{PendingDraftsPanel,ReviewActions}.tsx | – | y | – |
| **15 Sheet: overview** | Portrait, level/XP, level-up badge, pending choices, key stats, ability strip | B | `C/character`, `C/dm/characters/{cid}` | R/components/character-profile/sheet/SheetLayout.tsx | – | y | – |
| | HP: Damage, Heal, Temp HP, breakdown | B | sheet header | sheet/SheetVitals.tsx | – | y | temp HP by system |
| | Tab "Навички": saves, skills, rolls | B | tab `stats` | sheet/SheetStatsPanel.tsx, R/systems/{d20,wfrp}/ui/StatsTab.tsx | – | y | system; WFRP corruption block |
| **16 Sheet tabs** | "Бій": attacks, defense, initiative, speed, targets, immunities, scales, state | B | tab `combat` | tabs/CombatTab.tsx | – | y | shown if there is content |
| | "Магія": DC, attack, slots, pact, mana, charges, prepared copies, "Книга заклинань", casting | B | tab `magic` | tabs/MagicTab.tsx; R/systems/wfrpmagic/ui/MagicTab.tsx | – | y | casters; payment rules |
| | "Інвентар": equipment slots, attunement, backpack, purse (витратити/отримати/задати), add/edit item, grant artifact, transfer/revoke/use, log | B (grant/revoke D) | tab `items` | inventory/InventoryTab.tsx, stash/ | – | y | system inventory; offhand; rules "Предмети"; sets |
| | "Риси" (path): class path or skill tree, feats, racial passive, active effects, charges | B | tab `skills` | tabs/SkillsTab.tsx | – | y | levels; d20 PathTab / skilltrees |
| | "Історія": goals, tokens, biography, chapters, "Нотатки" (owner) | B (tokens: D gives) | tab `story` | tabs/StoryTab.tsx | – | y | – |
| | "Розвиток": careers and XP advances | B (owner/D) | tab `advancement` | R/systems/wfrpcareers/ui/AdvancementTab.tsx | – | y | wfrpcareers |
| | "Простій": endeavour, ailments, last period | B (owner/D) | tab `downtime` | R/systems/wfrpdowntime/ui/DowntimeTab.tsx | – | y | wfrpdowntime |
| | "Журнал" | B | tab `log` | rest/CharacterLogTab.tsx | – | n | sheet has rest data |
| **17 DM's characters** | Tabs Усі/Гравці/NPC-герої, grid/list, search, create, delete all | D | `C/dm/characters` | R/app/(app)/campaigns/[id]/dm/characters/page-client.tsx | – | y | – |
| | Card: portrait, race, subrace, class, "Гравець/NPC герой", "Рівень доступний", player name, inspiration mark, chips Рів/HP/AC/Ініц, "Загинув"; menu edit, level up, delete | D | same | R/components/characters/list/DmCharacterCard.tsx | – | y | level up hidden for class-based heroes |
| | Player requests panel | D | same page | R/components/campaigns/dm-requests/DmRequestsPanel.tsx (content not read) | – | n | – |
| **18 Editing a hero** | "Редагувати" tabs: Основне, Бій, Шлях, Розвиток, Вибори, Магія, Речі, Історія; delete hero | D | sheet top bar | character-profile/ProfileEditor.tsx | – | y | tabs by system |
| **19 Level and choices** | Level-up button, pending choices badge, choices section, new spell picks, level-up overlay | B | sheet | R/systems/d20/ui/hero/{level-up,choices,path}/; R/systems/skilltrees/ui/progression/LevelUpOverlay.tsx | – | y | d20 / skilltrees; flow not read in detail |
| **20 Rest, XP, resources** | "Відпочинок" (короткий/довгий), "Завершити відпочинок", "Нова сесія", "Досвід" (split, note), downtime period, game clock | D | `C/dm/characters` header | R/components/characters/rest/PartyRestActions.tsx, campaigns/clock/GameClockControl.tsx | – | y | rules "Поза боєм" (persistResources, xp) |
| | "Ресурси": HP, temp, exhaustion, charges, mana, dead/revive, sin/fortune/fate, scales | D | sheet header | rest/{DmRestActions,ResourcesDialog}.tsx | – | y | system |
| | Hit dice, arcane recovery, exhaustion | B | sheet | R/systems/d20/ui/rest/ | – | y | d20 |
| | Corruption grant/undo, psychology, inspiration | D/B | sheet, battle | R/systems/{wfrpcorruption,wfrppsychology,inspiration}/ui/ | – | y | module |

## 3. Rules

| # / article | Feature | Role | Route / place | Main file | Anchor | Shot | Dependency |
|---|---|---|---|---|---|---|---|
| **21 Campaign rules** | Group cards, search "Пошук правил…", current system with change link, save/reset, changed marks | D | `C/dm/rules`, `/rules/{group}` | R/components/rules/builder/{RulesDashboard,RuleGroupPage}.tsx | – | y | groups with no sections are hidden |
| | "Історія правил": view and restore a version | D | dashboard header | R/components/rules/history/RulesHistoryDialog.tsx | – | y | – |
| | "Очима гравця", battle interface link; "Пресети" button is disabled (do not document) | D | header | RulesDashboard.tsx | – | n | – |
| **22 Rule groups** | Бій: Критичні удари, Ініціатива, Концентрація, Дії 5e | D | `/rules/combat` | R/systems/d20/ui/rules/ | – | n | d20 |
| | Здоров'я і виживання: Стани 5e (and custom ones), death saves | D | `/rules/survival` | same; R/systems/deathsaves/ui/rules/DeathSavesSection.tsx | – | n | d20, deathsaves |
| | Кубики і перевірки: Формули, Рятівні кидки | D | `/rules/checks` | d20 rules | – | n | d20 |
| | Магія і здібності: Інгредієнти, "Чим платять за закляття" | D | `/rules/magic` | R/components/rules/sections/, rules/magic/ | – | y | core |
| | Герої і прогрес: Класи, Предмети, hero scaling, Просування | D | `/rules/heroes` | sections/ItemsSection.tsx | – | n | d20, heroscaling, wfrpcareers |
| | Світ і відпочинок: Поза боєм, Зустрічі, Редакція, Таблиці | D | `/rules/world` | sections/{OutOfCombat,Encounters}Section.tsx; R/systems/wfrp/ui/rules/ | – | n | core, wfrp |
| | Додатково: Система правил, Базові атаки | D | `/rules/advanced` | sections/{System,DefaultAttacks}Section.tsx | – | n | core |
| **23 Mechanics and scales** | Own and ready mechanics with preview; scales with thresholds, recovery, preview | D | `/rules/mechanics` (tabs Механіки/Шкали) | R/components/rules/{mechanics,scales}/ | – | y | core |
| **24 Sharing and describing** | "Обмін": Зберегти у файл / З файлу / З моєї кампанії; "Описати словами" | D | mechanics page | R/components/rules/share/ | – | y | "describe" probably needs an AI key (not confirmed) |
| **25 Player rule book** | "Правила столу": Зміст; Система, Механіки, Шкали, Стани, Основні числа, Магія | B | `C/rules`, rail | R/components/rule-book/RuleBook.tsx | – | y | hidden sections excluded (e.g. Таблиці) |
| **26 Rule systems and modules** | Presets dnd5e and homm, WFRP base; module wizard, locks | D | new campaign (template), `/rules/advanced`, Модулі | R/components/rules/system/{ModuleStep,ModuleWizard,SummaryStep}.tsx | – | y | existing help article `dm-rule-systems` |

## 4. Campaign and account

| # / article | Feature | Role | Route / place | Main file | Anchor | Shot | Dependency |
|---|---|---|---|---|---|---|---|
| **27 Campaign list and creation** | "Мої кампанії": cards (level, players, code, delete), "Мої шаблони", demo card | B | `/campaigns` | R/app/(app)/campaigns/page.tsx | – | n | plan campaign limit |
| | New campaign: назва, опис, template picker (Офіційні / Комюніті "Скоро буде" / Мої, import file, none, language) | D | `/campaigns/new` | R/components/campaigns/NewCampaignForm.tsx, templates/TemplatePicker.tsx | – | y | plan limit |
| **28 Invites and members** | "Приєднатися до кампанії" by code | P | `/campaigns` header | R/components/campaigns/join/JoinCampaignDialog.tsx | – | n | – |
| | Invite link, preview and join | P | `/join/{code}` | join/JoinByLinkPanel.tsx | – | n | player limit per plan |
| | Members: copy link, make/remove DM, remove; code copy/renew | D (list B) | `C`, "Учасники" | members/CampaignMembersList.tsx | `dashboard.members` | y | – |
| **29 Dashboard** | DM: hero buttons (battle, world, scenario), game session, summary, party, prep, recent session, quests, world preview, section tiles, checklist | D | `C` | R/components/campaigns/dashboard/DashboardGrid.tsx | `dashboard.header/hero/summary/party/dm-prep/recent-session/quests/world-map/sections` | y | templates differ |
| | Player: hero card (pending/returned/new level/"До бою"), create hero, call button, world map, quests | P | `C` | dashboard/{PlayerHeroSection,PlayerSideColumn}.tsx | `dashboard.hero` | y | call needs plan |
| | Side rail and mobile bottom bar | B | every campaign page | R/components/layout/CampaignRailFrame.tsx | `rail.*` | y | role and system |
| **30 Settings and templates** | Обкладинка, назва, опис; макс. рівень, player editing, crit choice by DM, acquaintances, map library, active; danger zone | D | gear on the dashboard header | R/components/campaigns/settings/CampaignSettingsDialog.tsx | – | y | – |
| | Save as template, export JSON, sources and licenses, publish template, "Оновлення з джерела/шаблону" | D | same dialog; template notice | templates/{SaveAsTemplateDialog,PublishTemplateButton,SourceSyncDialog}.tsx | – | y | publish needs plan `templatePublish` |
| **31 Demo and onboarding** | "Демо-пригода", "Огляд демо" tours (7), sandbox banner, reset | B | `/demo` (R/app/(app)/demo/route.ts) | R/components/onboarding/DemoTourMenu.tsx, campaigns/demo/DemoBanner.tsx | `dashboard.tours`, `demo.reset` | y | AI hidden in demo |
| | First-steps checklists, hints, "Довідка" `/help`, restore checklists | B | dashboard, profile menu | R/components/onboarding/ | – | n | – |
| **32 Header tools** | "До бою", "Показ", "Що нового", "Сповіщення" (live now, events, mark all), abbreviations, profile avatar | B | top bar | R/components/layout/header/HeaderActions.tsx, notifications/ | `show.header` | y | join/show only when live |
| | Player view toggle (DM previews the player screen) | D | battle (screen corner, settings, result) and show tool strip | R/components/common/shell/PlayerViewToggle.tsx | – | y | – |
| **33 Profile** | Avatar, stats, "Мої кампанії", "Мої герої", switch account, sign out, delete account | B | `/profile` | R/components/profile/ | – | n | – |
| **34 Settings** | Menu: Вигляд і мова, Кубики, Пароль, AI-ключі, Підписка, Бібліотека звуків, Довідка, Зворотний зв'язок | B | account sidebar (chips on mobile), rail "Налаштування" | R/components/layout/account/profile-menu.ts | – | y | sound library only for DMs |
| | Language; theme Таверна/Пергамент; time zone | B | `/settings/preferences` | R/app/(app)/settings/preferences/page-client.tsx | – | n | – |
| | Dice: preset, colors, material, own image, reset | B | `/settings/dice` | R/app/(app)/settings/dice/ | – | y | presets free; the rest needs `customDice` |
| | Password set/change (plus sign-in, sign-up, forgot, reset) | B | `/settings/password` | R/app/(app)/settings/password/ | – | n | – |
| | AI keys per provider and default model | B | `/settings/ai` | R/app/(app)/settings/ai/page-client.tsx | – | n | shows "not configured" if AI is off |
| | Sound library: upload, record, link, presets | D | `/library/sounds` | R/app/(app)/library/sounds/page-client.tsx | – | n | – |
| **35 Plans and feedback** | Free/Hero/Legend, month/year, trial, portal, comparison. Perks: campaigns, players, storage, dice, AI images, MCP tokens, template publishing, voice, cameras | B | `/settings/subscription` | R/components/billing/ | – | n | billing enabled |
| | Feedback: message and screenshots | B | `/feedback` | R/app/(app)/feedback/feedback-client.tsx | – | n | – |

## Article list
1 Races, 2 Classes, 3 Backgrounds, 4 Feats, 5 Careers, 6 Spells, 7 Schools, 8 Units, 9 Artifacts and sets, 10 Skills and main skills, 11 Skill trees, 12 Import/export/copy/compendium, then 13–35 above.

## Not confirmed or not read
- Labels inside the shared ability editor (Abilities/Traits tabs).
- Field-level detail of the WFRP unit, spell, artifact and species editors, and the unit group dialog.
- Quiz steps per system, level-up flow, DM requests panel content, AI provider card, password-related auth screens.
- Delete-all is confirmed only on spells, units, artifacts, skills and characters; none found on the other lists.
- Outside my area and not covered: battle, maps, world, scenario, graph, show, music, journal, acquaintances, call, AI assistant and `dm/ai`, `dm/interface`.
