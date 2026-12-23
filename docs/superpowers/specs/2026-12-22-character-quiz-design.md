# Квіз створення персонажа (DM і гравець, усі системи)

Дата: 2026-12-22. Гілка: `feat/character-quiz`.
Референси: `Dark Fantasy Character Creator UI.png`, `Dark Fantasy Combat Choices Interface.png` (у `~/Downloads`; картка героя в нас **праворуч**, не зліва).

## Мета й рамки

Замінити лист із 4 табами (`NewCharacterForm`, DM) і таби чернетки (`PlayerDraftForm`, гравець) одним квізом: нумеровані питання, плитки з портретами, жива картка героя, дашборд виборів. Каркас спільний для всіх систем, кожна система дає лише кроки й контент.

Рішення власника:
1. Один каркас для всіх систем (d20, HOMM, WFRP, майбутні); WFRP переїжджає на нього зі своєю логікою.
2. Квіз покриває все, що були таби (навички, вільні бали, спорядження, вибори).
3. Візуально ближче до референсу (орнаментні рамки, свічення вибраного, декоративний фон), а не стриманий HUD.
4. Крок «Історія» (біографія, цілі, аватар) — п'ятий крок; для WFRP це його квіз історії.
5. Не жорсткий wizard: степпер клікабельний, навігація не блокується; блокує лише «Створити».
6. Режими Quick (розумні дефолти, мінімум ручної роботи) та Advanced (усе, що було в табах, DM-поля).

Не входить: зміни серверних схем і контрактів (`POST …/characters`, `POST …/draft`, схвалення DM), нова модель героя, нові міграції.

7. Кожен екран квізу вміщається в один viewport без скролу (десктоп і планшет); завеликий крок ділиться на під-екрани по 1–3 питання, Continue/степпер ведуть по них. На телефоні (~390×800) скрол дозволено.

## Reuse

| Є | Використання |
|---|---|
| `useCharacterForm`, `usePlayerDraftForm`, `useWfrpDraftForm` | адаптери стану під квіз, нової моделі даних нема |
| `recommendedScores` / `rerecommendScores` / `withRecommendedScores` | розумні дефолти балів за класом |
| `AbilityScoresPicker`, `useAbilityMethod`, `useRollReveal` | питання «Характеристики», генератор, кидки |
| `useSkillLedger`, `useChoiceRefs`, `ChoicesState`, `CharacterChoicesTab` | навички «N з M», вибори, прогрес |
| `Choice.atCreation` / `kit` | стартове спорядження в Quick |
| `draft-tabs.ts` (`firstErrorTab`, `draftTabErrors`) | логіку переносимо на кроки: «Створити» веде до першого кроку з помилкою |
| `useDraftPortraits`, `…/draft/portraits`, `useDraftAi` | портрети рас, AI-аватар |
| `systemUiOf`, `statColumnsOf`, `SystemUi.DraftForm` | реєстр систем; `DraftForm` лишається для систем без квізу |
| `components/hud`, токени, `PrefetchedQuery` | рамки, степпер-чипи, префетч |
| `WfrpDraftForm`, `useStoryQuiz`, `systems/wfrp/rules/creation` | кроки й логіка WFRP |

Нове, бо аналога нема: оболонка квізу, примітиви питань, `HeroPreviewCard`, `DetailPanel`, контракт `creationQuiz`.

## Дизайн

### 1. Розкладка

