Paths are relative to `/Users/silentfox/Work/dnd-tracker`. `C` = `/campaigns/[id]`, `c/` = `components/`. "-" = no anchor. Shot = screenshot needed. Labels are UK / EN. Verified from code (renders and imports), not in a running app.

Limits are Free / Hero+Legend, from `lib/constants/platform/plans.ts`. Only the campaign DM's plan counts. With `BILLING_MODE=off` (the default) all features are open.

**1. World map: navigation** (rail "Мапа світу / World map"; player "Карта / Map", shown only if a world exists)
| Feature | Role | Route / where | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Карта світу / World map: pan, zoom, Повний екран / Full screen, pin clusters | both | C/dm/world, C/world; zoom strip right edge | c/world/map/WorldMapView.tsx, map/view/ZoomControls.tsx | world.map, world.zoom | y | maps 3 / 200 |
| Шлях по картах / Map path; Карти / Maps (tree); вкладені карти / nested maps | both | top; tree panel | c/world/nav/WorldCrumbs.tsx, MapTree.tsx | world.crumbs | y | |
| Куди далі / Where next (places, party, parent map) | both | side/bottom block | nav/WorldJourneyHud.tsx, play/PlayPlaces.tsx | world.places | y | |
| Пошук місць / Search places; Фільтри / Filters | both | in Куди далі block | nav/PlaceSearchBar.tsx | - | y | |
| Легенда мапи / Map legend; Шари й сліди / Layers and trails | both | legend block; filters | nav/WorldFilterLegend.tsx, play/PlayFilters.tsx | - | y | |
| Marker card: Докладніше / Read more, Відкрити карту / Open map, Сторінка / Open page | both | popup on marker | nav/MarkerBubble.tsx | world.marker, world.bubble | y | |

**2. World map: building (DM)**
| Feature | Role | Route / where | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Режим: Побудова / Гра; Mode: Build / Play | dm | C/dm/world view controls | c/world/editor/ModeSwitch.tsx, page/EditorViewControls.tsx | - | y | |
| Нова карта / New map, Завантажити карту / Upload map, Замінити картинку / Replace image, delete | dm | map tree button; map settings | editor/maps/NewWorldMapDialog.tsx, WorldMapSettings.tsx, nav/NewMapButton.tsx | - | y | 20 MB image |
| Інструменти / Tools: Вибір, Точка, Зона, Ворог, Крок назад, Прилипання; Select, Point, Zone, Enemy, Step back, Snapping | dm | toolbar over map | editor/WorldToolbar.tsx | - | y | 300 markers per map |
| Marker settings: Назва, Опис, Іконка, Колір точки/зони, Перемалювати зону, Підпис зони, Прозорість, Відома локація; Name, Description, Icon, colour, Redraw zone, Zone label, opacity, Known location | dm | right panel on selected marker | editor/panels/WorldMarkerPanel.tsx, MarkerSections.tsx, MarkerStyleFields.tsx | - | y | |
| Нотатка ДМ / DM note; Нотатки гравців / Player notes | dm | marker panel tab | editor/panels/DmMarkerNotes.tsx | - | y | |
| Вкладена карта: Створити / Відкрити, Перенести карту; Create / Open nested map, Move map | dm | marker panel; bubble | MarkerSections.tsx, editor/MoveMapMenu.tsx | - | y | |
| Ворог / Enemy pins (лише ДМ) | dm | tool X; card | editor/EnemyCard.tsx, map/WorldEnemies.tsx | - | y | 200 |

**3. Layers, fog, player view**
| Feature | Role | Route / where | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Шари / Layers: add, active, Видимий для (Лише ДМ / Усіх / Обраних героїв), image overlay, opacity, zone labels, delete | dm | layers panel (L) | c/world/editor/layers/LayersPanel.tsx, LayerRow.tsx | - | y | 20 |
| Туман війни / Fog of war, Радіус огляду / Sight radius, Точка входу / Entry point | dm | map settings | editor/maps/WorldMapSettings.tsx | - | y | |
| Очима героя / Through a hero's eyes | dm | view controls (H) | editor/HeroEyesSelect.tsx, page/EditorHeroEyesMap.tsx | - | y | |

