# Handoff: Rule Builder, фаза 2b: візуальна відповідність референсам

Нова сесія, `/model sonnet`, пиши українською. Worktree `/Users/silentfox/Work/dnd-tracker-rule-builder`, гілка `feat/rule-builder` (HEAD `6346212ac`). Основну папку не чіпати. Дозволено комітити в гілку; заборонено `git push` і підйом i18n-бюджетів. Затверджений план: `/Users/silentfox/.claude/plans/dm-rules-squishy-quokka.md`.

**Референси (дивись усі три уважно, власні скріншоти порівнюй 1:1):**
- `/Users/silentfox/Downloads/CritNest Dark Fantasy Rules Dashboard.png` (4 екрани: дашборд, Combat details, Combat з tabs і Effects, unsaved-changes + Preview)
- `/Users/silentfox/Downloads/CritNest Fantasy Rules Editor.png` (редактор: ліва навігація, арт, рядки правил, Live Preview)
- порівняння користувача: `/Users/silentfox/Desktop/Screenshot 2026-12-10 at 14.45.01.png`, `…14.45.10.png`

## Що вже є (не переписувати)
Логіка готова й покрита тестами: `lib/utils/rules/{groups,section-groups,search-index,group-view}.ts`; `components/rules/builder/` (`RulesBuilder` + `builder-context` з єдиною чернеткою в layout, `RulesDashboard`, `GroupCard`, `RuleGroupPage`, `SubgroupPanel`, `DependencyNotes`, `RulesSaveBar`, `RuleGroupArt`); сторінки `app/(app)/campaigns/[id]/dm/rules/{page,[group]/page}.tsx` з редіректом старого `?section=`/`?tab=`; арт у `public/rules/groups/<id>[-banner].webp`. Тут треба міняти **розмітку/стилі**, а не модель.

## Розбіжності з референсом (треба виправити)
**Дашборд**
1. Заголовок «Campaign Rules» + підзаголовок стоять прямо на фоні сторінки, **без панелі**; праворуч у тому ж рядку пошук «Search rules…» і випадайка **Presets** (каркас, можна disabled-меню). Чіпи системи (HoMM, Artifact sets…) прибрати з шапки або перенести в окремий рядок нижче.
2. Картка: **ліворуч рамкований квадратний арт (≈100px, золота тонка рамка)**, праворуч назва, 2-рядковий опис, праворуч унизу пілюля «N rules» + `›`. Тло картки темне з тонкою золотою рамкою. Зараз арт на всю картку з текстом поверх: так не треба.
3. «Advanced Options»: вузький рядок на всю ширину, іконка шестерні, назва, підзаголовок, `›` праворуч, **без арту**.
4. Описи груп (зараз склеєні назви підрозділів): у референсі це речення («Initiative, attacks, critical hits and more.»). Потрібні 7 ключів `rules.groups.<id>Hint` в uk/en, але бюджети i18n не піднімати: спочатку знайти й видалити зайві ключі в `rules.json` (мертві ключі `page.*` вже прибрано), зміряти `lib/i18n/__tests__/scope-size.test.ts`.
5. **Широкі екрани:** зараз контейнер `max-w-[75rem]`. Референс розтягується; зробити `HudPage width="wide"` або власний max ≈ 1800px, колонки сітки: 1 / 2 (≥768) / 3 (≥1280). Перевірити 1440, 1920 і 2560.

**Сторінка групи (details), три колонки як у референсі**
1. Верх: breadcrumb «‹ Campaign Rules › Combat System», велика іконка + назва групи + підзаголовок, **без банера-стрічки**.
2. Ліво (≈14rem): меню підрозділів **з іконками**, активний пункт підсвічений золотим фоном/рамкою; знизу блок «Using Preset: Classic D&D [Change]» (каркас).
3. Центр: **вертикальний (портретний) рамкований арт** групи ліворуч від панелі (як у `…Editor.png`), поруч панель підрозділу: заголовок, master-toggle праворуч, рядки правил у рамках (іконка, назва, опис, перемикач справа), сегменти «Initiative Method / Roll Mode» замість голих чекбоксів (це фаза 3, але розкладку 2b закласти вже зараз).
4. Право (≈20rem): панель «Effects» / «Impact» (чекліст поточних ефектів) і блок «Preview as Player» (toggle, пергаментна картка), але Live Preview не в обсязі: лише каркас Effects/Impact з поточних значень.
5. **Save/Reset угорі справа в шапці сторінки** («Reset to Default» + золота «Save Changes»), а не плаваюча нижня панель. Коли є зміни, зверху смуга «⚠ You have unsaved changes — Discard / Save Changes», зліва блок «Changes Overview» з лічильником (дані вже є в `RulesSaveBar`).
6. Wide: ≥1280 три колонки, 1024–1279 дві (праву панель під центр), <1024 стек з меню-списком.
7. Рамки/ornate: переюзати `components/common/entity/OrnateCorners`; кольори тільки з токенів, золото лише за змістом, без суцільних фонів (memory «premium design»).

## Порядок
1. `/clear` не потрібен: новий чат; прочитай план, цей файл, три референси; перегляди `components/hud/page/*`, `OrnateCorners`, `HudSegmented`, `components/ui/switch-field`.
2. Brainstorm-коротко → зафіксуй розкладку (ASCII) у цьому файлі → реалізація дашборда, потім details.
3. Для кожного блоку: скріншот живого стенду поруч з референсом, коригувати, поки не збігається.
4. Тести: `pnpm test:related …`, оновити `components/rules/builder/__tests__`, `pnpm exec eslint --fix` по папках, `pnpm cycles`, `pnpm exec tsc --noEmit` з `NODE_OPTIONS=--max-old-space-size=8192`; один повний `pnpm test:run` перед завершенням (відомо: `[id]/battles` uk падає й на main).
5. Живий прогін Sonnet-субагентом (див. нижче), коміт, звіт, пропозиція фази 3.