Степпер зверху (клікабельний) і перемикач Quick/Advanced; центр = нумеровані питання або дашборд категорій з панеллю опису; праворуч липка картка героя; внизу Back, крапки прогресу, Continue / «Створити». Панель опису: праворуч від плиток на широкому екрані, нижня панель на вужчому, bottom sheet на телефоні. Картка героя на телефоні — липка смужка (портрет, ім'я, 6 характеристик) із розгортанням.

Примітиви в `components/quiz/`, без назв систем: `QuizShell`, `QuizStepper`, `QuizQuestion`, `NameQuestion` (з генератором), `TileQuestion` (портрет/іконка, галочка, ліміт «2/3», «Ще»), `SelectQuestion`, `AbilitiesQuestion`, `SkillsQuestion`, `ChoicesDashboard`, `DetailPanel`, `HeroPreviewCard`. Плитка = `{ id, label, image|icon, summary, detail }`; без картинки спершу пул портретів, далі іконка, далі запасна за типом.

### 2. Контракт і стан

Нове необов'язкове поле `SystemUi.creationQuiz?: QuizDef`; якщо нема, ядро будує типовий квіз зі `statColumnsOf(system)` (`lineage`, `classes`, `archetype`, alignments) так само, як нинішні форми ховають поля. Ядро не називає систем.

```ts
type QuizDef = { steps: QuizStep[]; preview: PreviewDef };
type QuizStep = { id: string; titleKey: string; questions: QuizQuestion[] };
type QuizQuestion = {
  id: string; titleKey: string; hintKey?: string;
  advanced?: boolean; dmOnly?: boolean; required?: boolean;
  kind: 'name'|'tiles'|'select'|'abilities'|'skills'|'choices'|'custom';
  source?: QuizSource; field?: string;
  Component?: ComponentType<QuizQuestionProps>;
};
```

Стан: один `useCharacterQuiz(def, mode, role)` над наявними хуками; віддає `{ values, setValue, progress, missingRequired, preview, submit }`. Quick/Advanced у `localStorage` (зручність, не стан героя). Дефолти не перезаписують ручні правки. `preview` — чиста функція від стану. Відправка: DM — `useCreateCharacter`; гравець — `POST …/draft` (`pending`, схвалює DM), фінальний екран пояснює очікування схвалення.

### 3. Кроки d20/HOMM

| Крок | Питання | Advanced / DM |
|---|---|---|
| Основи | ім'я + «Згенерувати», раса, клас, підклас (лише якщо рівень ≥ `DEFAULT_SUBCLASS_LEVEL`), бекграунд | DM: власний бекграунд, тип, власник |
| Бій | вибори класу/раси/бекграунду бойового характеру (стиль, володіння), системні бойові поля зі слота `Ui`, стартове спорядження | усі феати бою, ручні володіння |
| Здібності | характеристики (стандартний/point-buy/кидки), навички «N з M», заклинання | DM: вільні бали без валідації, рівні навичок 0/½/1/2, ledger |
| Вибір | дашборд категорій: навички, бекграунд, феат, спорядження, інші обов'язкові вибори; прогрес «N/M» | усі опційні вибори |
| Історія | аватар (пул, «Інший портрет», AI), біографія, цілі | — (необов'язковий, можна пропустити) |

Крок без питань для поточного героя ховається (напр. «Бій» без бойових виборів). У режимі класів і без нього питання фільтруються за `rules.classes.enabled` і stat-columns. «Створити» активна, коли `missingRequired` порожній; інакше веде до першого кроку з помилкою.

### 4. WFRP

`WfrpDraftForm` розкладається на `QuizDef` WFRP: вид → кар'єра → характеристики → таланти → історія. Візуально це той самий каркас; специфічні панелі (`SpeciesStep`, `CareerStep`, `StatsStep`, `TalentsStep`, `StoryStep`) підключаються як `custom`-питання без зміни їхньої логіки. `useWfrpDraftForm` і `creation.planDraft` лишаються. У режимі редагування чернетки (`characterId`) лишається крок «Історія».

### 5. Тести й перевірка

- Чисті функції (`preview`, `missingRequired`, фільтр кроків за режимом/роллю/системою, мапінг помилок на кроки) — юніт-тести в `__tests__/`.
- Хук `useCharacterQuiz`: Quick не перезаписує ручні правки; Advanced показує `advanced`/`dmOnly`; перехід по кроках не блокується.
- `system-contract`: система без `creationQuiz` отримує типовий квіз; WFRP — власний.
- Наявні тести форм (`NewCharacterForm`, `PlayerDraftForm`, `WfrpDraftForm`) переписуємо на нові компоненти; серверні тести не чіпаємо.
- Живий прогін у браузері: DM створює 5e-героя Quick і Advanced; гравець відправляє чернетку; DM схвалює; WFRP-квіз; 3 екрани на телефоні. За правилом проєкту без live-перевірки не «готово».
- Нові тексти — `messages/{uk,en}/…`, без кирилиці в коді; в `docs/architecture/characters.md` і `STATUS.md` оновлюємо наприкінці гілки.

## Відкриті питання (для плану)

1. Категоризація `Choice` на плитки (зброя / стиль / навички / феат / спорядження): чи достатньо `ChoiceKind`, чи потрібне нове поле (тоді міграція expand-only).
2. Джерело «ключових фіч» для картки героя (ігровий контент раси/класу/бекграунду); перевірити, що все є на клієнті без додаткових запитів (egress).
3. Перероблення пікерів виборів під плитки — найбільший обсяг роботи; виділити окремим етапом.
4. Асети орнаментних рамок і фону: векторні/CSS чи растри (WebP через `next/image`).
5. Розбиття на етапи (оболонка + d20 DM → гравець → дашборд виборів → WFRP) визначить план.