**4. Travel and trails**
| Feature | Role | Route / where | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Подорож героїв / Hero travel: Обрати ціль, Перемістити, Зайти, Вийти, Відпочити (Короткий/Довгий), Час у дорозі | dm | Play mode (G), travel panel | c/world/travel/TravelPanel.tsx, editor/page/EditorTravelPanel.tsx | world.travel | y | |
| Журнал / Log; Сліди / Trails | both | travel panel; on map | travel/TravelLog.tsx, map/WorldTrails.tsx, nav/TrailBubble.tsx | world.journal | y | |
| Сесії / Sessions (Нова сесія, Завершити, Відкрити підсумок) | dm | travel panel | travel/SessionsPanel.tsx | - | y | 200 |

**5. Location page**
| Feature | Role | Route / where | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Tabs Історія / Факти / Усередині / Налаштування; Lore / Facts / Inside / Settings; banner | both (edit dm) | marker bubble, then Відкрити сторінку / Open page | c/world/location/LocationPageBody.tsx, LocationTabs.tsx, LocationBanner.tsx | world.page-tabs | y | 512 KB |
| Шаблони / templates (Місто, Село, Замок, Підземелля, Портал, Табір, Пам'ятка, Регіон, Таверна, Глушина) | dm | Facts tab | location/facts/LocationTemplatePicker.tsx | - | y | |
| Усередині: Місця, Квести, Вороги, Сцени; Бої (Запустити), Музика (Грати), Показати на екрані | dm (read: both) | Inside tab | location/inside/LocationInsideTab.tsx, LocationBattleTrackBlock.tsx | - | y | |

**6. Player world map**
| Feature | Role | Route / where | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Нотатки / Notes: Спільні, Мої, Від імені героя; Shared, Mine, As hero | player (DM reads in marker panel) | C/world side panel | c/world/notes/WorldNotesPanel.tsx | world.notes | y | |
| Журнал і герої / Journal and heroes; Мої герої / My heroes | player | button on map, dialog | play/PlayJournal.tsx, PlayDialogs.tsx | world.journal-open | y | |

**7. Terrain painter and generator (world)**
| Feature | Role | Route / where | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Намалювати / Paint; Згенерувати / Generate (Регіон / Поселення) | dm | C/dm/world, map settings "Картинка"; empty state; new map | editor/maps/WorldMapSettings.tsx, c/terrain/location/TerrainEntryOutlet.tsx | world.paint (behind world.settings) | y | |
| Редактор місцевості / Terrain editor: Форма, Ґрунт, Вода, Ріка, Дорога, Підпис, Гумка; Shape, Ground, Water, River, Road, Label, Eraser | dm | fullscreen overlay | c/terrain/world/WorldTerrainEditor.tsx, tools/WorldTools.ts, LabelTool.ts | - | y | |
| Об'єкти суші / моря; Погода; Land / Sea objects; Weather | dm | same toolbar | terrain/world/tools/WorldStampTools.ts | - | y | |
| Стиль карти / Map style (Вигляд, Палітра, Тон, Масштаб символів) | dm | editor (Y) | terrain/world/panels/ | - | y | |
| Згенерувати світ / Generate a world (seed, Ще варіант, Відкрити в редакторі) | dm | dialog | terrain/world/GenerateWorldDialog.tsx | - | y | |
| Undo/redo, zoom Вписати, Гарячі клавіші / Keyboard shortcuts | dm | editor bar | terrain/editor/TerrainToolbar.tsx, HotkeyPopover.tsx | - | n | needs WebGL |

**8. Settlement editor**
| Feature | Role | Route / where | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Будувати / Знести / Перегляд; Build / Demolish / View; Будівлі / Buildings palette; Клік / Група, дах, форма, дорога, двори; Очистити всю забудову | dm | dm/world, type Поселення, editor | c/terrain/location/SettlementEditor.tsx, SettlementPalettePanel.tsx, SettlementParamsPanel.tsx | - | y | |
| Згенерувати поселення / Generate settlement; Стиль (Мальований / Схема, Колір / Пергамент) | dm | dialog; style panel | location/GenerateLocationDialog.tsx, SettlementStylePanel.tsx | - | y | |

**9. World interface customisation**
| Feature | Role | Route / where | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Інтерфейс карти / Map interface (title Інтерфейс карти світу): blocks Вигляд, Інструменти, Шлях по картах, Куди далі, Робоча панель, Масштаб, Дзвінок, Фільтри, Легенда; Панелі / Panels | dm | C/dm/world/interface; link at bottom of map settings | c/world/interface/WorldInterfaceEditor.tsx, hud/WorldHud.tsx | - | y | |

**10. Battle map library** (rail "Карти / Maps" only if campaign setting Бібліотека карт / Map library is on)
| Feature | Role | Route / where | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Нова карта / New map (Колонки, Рядки); Дублювати; Видалити | dm | C/dm/maps header, card menu | c/maps/MapLibraryList.tsx, CreateMapDialog.tsx | - | n | 10 / 100 |
| Вибрати з каталогу / Browse map catalog (Каталог карт) | dm | header; also battle setup | maps/MapCatalogDialog.tsx | - | n | counts to limit |
| Копіювати в кампанії… / Copy to campaigns… | dm | header | c/content-copy/ContentCopyButton.tsx | - | n | |
| Save from battle setup into library | dm | battle map step | c/battle/setup/map/SaveToLibraryButton.tsx | - | y | |

**11. Map editor: background, grid, walls** (C/dm/maps/[mapId])
| Feature | Role | Where | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Редактор мапи / Map editor: modes, name, size, Зберегти карту / Save map, На весь екран | dm | header, side panel | c/maps/MapEditorScreen.tsx, editor/EditorHeader.tsx, MapWorkbench.tsx | - | y | photo map 60 per side, tile map 200 |
| Фон / Background; Калібрування сітки / Grid calibration (Обвести клітинку, Точне калібрування); Квадрати / Гекси | dm | Фон panel | c/battle/setup/map/shared/MapBackgroundSection.tsx, GridCalibration.tsx | - | y | |
| Імпортувати UVTT / Import UVTT (.dd2vtt, .uvtt) | dm | Фон panel | maps/editor/UvttImportSection.tsx | - | y | |
| Клітинки / Cells; Стіни й двері / Walls & doors (Стіни й ґрати) | dm | side tabs | maps/editor/EditorSidebar.tsx | - | y | |

**12. Map editor: art, stamps, light, objects**
| Feature | Role | Where | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Арт: Підлога, Заливка, Кімната, Стіна, Двері й отвори, Завал, Світло; Floor, Fill, Room, Wall, Openings, Rubble, Light | dm | Арт tab | maps/editor/art/ArtPanel.tsx, ArtToolBar.tsx, ArtToolSettings.tsx | - | y | |
| Штампи / Stamps (place, rotate, flip, duplicate, order) | dm | Арт tools | art/StampPalette.tsx, StampControls.tsx | - | y | |
| Вода / Water; Атмосфера / Ambience (Тон); Застосувати до фону / Apply to background; Від'єднати арт / Detach art | dm | Арт tabs and footer | art/WaterPanel.tsx, AmbientControls.tsx, ArtActions.tsx | - | y | |
| Об'єкти / Objects (tiles: Пензель, Лінія, Прямокутник, Заливка, Гумка, Піпетка) | dm | Objects mode; not on hex maps | maps/editor/TilePalettePanel.tsx | - | y | |
| Генератор місцевості / Terrain generator (Згенерувати місцевість) | dm | Арт tab | ArtPanel.tsx (GeneratorPanel) | - | y | |
| Малювати місцевість / Paint terrain (Стіни, Двері, Світло, Механіка клітинок, Загальне освітлення; Walls, Doors, Lights, Cell mechanics, Ambient light) | dm | Арт tab; also battle setup | c/terrain/battle/BattleTerrainLauncher.tsx, BattleTerrainEditor.tsx | - | y | |

**13. Scenario: index and reading desk** (rail Сценарій / Scenario)
| Feature | Role | Route / where | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Зміст, Нова сторінка / New page (Сцена / Герой / Нотатка), arcs, Пошук по сценарію | dm | C/dm/scenario | c/scenario/book/ScenarioIndex.tsx, ScenarioSearch.tsx, CreateScenarioPageDialog.tsx | scenario.list, scenario.search, scenario.open | n | |
| Desk: Сцени panel, Розділи сцени, Позначити зіграною, Згорнути зіграні, На весь екран | dm | C/dm/scenario/[pageId] | c/scenario/desk/ScenarioDesk.tsx, SceneChapters.tsx, SectionNav.tsx | scenario.bar, scenario.scenes, scenario.section | y | |
| Налаштування читання / Reading settings (size, DM notes, theme); Змінити банер | dm | banner tools | book/ReaderSettings.tsx, desk/BannerTools.tsx | - | y | |
| Відкрити гравцеві / Reveal to the player (Вручну / Після зіграного розділу) | dm | section/row | page/PageSection.tsx, editor/rows/RevealSettings.tsx | scenario.bindings | y | player-side display NOT confirmed |
| Конспект сцени / Scene summary | dm | side sheet; graph | page/ScenarioSummaryPanel.tsx | - | n | AI generation may need Hero+ |
| Відкрити чат AI / Open AI chat | dm | page actions menu | page/ScenarioAiPanel.tsx | - | y | Hero+ |

**14. Scenario: live play**
| Feature | Role | Where (desk) | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Панель / Panel: Медіа, Бій, Локація; session timer | dm | right panel (H) | c/scenario/desk/SceneContextPanel.tsx, context/ | scenario.dock | y | |
| Показати слайд, Наступний слайд, Почати бій / Покликати в бій, Показати на карті | dm | rows and panel | scenario/play/RowPlayControls.tsx, context/MediaTab.tsx, BattleTab.tsx, LocationTab.tsx | - | y | |
| Music, Звуки, dice, Звук для гравців | dm | Медіа tab, quick actions | context/MediaTab.tsx, QuickActions.tsx | - | y | |

**15. Scenario editor and mentions**
| Feature | Role | Where | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Редагувати / Edit: rows Сюжет + Нотатки майстра, sections, drag, Підзаголовок, Список, Таблиця | dm | pencil on page | c/scenario/editor/ScenarioEditor.tsx, structure/, rows/ | scenario.notes | y | 512 KB |
| Маркер / Callout, Читати вголос, Репліка, Секрет, Зелений/Червоний жетон; Позначки / Legend | dm | editor toolbar; legend | editor/chrome/ScenarioToolbar.tsx, book/ScenarioLegend.tsx | - | y | legend 12 |
| @-згадки / Link to an entity (Персонаж, Юніт, Заклинання, Артефакт, Бій, Місце, Знайомство); Тегнути збіги / Tag matches | dm | type @ | editor/rich-text/mention-suggestion.ts, useAutoTag.ts | - | y | |
| Прив'язати бій / слайд / місце / музику | dm | inspector, rows | editor/inspector/SectionPickers.tsx, SectionSlides.tsx, dialogs/ | - | y | |
| Знайомство tool | dm | toolbar | editor/acquaintance/AcquaintanceDialog.tsx | - | y | |
| Властивості сторінки / Page properties; Версії / Page versions | dm | inspector; menu | inspector/PagePanel.tsx, dialogs/VersionsDialog.tsx | - | n | 20 versions |

**16. Scenario graph** (rail Граф / Graph)
| Feature | Role | Route | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Граф сценарію: Фільтри, Типи сутностей, search, Розкладка по часу, Порядок історії, Деталі вузла, Список, Легенда, Лише видалені | dm | C/dm/graph | c/scenario/graph/ScenarioGraph.tsx, GraphToolbar.tsx, GraphInspector.tsx | - | y | not in templates |

**17. Show: decks and slide editor** (rail Показ / Show)
| Feature | Role | Route / where | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Показ сцен / Scene show: Новий набір, Відкрити показ, Почати показ | dm | C/dm/show | app/(app)/campaigns/[id]/dm/show/page-client.tsx, c/show/editor/DeckCard.tsx | show.decks, show.deck-card, show.present, show.start | n | decks 5 / 100 |
| Додати: картинки, пазл, Текст, За посиланням, Згенерувати | dm | C/dm/show/[deckId] filmstrip | c/show/editor/workspace/AddSlidesMenu.tsx, PuzzlePreview.tsx | show.add, show.editor | y | 100 slides, 8 MB; AI images Legend |
| Slide menu: Заглушка, Дублювати, Копіювати до колоди, Приховати; Вигляд, Кому видно слайд, Музика, Нотатки майстра, Сцена | dm | filmstrip menu; inspector | editor/menu/SlideMenu.tsx, workspace/SlideInspector.tsx, AudiencePicker.tsx | show.back | y | |
| Canvas: Перо, Лінія, Стрілка, Фігури, Текст, Гумка, Накладка, Зона ефекту, Прихована зона, Анімація; Шари | dm | canvas palette; Layers tab | editor/canvas/CanvasEditor.tsx, inspector/LayerList.tsx | - | y | |

**18. Show: running and player screen**
| Feature | Role | Route / where | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Player screen: slides, puzzle, waiting screen, До бою!, На весь екран | player (DM previews) | C/show; dashboard button | c/show/stage/ShowStage.tsx, puzzle/PuzzleStage.tsx, ShowBattleCall.tsx | show.header | y | |
| Пульт / Console: На екрані, Далі, Заглушка, Завершити показ, Набір | dm | C/show right rail (H) and bottom bar | stage/rail/ShowControlRail.tsx, ShowControlBar.tsx, ShowDeckStrip.tsx | - | y | |
| Живі шари; Лазер, Маркер, Очистити | dm | rail, bar | stage/live/ShowLayerPanel.tsx, LiveInkBar.tsx | - | y | |
| Мапа світу: Вивести карту гравцям, Фокус на маркері, Подорож, До слайдів | dm | console tab Мапа світу; scenario Локація | show/world/ShowWorldControls.tsx, WorldTravelDialog.tsx | - | y | |
| Вигляд гравця / Player view | dm | tool strip (P) | stage/chrome/ToolStrip.tsx | - | y | |
| Player strip: volume, Увімкнути звук, call, dice, exit | player | C/show bottom | stage/chrome/PlayerStageChrome.tsx, SoundStrip.tsx | - | y | |

**19. Music** (rail Музика / Music)
| Feature | Role | Route / where | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Додати трек / Add track (Файл, YouTube), edit, Категорія | dm | C/dm/music | c/music/MusicTracks.tsx, AddTrackMenu.tsx | music.library, music.source | n | 20 / 200 tracks, 10 MB |
| Плейлисти, Обране, search, Сортування; Копіювати в кампанії… | dm | side rail, toolbar | music/MusicRail.tsx, MusicToolbar.tsx, PlaylistBar.tsx | music.play | n | 50 playlists |
| Плеєр: Грати, Пауза, Стоп, next, Плейлист, volume, Вимкнути звук у мене | dm controls; player volume | dock in battle, show console, scenario desk, show player | c/audio/AudioDock.tsx, DmAudioControls.tsx, DmPlaylist.tsx | music.dock, music.expand, music.collapse, music.transport, music.playlist, battle.dm-music (anchor built dynamically, not found by grep) | y | |

**20. Sound library and soundboard**
| Feature | Role | Route / where | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Бібліотека звуків / Sound library: Додати звук (З файлу, Записати, За посиланням), edit | any user (profile menu) | /library/sounds | app/(app)/library/sounds, c/soundboard/library/ | - | y | 30 / 100; 10 s, 720 KB |
| Пресети / Presets | same | Presets tab | library/PresetList.tsx, PresetEditor.tsx | - | n | 30 |
| Звуки / Sounds pads, Тільки я / Only me | dm | battle DM tools; show console tab; scenario Медіа | soundboard/SoundboardPanel.tsx, SoundPad.tsx | - | y | |

**21. Campaign call**
| Feature | Role | Where | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Приєднатися до дзвінка / Join call; Вийти | both | dashboard, battle, world map block, show | c/call/CallHost.tsx, CallJoinPill.tsx, CallToolTile.tsx | - | y | needs active game session; server must have the call service configured; no demo/template |
| Мікрофон, Камера, Вигляд дзвінка (Компактно/Мовець/Усі), Пристрої | both | call dock | call/room/CallDock.tsx, CallMenu.tsx | - | y | video Legend only; 6 tiles |
| Камери на токенах / Show cameras on tokens | both | battle call block (V) | c/battle/scene/layout/BattleCallBlock.tsx | - | y | video only |

**22. Game sessions**
| Feature | Role | Route / where | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Почати ігрову сесію / Start game session; Завершити | dm (player gets live notice) | dashboard header C | c/sessions/GameSessionButton.tsx, SessionLiveNotice.tsx | - | y | |
| Session summary: Бої, Герої, Здобич, Подорож, Квести, Сцени; Переказати з ШІ / Retell with AI | dm | C/dm/sessions/[sessionId]; from dashboard last session or world Сесії | sessions/SessionSummaryView.tsx | - | y | AI retelling needs AI (Hero+) |

**23. Journal and quests** (rail Журнал / Journal)
| Feature | Role | Route | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Квести: Усі / Активні / Завершені / Провалені / Відстежувані, Головні / Побічні, search | both | C/journal | c/quests/Journal.tsx, QuestTabs.tsx, QuestSidebar.tsx | - | n | |
| Новий квест, Цілі, Прихована ціль, Нагорода, Місце, status buttons | dm | C/journal | quests/QuestEditor.tsx, QuestDetails.tsx | - | n | |
| Показати на мапі / Show on map | both | quest detail | QuestDetails.tsx | - | n | |
| Нотатки загону / Party notes; Відстежувати / Track quest | rendering/role not fully checked | quest detail | QuestDetails.tsx | - | n | |
| Активні квести / Active quests widget | both | dashboard | quests/ActiveQuests.tsx | dashboard.quests | n | |

**24. Acquaintances** (rail Знайомства / Acquaintances)
| Feature | Role | Route | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| NPC cards, search, Моя нотатка / My note | both | C/acquaintances | c/acquaintances/AcquaintanceCard.tsx, AcquaintanceNoteEditor.tsx | - | n | players only if Знайомства доступні гравцям is on |
| Creating entries, Повний NPC / Мікро-NPC, Нотатка ДМ, hidden entries | dm | scenario editor (the page's Відкрити сценарій button goes there) | scenario/editor/acquaintance/ | - | y | |

**25. AI assistant**
| Feature | Role | Route / where | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| Chat: threads, провайдер/модель, quick prompts, focus | dm | scenario page panel; C/dm/assistant | c/ai/chat/AiPanel.tsx, ai/assistant/AssistantWorkspace.tsx | - | y | Hero+; dm/assistant has no rail or dashboard entry (links from chat and mechanics only) |
| Пропозиції AI: Застосувати / Переробити / Відхилити; context preview; режим перегляд / auto | dm | chat, review queue | ai/proposals/AiProposalCard.tsx, assistant/AssistantReview.tsx, AssistantPolicyControl.tsx | - | y | |
| Інструкції для асистента / Assistant instructions | dm | C/dm/ai (rail AI, API і MCP) | ai/settings/AssistantPanels.tsx | - | n | |
| AI-ключі / AI keys (Ключ API, Модель за замовчуванням, Перевірити і зберегти) | any user | /settings/ai, profile menu | app/(app)/settings/ai/page-client.tsx, AiProviderCard.tsx | - | n | own provider key required |

**26. API tokens and MCP**
| Feature | Role | Route | Component | Anchor | Shot | Limits |
|---|---|---|---|---|---|---|
| API-токени: Створити, Права, Оновити, Відкликати | dm | C/dm/ai | c/ai/settings/TokensPanel.tsx | - | n | Legend |
| Для розробників: REST API, Підключення MCP / MCP connection | dm | C/dm/ai disclosure | ai/settings/RestApiPanel.tsx, McpPanel.tsx | - | n | Legend |

**Hotkeys** (no Cmd/Ctrl+K or global search exists yet; bare K is "previous section" on the scenario desk)
| Context | Keys | File |
|---|---|---|
| World view | T tree, L layers, B build, G play, H hero eyes | lib/hooks/world/editor-page/useViewHotkeys.ts |
| World tools | V select, P point, Z zone, E entry, X enemy, M heroes, Backspace step back | lib/hooks/world/useMapDrawing.ts, c/world/editor/WorldToolbar.tsx |
| World marker / zone / pan | Delete or Backspace remove; Enter/Esc finish vertex edit; arrows pan | lib/hooks/world/markers/useRemoveMarker.ts, c/world/map/ZoneVertexHandles.tsx, lib/hooks/world/map-view/useWorldMapGestures.ts |
| Terrain editor, all | ? help, Y style, [ ] brush, 0 fit, 1 100%, Ctrl/Cmd+Z, +Shift redo, Esc close, Space pan, Alt erase/delete | lib/hooks/terrain/editor/useTerrainHotkeys.ts, lib/hooks/terrain/render/useSpaceHeld.ts |
| World terrain | B shape, G ground, W water, F road/river, S land objects, A sea objects, E erase, T label | c/terrain/world/tools/ |
| Settlement | B build, E demolish, R / Shift+R rotate, V variant, Q click/group | c/terrain/location/settlementTools.ts |
| Battle terrain | W walls, D doors, L lights, O cell mechanics | c/terrain/battle/battle-tools.ts |
| Map editor | Ctrl/Cmd+Z, Shift+Z, Ctrl+Y; Esc clears tool | lib/hooks/battle-maps/editor/useMapEditorWorkspace.ts, c/maps/editor/MapWorkbench.tsx |
| Map stamps | R / Shift+R rotate, F flip, Cmd/Ctrl+D duplicate, [ ] order, Delete | lib/hooks/battle-maps/map-art-editor/useStampSelection.ts |
| Scenario desk | J / K section, ] [ scene, T scenes, H panel, F focus, E edit, ? help; N next slide, M pause music while playing | lib/hooks/scenario/desk/useDeskKeys.ts, c/scenario/desk/SceneLive.tsx |
| Scenario editor | Mod+S save, Mod+Shift+X secret, Mod+Alt+R read aloud, Mod+Alt+Q say (Ctrl+Alt+Q on Mac), Mod+B, Mod+I, Mod+Alt+3, Mod+Shift+8, @ mention, Alt+up/down move section | lib/constants/editor-hotkeys.ts, c/scenario/editor/chrome/toolbar/TextTools.tsx, structure/SectionStructure.tsx |
| Show live | left/right slides, B cover, H console, L laser, M marker, X clear, P player view | lib/hooks/show/playback/useShowKeys.ts, lib/hooks/show/live/useShowLiveDesk.ts, app/(app)/campaigns/[id]/show/page-client.tsx |
| Deck editor | Mod+S, arrows change slide, Alt+arrows move slide, Delete | lib/hooks/show/deck-editor/useDeckEditorKeys.ts |
| Slide canvas | V P L A R O T E I Z H tools, 1/2/3 zone shape, 1-7 effect, Enter finish polygon, M animate, Mod+Z / Shift, Esc, Delete | lib/utils/show/layers/tools.ts, lib/hooks/show/canvas/canvas-keys.ts |
| Layer list | F2 rename, Alt+up/down reorder | c/show/editor/inspector/LayerRow.tsx |
| Puzzle drag | Q / E rotate (also wheel) | lib/hooks/show/puzzle-drag/useDragListeners.ts |
| Soundboard | 1-9 play pad | lib/hooks/soundboard/useSoundboardKeys.ts |
| Call | M mute, V token cameras | lib/constants/media/call.ts, lib/hooks/call/use-call-hotkey.ts, use-token-cams.ts |
| Battle | 1-9 actions (Shift = alternate), Q close, L log, H hide HUD, P player view, Enter quick attack | lib/hooks/battle/turn/useActionHotkeys.ts, c/battle/scene/top/BattleLogButton.tsx, lib/hooks/battle/scene/hud/useHudVisibility.ts, lib/hooks/common/input/usePlayerViewKey.ts, c/battle/wizards/QuickAttackCard.tsx |

Existing help slugs that overlap these areas are in `lib/onboarding/help/{dm,player}.ts`: dm-world-map, player-world-map, dm-world-terrain, dm-world-interface, dm-scenario-show, dm-soundboard, campaign-call, dm-game-session, player-journal, dm/player-acquaintances, dm-ai.
