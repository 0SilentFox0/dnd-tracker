# Промпт: виконати всі знахідки frontend-рев'ю (етап 3 сторінки локації)

Нова сесія, `/model sonnet`. Спілкуйся українською. Працюй в основному репо `/Users/silentfox/Work/dnd-tracker` прямо на `main` (гілку `feat/world-location-stage3` уже змерджено локально в main, worktree нема, інші сесії не працюють; `git branch --show-current` має бути `main`, `git status` чистий). Коміти роби прямо в main. Не пушити (епіки ability+Q відкриті).

## Контекст

Звіт рев'ю: `/Users/silentfox/.claude/jobs/842f4054/tmp/fe-review.md` (21 пункт; якщо файлу вже нема, відновити зі змісту нижче). Гілка вже має `/simplify` (`bf10a48be`, `927c5527d`). Інший агент міг уже виконати частину пунктів: **спочатку** `git log --oneline -40` (шукай коміт `wip(world): partial review fixes`: це частково зроблені, НЕПЕРЕВІРЕНІ фікси; прогони по них тести/tsc і доведи до кінця) і `git status`; пункт, що вже виправлений, не повторюй, лише переконайся тестом, що він працює.

## Правила

- CLAUDE.md проєкту (шари: компоненти не імпортують `lib/api`, хуки по доменах, фабрики ключів, English мінімум коментарів, ratchets). Жодного ratchet/бюджету не піднімати. Якщо блокує, зупинись і звітуй.
- Агенти не ганяють повний набір: тільки цільові тести (`components/world`, `lib/hooks/world`, `lib/hooks/scenario`, `lib/server/world`, `app/api/__tests__/world-api.test.ts`, cron-тести, `lib/supabase`, `components/scenario`), `pnpm exec eslint --fix <файли>`, `pnpm test:ratchets` наприкінці, tsc лише `NODE_OPTIONS=--max-old-space-size=8192 node node_modules/typescript/bin/tsc --noEmit`. Перед важкими командами `ps -Ao pid,pcpu,command -r | grep -E "tsc|vitest|eslint"`; на :3000 працює dev-сервер, його не чіпати; жодних збірок.
- Коміти: логічні групи, `git add <явні шляхи>`, `git -c user.email=viksam8000@gmail.com commit`, повідомлення закінчується `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Міграцію не змінювати.
- Для скриптових правок використовуй python, не BSD sed.

## Пункти

**Critical**
1. `components/world/location/table/LocationTableNodeView.tsx`: прибрати `as={"tbody" as "div"}` (`<NodeViewContent<'tbody'> as="tbody" />`, або типізований спосіб для встановленої версії @tiptap/react).

**Major**
2. `lib/hooks/world/location-page/useLocationLinks.ts` + `LocationBattleTrackBlock`: хук віддає `error` і `retry`; при помилці запиту блок показує inline-помилку з повтором, а «missing» лише коли запит успішний і id відсутній (інакше ДМ може відв'язати живі бої/треки).
3. `lib/hooks/world/useViewHotkeys.ts` (і за можливості `useMapDrawing`): читати фізичну клавішу через `e.code` (KeyT/L/B/G/H), без кириличних ідентифікаторів; ігнор при введенні тексту, модифікаторах, діалогах; тести.
4. `components/world/location/LocationPagePanel.tsx`: хедер шукати явним маркером (`data-app-header` на справжньому app-header), не `querySelector('header')` (банер панелі теж `<header>`); не затирати `--world-location-w/-top` на `<html>` кількома панелями (лічильник посилань або лише для докованої); взаємодія з правою плашкою не ламається.
5. `lib/server/world/location-page-handlers.ts` (`saveSubjectPage`): `readPreviousPage` лише якщо патч містить `bannerUrl|gallery|battleIds|trackIds`; перевірка нових id і чистка банера/галереї залишаються коректними.
6. `lib/server/world/location-file-sweep.ts` + cron-роут: логувати збої (repo logger) замість `catch(() => ...)` без сліду; у cron обгорнути `sweepAll…` у `.catch` (0), щоб не валити інші кроки; за можливості шукати посилання SQL-підрядком (як `discardUnusedLocationFile`), а не тягнути повні lore/facts/inside по кампаніях.
7. `lib/hooks/scenario/useScenarioDraft.ts`: `invalidateQueries(locationPageKeys.all(...), { refetchType: 'none' })`; перевірити, що вкладка «Сцени» оновлюється при наступному відкритті.

**Minor**
8. `EditorViewControls.tsx` + `useViewHotkeys`: слухач `keydown` вішати один раз, актуальний обробник через ref.
9. `LocationTabs`/`LocationTabPanel`: id вкладок через `useId` (без глобальних `location-tab-*`).
10. Дискримінований суб'єкт на клієнті: `type LocationSubjectRef = { kind: 'marker' | 'enemy'; id: string }`; таблиця `{ key, read, write }` по kind замість булевого `enemy` у `useLocationPage`, `useLocationPageDraft`, `LocationMarkerRef`; ключ через `useMemo`; у `LocationPage` розглянути `subjectId` (якщо займає багато місця, зроби мінімально безпечний варіант і зафіксуй решту в STATUS).
11. `EnemyCard` → `EnemyPageTabs`: ланцюг `onDelete` типізувати `Promise<void>`, виклик `() => void onDelete()`.
12. `EnemyPageTabs` і `useEditorMarkerFields`: локальний стан синхронізувати з пропом (`key` по `id:updatedAt` або хук, що стежить за пропом), щоб blur не перезаписував свіже значення з Pusher/іншої вкладки; тест.
13. `components/world/nav/MarkerBubble.tsx`: використати `iconActions` в обох гілках (компактна/повна), розділити на `MarkerBubbleCompact` і `MarkerBubbleCard`, не змінюючи поведінку й вигляд.
14. `LocationTableModalEditor`: write-back не по кожному символу (debounce або коміт при закритті), без засмічення undo головного редактора; автозбереження коректне, діалог не закривається.
15. `LocationBook.tsx`: прибрати `as CSSProperties` (`CSSProperties & Record<`--${string}`, string>`).
16. `types/world-location.ts`: прибрати `ReactNode` (`LocationDmTabs`) з доменних типів, перенести в `components/world/location/types.ts` або в пропи панелі.
17. Відформатувати (`eslint --fix`/prettier) `LocationEditorToolbar.tsx`, `panels/HeroEyesSelect.tsx`, `EditorViewControls.tsx`.
18. `LocationBattleTrackBlock`: винести `LinkSection<T>({ title, rows, renderAction, onAdd, max })`, додати `LocationBattleTrackBlock.test.tsx` (add/remove/launch/play, ліміт `LOCATION_LINKS_MAX`, стан `missing`, стан помилки з п.2).
19. `lib/supabase/image-bucket-storage.ts` `list`: верхня межа сторінок (`maxPages`) + тест пагінації.

**Enhancement**
20. `LocationTabPanel`: іменований `LocationTabPanelProps` замість `Parameters<typeof TabContent>[0]`.
21. `location-file-discard.ts` і `location-file-sweep.ts`: один спільний SQL-фрагмент «що вважається посиланням».

## Порядок і завершення

Порядок комітів: (A) п.1,15,17,20; (B) п.2,18; (C) п.3,8,9; (D) п.4,16; (E) п.5,6,7,19,21; (F) п.10,11,12,13,14. Після кожної групи цільові тести й tsc.

Наприкінці: `pnpm cycles`, `pnpm test:ratchets`, один повний `pnpm test:run` (відомий флак на чистому main: `app/api/__tests__/campaign-ai-instructions-hidden.test.ts`, таймаут 5 с; `components/ui/__tests__/eslint-guards.test.ts` може флакнути від холодного кешу: перезапустити окремо), оновити `docs/architecture/world-map.md` і `docs/STATUS.md` (пункти, які не вдалося безпечно зробити, записати хвостами з причиною). Звіт українською: що виправлено (по пунктах), що пропущено й чому, статус перевірок.
