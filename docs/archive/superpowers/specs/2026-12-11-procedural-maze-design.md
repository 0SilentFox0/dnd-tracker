# Процедурний текстурований лабіринт

Статус: узгоджено з власником 2026-12-11, реалізація не почата. Прототип вигляду: https://claude.ai/artifact/MzDfBXfTtVWUx6nMoupSoi

## Мета
Лабіринт замість завантаженого бекграунду стає повністю процедурним: параметри (розмір, форма, seed, складність), текстура на кожній клітинці (на весь лабіринт або на зони), текстурні стіни, анімовані матеріали (лава), динамічне світло зі стінами-перешкодами. Той самий принцип пізніше піде на звичайні бої.

## Рішення
- **Два шляхи рендеру, один painter.** Art (ручна DM-функція, `bakeScene` у WebP) і «на ходу» для лабіринту (живий canvas/WebGL без bake). Спільне: `MapArtScene`, `lib/utils/canvas/map-art/paint-*`, `lib/constants/map-art/materials.ts`, `deriveMechanics`.
- **Текстури:** ambientCG (CC0), колір 1K → 256/512 WebP, Emission для лави. Джерело й ліцензія кожного файлу в `public/assets/textures/LICENSES.md`. Бібліотека/пікер текстур = окремий епік.
- **Стіни:** тонкі, по ребрах (як `MazeConfig.walls`), одна статична товщина. Вигляд «А»: текстура + фаска (світла зверху-зліва, темна знизу-справа) + контур + тінь на підлозі.
- **Форма:** `MazeShape` (`square|circle|diamond|…`) = маска клітинок; поза маскою `blocked`.
- **Анімація:** матеріал з `animation: { speed, pulse, emission }` (`FloorMaterial.animation` у `materials.ts`, лава = `floor-lava004`); WebGL-шар під стінами, два UV-потоки + пульсація Emission; 30 fps, пауза у фоні, `prefers-reduced-motion`; анімовані клітинки не входять у bake.
- **Світло:** `lights: { pos, radius, color, intensity, flicker }` у map-конфігу (переюз `MapArtScene.lights`, `paint-light.ts`). Полігон видимості (raycast по стінах) на кожне світло; шар темряви на canvas; кеш статичних; емісивні тайли = автоджерела.

## Правила видимості (геймплей)
- Гравець бачить клітинку, якщо вона у зоні його зору **і** освітлена, або в межах радіуса бачення в темряві.
- «Зір у темряві» (darkvision): расова риса/здібність дає радіус, у межах якого клітинки видно без світла (існуючі `abilities`/`collectModifiers`, не нова система).
- Ворога, якого гравець не бачить (темрява/туман), **не можна обрати ціллю** атаки чи одноцільового заклинання. Заклинання по області в бік темряви дозволені.
- Сьогодні fog/vision працює лише на клієнті (сервер шле повну сцену), тож правило «не можна атакувати невидимого» вимагає **серверної** перевірки видимості в `attack-handler` / цільових мутаціях: спільна чиста функція `canSee(viewer, targetCell, scene)` у `lib/utils/battle/` (світло + vision + darkvision + стіни), яку викликають і клієнт (підсвітка), і сервер (валідація). Помилка — ключ з `lib/constants/api-errors.ts`.

## Reuse
`generateMaze`/`carvePerfect`/`allReachExit`/`rng`, `wallsOf`, `grid/ring.ts#ringCells`, `modes/maze/{vision,sight}.ts`, `MapArtScene`, `paint-floors/walls/light`, `bakeScene`, `deriveMechanics`, `TILE_CATALOG`. Нове потрібне лише для: маски форми, `look` (текстури зон), WebGL-шару анімації, полігона видимості/світла, серверного `canSee`.

## Етапи
0 прототип (зроблено) · 1 форма в генераторі · 2 модель `look` + `mazeToArtScene` · 3 рендер стін/підлоги (шлях A і B) · 4 DM UI + мутація `maze-look` · 5 анімація матеріалів · 6 світло + `canSee` + darkvision · (епік) бібліотека текстур.

## Ризики
Egress (статичні WebP, дельти світла), ліміт bake 8192px, лабіринти без `look` лишаються як є (expand-only), серверна видимість змінює існуючі мутації атаки (потрібні тести на всі цільові шляхи).

## Етап 5: анімована лава (реалізація)
- Анімовані клітинки = клітинки з floor-кодом, чий матеріал має `animation` (`animatedFloorGroups`, чиста функція). Зони й «весь лабіринт» працюють через існуючий `look` без змін.
- `ArtCanvas` малює статику з `skipAnimated` (дірки на місці лави), під ним лежить `AnimatedFloorCanvas` (WebGL2: маска клітинок, два UV-потоки, пульсація Emission), стіни/тіні лишаються поверх у 2D-шарі, тож шар «під стінами». Bake (`bakeScene`) не передає `skipAnimated` і малює лаву статичною текстурою (в bake немає живого шару).
- Режим: `floorAnimationMode(useFogQuality(), hasGroups)` → `live` (30 fps, `ticker`) | `still` (один кадр: reduced-motion, фонова вкладка, слабкий пристрій) | `static` (`flat`, немає WebGL2/втрачено контекст: `skipAnimated=false`, статична текстура).
- Перевикористано: `useFogQuality`, `lib/utils/canvas/ticker` (rAF з fps), патерн `HazardFxCanvas`/`hazard-fx/renderer.ts` (webgl2 canvas, context lost/restored), `loadArtAssets` (емісивна карта додана в `artTextureUrls`), `cellPoints` з `paint-floors`, `bakePixelSize`. Нове: `animation` у матеріалі, шейдер потоку, маска клітинок.


## Етап 6: світло, canSee, darkvision (реалізація)
- Вид світла: `MazeLook.lights` + авто-світло емісивної підлоги; розсіяне світло — наявне `map.ambientLight`. Деталі та межі — `docs/architecture/map-modes.md#світло-і-видимість-maze-етап-6`.
- Перевикористано: `lightAt`/`LightEmitter`/`sightEnvOf`/`hasSenseOf` (`vision/{light,sight}.ts`, darkvision = наявний `sense`-прапор), `modes/maze/{vision,sight}.ts` (`lineClear`, `seesParticipant`), хуки `sees`/`targetHiddenText`/`aimHiddenText`/`walls` (`modes/engine.ts`), `edgeSegment`, `paint-light.ts#rgba`, `ticker`, `useFogQuality`, `reach-check`, `assertAbilityTargets`. Нове: `canSee`, `senseRangeOf`, `visibilityPolygon`, `mazeLightSources/mazeLitCells`, хук `lights?`, `LightingCanvas`/`paintLighting`, інструмент `light`.

## Хвости (закриття епіку)
- Кнопка «Динамічне світло» (`map-light` darkness ↔ null), категорії в `FloorMaterialPicker`, `size` у `generate` (`maze-resize.ts`), `participants` у хуках `sees`/`targetHiddenText`, тест save/load `look`+`ambientLight`.
- Відомі межі: `resized` не обрізає `map.terrain`; вимкнення світла скидає `dim`; `seesTargetLit` будує сцену світла на кожен виклик (квадратично від учасників на мапах зі світлом).