## Стенд
- Dev-сервер уже запущено в цьому worktree: `http://localhost:3000` (`next dev -p 3000`, `RATE_LIMIT_ALLOW_MEMORY=1`, `.env.local` скопійовано з основної папки, БД `prodcopy` на 54322). Якщо впав, піднімай так само з `NODE_OPTIONS=--max-old-space-size=8192`; `pnpm build:local` теж потребує цього heap.
- Chrome-розширення вже залогінене. Кампанія для перевірки: `cmuylhk0c0001ia06lg5eommv` (HOMM5): `/campaigns/cmuylhk0c0001ia06lg5eommv/dm/rules` і `/dm/rules/combat`.
- Ролі в prodcopy: DM усіх кампаній `aspizhav@gmail.com`, `viksam8000` лише гравець у HOMM5; перевірка «гравець не бачить» потребує окремого входу користувача.

## Відкриті пункти фази 2
- Живий прогін: група → зміна → Save → перезавантаження; пошук; залежності (світ → «Out of combat»); гравець не бачить; немає сирих i18n-ключів.
- Старий `RulesBook` ще в коді (не підключений до маршруту); видалити у фазі 3, коли редактори підрозділів переїдуть.
- Пресети (дашборд і блок «Using Preset»): фаза 3.

## Зафіксована розкладка (2b)

Дашборд (`HudPage width="wide"`, max ≈ 112rem):
```
Campaign Rules                                  [🔍 Search rules…] [Presets ▾(disabled)]
Configure the core mechanics of your campaign.
[⚠ Unsaved changes: N ........................ Discard | Save Changes]   (лише коли є зміни)
┌[art 6rem]┐ Combat              ┌[art]┐ Health & Survival   ┌[art]┐ Dice & Checks
│  framed  │ Initiative, attacks │     │ …                   │     │ …
└──────────┘        (8 rules) ›  └─────┘          (6 rules) › └─────┘        (7 rules) ›
… 1 / 2 (md) / 3 (xl) колонки
[⚙] Advanced · hint ......................................................... ›
```
Сторінка групи:
```
‹ Campaign Rules › Combat
[⚔] Combat                                   ⚠ Unsaved: N  [↺ Discard] [💾 Save Changes]
    Initiative, attacks, critical hits…
┌menu 14rem┐ ┌portrait art (xl+)┐┌ panel: sections (RulesSection у рамці) ┐ ┌Effects 20rem┐
│ ◆ Crits  │ │                  ││ title / desc                           │ │ ✓ item      │
│   Init.  │ │                  ││ [rows in frames]                       │ │ – item      │
│ Rule sys │ └──────────────────┘└────────────────────────────────────────┘ └─────────────┘
│ Changes  │   ≥1280: 3 колонки; 1024–1279: Effects під центром; <1024: стек (меню-список)
└──────────┘
```
Рішення: «Reset to Default» → «Discard» (дефолтів у моделі немає, `rules.reset` скидає чернетку); «Using Preset» → «Rule system: <назва> [Change]» (посилання на advanced?section=system), пресети у фазі 3; «Preview as Player»/Live Preview не робимо.

## Підсумок 2b (2026-12-10)
Зроблено:
- Дашборд: шапка без панелі + пошук + Presets (disabled); картки з артом, що розчиняється праворуч, орнаментальна рамка `hud-frame` (золоті кутики, `components/hud/hud.css`); Advanced — вузький рядок; підказки груп `groups.<id>Hint`.
- Сторінка групи: без арту (на прохання власника); 3 колонки (меню з іконками / панель / Effects), Save+Discard у шапці, статус незбережених змін, Changes Overview і картка «Rule system» у лівій колонці.
- Панель: `NumberField` став рядком «назва+пояснення | поле»; підказки перемикачів у самому рядку; scoped CSS `.rules-panel` (serif замість small caps, більші шрифти, перемикачі праворуч, роздільники для обгорнутих стеків); ефекти критів — картки з описами й лічильником; ініціатива — сегменти; модулі системи — сітка карток.
- i18n: ключі конструктора (`page`, `groups`, `builder`) винесено з `rules` у новий namespace `rulesBuilder` (лише `[id]/dm/rules`); бюджети `[id]` 30.2, `[id]/character` 68.8, `[id]/dm/rules` 44.6 знижено.
- Фон додатку: `public/bg/citadel-{1672,960}.webp` (лендинг лишився на vey-strait).
- Дашборд кампанії: `hud-frame` на всіх плитках; квести (арт, опис, ромби прогресу, кнопка журналу) і «остання сцена» (арт, мета-рядок) — `HudTileArt`.
- Скелетони: fallback системного гейта DM-маршрутів тепер скелетон маршруту (`dm-path-skeleton.tsx`), скелетони правил вирівняні під реальну шапку (зсув лише від анімації появи).

Відкрито:
- Живий прогін субагентом: Save → reload, пошук, залежності, гравець не бачить, сирі ключі.
- Фаза 3: пресети, master-toggle секцій, сегменти замість чекбоксів у решті редакторів, видалення `RulesBook`/`RulesSide`/`RulesRail`/`RulesForm`.
- `docs/architecture/*` про конструктор і `docs/STATUS.md` — наприкінці гілки.
