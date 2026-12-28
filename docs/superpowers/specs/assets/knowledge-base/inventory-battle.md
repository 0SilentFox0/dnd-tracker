BATTLE inventory. Base path: /Users/silentfox/Work/dnd-tracker. Component paths are relative to components/ unless stated.
Routes: L=/campaigns/[id]/dm/battles · S=L/new and L/[battleId] (setup) · B=/campaigns/[id]/battles/[battleId] · I=/campaigns/[id]/dm/interface.
UI = the battle screen. DM tools = drawer on B, top right (phone: sheet). "(adv)" = shown only with action set «Розширений / Advanced» (or while already in use). Catalog: lib/utils/battle/dm-tools/catalog.ts.
"Rendered" was confirmed by reading code and messages, not by running the app. "(?)" = not fully confirmed. Anchor = data-tour.

## 1. Список боїв / Battle scenes
| feature (UK / EN) | role | route, place | file | anchor | shot | module |
|---|---|---|---|---|---|---|
| Сцени Боїв / Battle scenes: active banner; sections Активні/Підготовлені/Завершені | dm | L | battle/list/BattleList.tsx, ActiveBattleBanner.tsx | battle.list, battle.open | y | - |
| Пошук боїв / Search battles; filter Усі/Підготовлені/Завершені | dm | L top | BattleList.tsx | - | n | - |
| Нова битва / New battle; Видалити всі битви… / Delete all battles… | dm | L header | list/BattleListActions.tsx | - | n | - |
| Card/row actions: Редагувати, Запустити, Переглянути, Продовжити бій, Зупинити, Зіграти ще раз, Видалити / Edit, Start, View, Continue, Stop, Play again, Delete | dm | L, card ⋯ | list/BattleCard.tsx, BattleRow.tsx, battle-card-actions.ts | battle.open | n | - |
| До бою / Join battle (header button); Приєднатися до бою in notifications | both | app header | campaigns/JoinBattleButton.tsx | - | y | - |

## 2. Створення бою: учасники й баланс
| feature | role | route, place | file | anchor | shot | module |
|---|---|---|---|---|---|---|
| Назва битви; Деталі / Details: Опис, Таймер ходу / Turn timer (seconds) | dm | S header | battle/setup/form/SetupHeader.tsx, BattleFormBasicInfo.tsx | - | n | - |
| Tabs Учасники / Карта / Розстановка / План бою; Створити сцену бою, Створити й почати / Create and start, Зберегти зміни. Participants and map lock after start | dm | S | setup/form/BattleSetupForm.tsx, SetupActions.tsx | - | y | - |
| Catalog Герої/Істоти, search, race/level filter, Союзник/Ворог, quantity | dm | S > Учасники | setup/participants/ParticipantCatalog.tsx | - | y | - |
| Склад сторін / Sides roster: move side, Резерв (reinforcements), remove, DPR/HP/KPI help | dm | S > Учасники | RosterBoard.tsx, SetupParticipantRow.tsx | - | y | - |
| Підбір ворогів / Enemy picker (Автопідбір): race, Складність, Підібрати, Застосувати рекомендацію | dm | S > Учасники | AutopickCard.tsx | - | y | balance |
| Баланс бою / Battle balance (auto scaling of enemies at start, hints Слабко/Забагато) | dm | S summary | setup/balance/BalanceSummary.tsx, BalanceMeter.tsx | - | y | system server.balance; rules.encounters.balance="fair" |
| Баланс бою (XP 5e) / Battle balance (5e XP): no scaling | dm | same place | setup/balance/XpBalanceSummary.tsx | - | y | d20, balance="xp" |

## 3. Карта бою (setup)
| feature | role | route, place | file | anchor | shot | module |
|---|---|---|---|---|---|---|
| Джерело мапи: Без мапи / Своя / З бібліотеки (list combat without map) | dm | S > Карта | setup/map/BattleMapStep.tsx, MapSourceChoice.tsx | - | y | library: campaign setting |
| Каталог карт / Browse maps; Зберегти в бібліотеку / Save to library; На весь екран | dm | S > Карта | LibraryMapGrid.tsx, SaveToLibraryButton.tsx | - | n | map library |
| Image upload, UVTT import (.dd2vtt), Порожня сітка | dm | S > Карта, quick start | MapQuickStart.tsx | - | n | - |
| Згенерувати місцевість / Generate terrain (biome, settlement, water, road, density, day/night, seed) | dm | S > Карта | setup/map/GeneratorWorkbench.tsx | - | y | - |
| Сітка і розмір (square/hex), Калібрування сітки / Grid calibration, offset, opacity; Фон, Рух фону; Поля / Margins | dm | S > Карта, side panels | setup/map/sections/*, shared/GridCalibration.tsx | - | y | - |
| Клітинки (Неігрова/Непрохідне/Небезпека/Стерти); Стіни й двері (Стіна, Ґрати, Двері, Замкнені) | dm | S > Карта | shared/MapCellToolsSection.tsx, sections/EdgesSection.tsx | - | y | - |
| Тип карти / Map type: standard or Лабіринт / Maze | dm | S > Карта | sections/ModeSection.tsx, battle/modes/maze/setup/MazeSetupPanel.tsx | - | y | maze (square grid only) |

## 4. Розстановка й підготовка
| feature | role | route, place | file | anchor | shot | module |
|---|---|---|---|---|---|---|
| Розстановка: drag/keyboard, Авторозстановка / Place automatically, Очистити, tray Нерозставлені | dm | S > Розстановка | setup/placement/PlacementStep.tsx, UnplacedTray.tsx | - | y | needs map |
| Зони старту / Start zones: Зона партії, Зона ворогів | dm | S > Розстановка | ZoneToolbar.tsx | - | y | - |
| АРЕНА ГОТОВА / THE ARENA IS READY: rosters, ДО БОЮ! / TO BATTLE!; players see «Очікуйте наказу DM» | both | B before start | battle/overlays/BattlePreparationView.tsx | battle.arena, battle.start | y | - |
| Бій починається / The battle begins (intro, Пропустити заставку) | both | B overlay | scene/intro/BattleStartIntro.tsx | - | n | - |

## 5. План бою / Battle plan (triggers)
| feature | role | route, place | file | anchor | shot | module |
|---|---|---|---|---|---|---|
| Triggers: event, conditions, actions (reserve, background, motion, weather, terrain, music, message with audience); авто/спитати, Повторювати; max 30 triggers/10 actions | dm | S > План бою; B DM tools > Бій > План бою | battle/plan/BattlePlanEditor.tsx, PlanTriggerForm.tsx, dm/DmPlanDialog.tsx | - | y | - |
| План: очікує рішення: Застосувати/Пропустити/Пізніше; tile Відкладені / Postponed items | dm | B bottom centre | plan/PlanPendingCard.tsx | - | y | - |

## 6. Екран бою: огляд і HUD
| feature | role | route, place | file | anchor | shot | module |
|---|---|---|---|---|---|---|
| Раунд, connection dot, Наступний хід / Next turn (DM) | both | B top centre | battle/scene/layout/BattleTopBar.tsx | battle.topbar, battle.next-turn | y | - |
| Черга ініціативи / Initiative order; Показати наступний раунд; DM drags to reorder | both | B top (phone: sheet) | participants/InitiativeTrack.tsx, scene/layout/InitiativeSheet.tsx | battle.initiative | y | - |
| Карта / Колонки (Map/Columns); phone tabs Карта/Союзники/Вороги | both | B settings menu | scene/top/ViewModeSections.tsx, participants/ParticipantList.tsx | - | y | - |
| Налаштування / Settings menu: fog rows, Анімації дій, Вигляд гравця, Сховати інтерфейс (H), Резерв, До кампанії, Інтерфейс бою (DM), Довідка з бою | both | B top right | scene/top/BattleSettingsButton.tsx | battle.settings, battle.reserve | y | - |
| Hero medallion, HP, effects, Стани героя, Слоти заклять, Рекомендовані закляття, Таймер ходу | player (DM: current actor (?)) | B bottom left | participants/hero/HeroCluster.tsx, HeroStatesPanel.tsx, SpellSlotRow.tsx | battle.hero | y | slots: d20 |
| Token/participant card: Статблок, Ефекти, Помічено в бою, До токена, DM quick tools; offscreen badge; portrait zoom | both (enemy HP is a status for players) | B click token/row | map/bubble/TokenBubble.tsx, participants/ParticipantDetails.tsx | - | y | - |
| Hide/show HUD blocks; minimised blocks reopen from menu; DM tools reopen button | both | B | scene/layout/HudBlock.tsx, top/DmReopenButton.tsx | battle.dm-open | n | - |
| Banners: Очікуємо рішення ДМ, Бій завершено, toast, last action ticker | both | B top | scene/banners/* | - | n | - |

## 7. Мапа під час бою (view, movement, fog)
| feature | role | route, place | file | anchor | shot | module |
|---|---|---|---|---|---|---|
| Move by clicking a cell (path cost м/фт, Рух bar); Колір ходу / Move colour | both | B map | map/BattleMap.tsx, turn/dock/MoveBar.tsx, map/panels/MapMoveColorPanel.tsx | battle.map | y | colour tool DM (adv) |
| Zoom, До себе / Return to token, Мінімапа, Слідкувати за ходом | both | B map corner | map/camera/MapCameraControls.tsx, MapMinimap.tsx | - (HUD block «Масштаб карти») | y | - |
| Двері: Відчинити/Зачинити (players, own turn); Замкнути/Відімкнути (DM) | both | B click door | map/edges/DoorMenu.tsx | - | y | - |
| Туман війни / Fog of war: Вимкнено/Відкривати/Зір героїв, brushes, Памʼятати досліджене, Ділитися зором, Перегляд як гравець | dm (players see the result) | B palette > environment (adv); rows also in settings | map/fog/MapFogControls.tsx, scene/top/FogViewRows.tsx | - | y | - |
| Cover, obstacles, difficult terrain, hazards, barriers, darkness visibility | both | B map | map/grid/GridHazards.tsx, hazard-fx/* | - | y | cover vs effects: d20 |
| Zone moves «Пересунути «…»» (spell zones, eye sensor), Без витрат correction | both | B above dock | turn/TurnMapControls.tsx, map/fog/MapSensorsLayer.tsx | - | y | spell data |

## 8. Хід і дії
| feature | role | route, place | file | anchor | shot | module |
|---|---|---|---|---|---|---|
| Action dock: Атака, Магія, Вміння, Бонус, Дії, Річ, Повернутися / Attack, Magic, Ability, Bonus, Actions, Item, Return; Кінець ходу / End turn | both (on own turn; DM for units) | B bottom right (phone: bottom bar) | turn/dock/ActionDock.tsx, ActionsPopover.tsx, ActionGrid.tsx, action-tiles.ts | battle.turn-controls | y | gear/channel/ability tiles depend on system |
| Дія/Бонус/Реакція used markers | both | dock | turn/dock/DockPlate.tsx | - | n | actionEconomy.bonusAction |
| Core actions «Дії»: item list incl. shove (Повалити/Відштовхнути). Individual names not enumerated (?) | both | dock > Дії | turn/CoreActionsDialog.tsx, CoreActionList.tsx | - | n | d20 ("Основні дії 5e") |
| Бонусна дія: abilities, Атака другою рукою / Off-hand | both | dock > Бонус | wizards/BonusActionPicker.tsx | - | n | offhand |
| Інвентар / Inventory «Застосувати в бою» | both | dock > Річ | turn/GearDialog.tsx | - | n | - |
| Автозавершення ходу / Auto-end turn; countdown «Залишитись»/«Вимкнути»; turn timer | both | dock, timer | turn/MyTurnActionGrid.tsx, TurnCountdown.tsx, hud/TurnTimerBar.tsx | - | n | - |
| Підготовлена атака / Readied attack; Заклинання реакцією / Reaction spell (off turn) | player | B near dock | turn/ReadiedAttackButton.tsx, ReactionSpellButton.tsx | - | n | - |
| Aura/ability targeting: Зона аури, Оберіть клітинку на карті | both | B map | wizards/AuraZonePicker.tsx, AbilityAimPanel.tsx, MapAimPanel.tsx | - | y | abilities |

## 9. Атака
| feature | role | route, place | file | anchor | shot | module |
|---|---|---|---|---|---|---|
| Швидка атака / Quick attack (click enemy; weapon, target; Enter) | both | B card | wizards/QuickAttackCard.tsx | - | y | - |
| Майстер атаки / Attack wizard: weapon, target, roll, damage, summary; multiattack «Атака n/m» | both | B dialog | wizards/AttackWizard.tsx, attack/* | - | y | d100 path (wfrp) has no damage step |
| Dice: manual entry or Авто-кидок / Auto roll; d100 tens/units; 3D dice and hit FX | both | wizards; FX full screen | battle/hud/DiceInput.tsx, fx/BattleFxLayer.tsx, dice/DiceStage.tsx | - | y | d20/d100 |
| Result card: Влучання/Критичне/Промах/Законтрено | both | B above dock | overlays/ActionResultCard.tsx, StrikeRoll.tsx | - | y | - |
| Анімації дій on/off (disabled under Reduce motion) | both | settings; DM tools > Світ (adv) | BattleSettingsButton.tsx, dm/tools/AtmosphereBlock.tsx | - | n | - |

## 10. Заклинання в бою
| feature | role | route, place | file | anchor | shot | module |
|---|---|---|---|---|---|---|
| Книга заклинань / Spellbook, spell detail, Джерело каста, slot, Оплата, ingredients | both | dock > Магія | wizards/SpellBook.tsx, spellbook/SpellDetailPage.tsx, SpellCastDialog.tsx | - | y | system magic |
| Targets and area aiming on map, save rolls, Ланцюг | both | B map + dialog | spellbook/SpellAimPanel.tsx, SaveRolls.tsx, SpellCastPickers.tsx | - | y | - |
| DM cast: Заклинання / Spell (choose caster) | dm (adv) | DM tools > Загін | dm/dialogs/DmCasterPickerDialog.tsx | - | n | - |
| Контрзаклинання? / Counterspell?; Реакція? / React? (timed window, DM «Пропустити за гравця», «Закрити вікно») | both | B auto dialog | counter/CounterWindowDialog.tsx, ReactionWindowDialog.tsx | - | y | reaction spells/abilities |

## 11. Кидки, стани, правила систем
| feature | role | route, place | file (also systems/*/ui) | anchor | shot | module |
|---|---|---|---|---|---|---|
| Кидок: {name} / check roll (saves, scale checks e.g. Бойовий дух, extra/lost turn, Автокидок); battle pauses until resolved | both | B dock area | overlays/CheckRollDialog.tsx, CheckResultCard.tsx, CheckWaitingBanner.tsx | - | y | scales/abilities |
| Ефект критичного кидка / Critical effect choice (DM picks) | dm (player sees wait) | B dialog | d20 ui CritChoiceDialog | - | n | d20 + campaign setting |
| Кидки смерті / Death saves badge; downed; DM «Повернути / Revive» prompt | both | rows; DM bottom | systems/deathsaves/ui/battle/DeathSaveBadge.tsx, dm/DmRevivePrompt.tsx | - | y | deathsaves |
| Legendary Легендарна / Lair Лігво tiles (adv) | dm | participant toolbar | d20 LegendaryActionDialog; systems/lair/ui/index.ts | - | n | d20, lair |
| Натхнення / Inspiration reroll; «Витратити кубик натхнення?»; Обмін ініціативою | both | wizards/dialogs | systems/inspiration/ui/RerollTokenParts.tsx; d20 RiderChoiceDialog, InitiativeSwap* | - | n | inspiration, d20 |
| Momentum; Удача/Доля (Fortune/Fate reaction); Стани tests; Обставини / Situation | both | hero panel, dialogs | systems/wfrp/ui/battle/* | - | y | wfrp |
| Скерування / Channelling; Розсіяти / Dispel; Підтримка / Sustain | both | tile, hero panel | systems/wfrpmagic/ui/battle/* | - | y | wfrpmagic |
| Психологія / Psychology | both | hero panel | systems/wfrppsychology/ui/PsychologyPanel.tsx | - | n | wfrppsychology |

## 12. Журнал бою
| feature | role | route, place | file | anchor | shot | module |
|---|---|---|---|---|---|---|
| Журнал / Log drawer: filter Усі/Бій/Система, rounds, Деталі, Розклад шкоди, Розгорнути всі, Показати раніші | both | B top right button (L) | log/BattleLog.tsx, LogFilterBar.tsx, LogEntryDetails.tsx | battle.log | y | - |
| Rollback of an action (limit 100 steps active / 20 completed) | dm | log line | log/LogRollbackButton.tsx | - | y | - |

## 13. Інструменти ДМ
Panel «Інструменти ДМ / DM tools», tabs Бій / Загін / Світ / Музика / Звуки (Battle/Party/Scene/Music/Sounds); Набір дій Простий/Розширений. File: battle/dm/tools/DmToolsDrawer.tsx. Anchors: battle.dm-actions, battle.dm-party, battle.dm-music, battle.dm-soundboard.
| feature | role | place | file | anchor | shot | module |
|---|---|---|---|---|---|---|
| Кинути ініціативу / Roll initiative; Порядок / Order (adv) | dm | Бій tab | BattleBlock.tsx, dm/dialogs/InitiativeOrderDialog.tsx | battle.initiative-roll | n | - |
| Підсилити / Послабити (×1.1, adv); Скинути бій / Reset (adv) | dm | Бій tab | BattleBlock.tsx | battle.reset | n | label HP or Wounds by system |
| Додати / Add participant (hero/unit, side, quantity, cell or reserve) | dm | Загін tab | PartyBlock.tsx, dm/dialogs/AddParticipantDialog.tsx | - | y | - |
| Роздати юнітів / Deal units; Оновити з бібліотеки / Refresh (adv) | dm | Загін tab | PartyBlock.tsx | - | n | - |
| Per participant: HP (Wounds), Стани, Вбити, Видалити, Керувати (adv), У резерв (adv), scales, «Керує:» controller | dm | Загін rows; token popover | ParticipantActions.tsx, ParticipantToolbar.tsx, dm/DmConditionsDialog.tsx | battle.dm-participants | y | conditions per system |
| Резерв / Reserve: Ввести в бій, remove | dm (adv) | Загін tab; settings > Резерв | participants/ReservePanel.tsx | battle.reserve | y | - |
| Вигляд гравця / Player view (P; «Вигляд ДМ» to return; «Бачить» hero in maze); Камера / Camera follow (adv) | dm | Світ tab, top bar | AtmosphereBlock.tsx, scene/BattlePlayerViewToggle.tsx | - | y | - |

## 14. Палітра мапи (live map editing)
«Палітра мапи / Map palette», left of map. File: map/panels/MapToolPalette.tsx + palette/palette-groups.tsx. Anchor battle.map-tools. All dm, screenshot y.
| feature | notes |
|---|---|
| Поставити / Place | place a participant |
| Draw: Непрохідне, Складна, Небезпека, Стерти; Барʼєр, Стерти зону (adv) | brush settings BrushHud/BrushSettingsCard.tsx (rounds, label, damage dice) |
| Edges (adv): Стіна, Ґрати, Стерти ребро, Зруйнувати, Відновити | hidden on touch devices and in maze |
| Погода / Weather; Світло / Light; Туман / Fog (adv) | MapWeatherPicker.tsx, MapLightPicker.tsx |
| Вигляд / Look: floor texture brush, zones, Залити всю карту, lamps (Смолоскип/Ліхтар/Місяць) | map/look/LookPanel.tsx |
| Фон / Background, Рух / Motion, Колір ходу, Оновити мапу / Update map (all adv) | MapBackgroundPanel.tsx, MapMotionPanel.tsx; update needs a library map |

## 15. Лабіринт / Maze (module: maze mode; all screenshot y)
| feature | role | place | file |
|---|---|---|---|
| Згенерувати / Generate (template, difficulty, shape, size, exit); Перетасувати / Reshuffle (walls, scatter, 1 tunnel) | dm | palette «mode» group (not on phone) | battle/modes/maze/tools/MazeToolbar.tsx, dialogs/* |
| Правити: Стіни, Вихід, Телепорт, Туман, marks (arrows, cross, skull, star); Розкидати старти | dm | same | tools/MazeCellPainter.tsx, MazeEdgeEditor.tsx, MazeMarkPicker.tsx |
| Підміна / Swap (illusion); Динамічне світло; Темрява (пропуск ходів) | dm | same | dialogs/MazeIllusionDialog.tsx |
| Очима гравця / Through a player's eyes | dm | same / viewer menu | view/MazeViewerSwitch.tsx, tools/MazeViewerMenu.tsx |
| Player view: fog, limited vision, step moves, exit, teleports | player | B map | layers/*, view/MazePartyVision.tsx |

## 16. Звук і дзвінок у бою
| feature | role | place | file | anchor | shot | module |
|---|---|---|---|---|---|---|
| Музика / Music player and playlist (DM window hosts it) | both | DM tools > Музика; player: corner/strip dock | components/audio/AudioDock.tsx, battle/audio/BattleAudioProvider.tsx | music.dock | y | - |
| Саундборд / Sounds: slots 1-9, presets, library, upload/record/link | dm | DM tools > Звуки | soundboard/SoundboardPanel.tsx | battle.dm-soundboard | y | - |
| Голосовий дзвінок / Voice call, mute, camera, камери на токенах | both | B call block / palette slot; phone top bar | battle/scene/layout/BattleCallBlock.tsx, call/CallToolTile.tsx | - | y | cameras need Legend plan |

## 17. Кінець бою
| feature | role | place | file | anchor | shot | module |
|---|---|---|---|---|---|---|
| Завершити бій / End battle: Перемога/Авто/Поразка | dm | DM tools > Бій | dm/CompleteBattleDialog.tsx | - | n | - |
| «У резерві ще є вороги/союзники», «Бій чекає на план»: Ввести всіх, Вирішити план | dm | B dialog | dm/dialogs/AwaitingDmDialog.tsx | - | y | - |
| Підсумок бою / Battle summary: Шкода, Лікування, Вбивства, Отримано; Переглянути бій, Вийти в меню | both | B overlay | overlays/BattleResultScreen.tsx | - | y | XP to sheet (help text, (?)) |

## 18. Інтерфейс бою / Battle interface
| feature | role | route, place | file | anchor | shot | module |
|---|---|---|---|---|---|---|
| Editor: blocks (Раунд, Меню, Хід, Герой, Ініціатива, Панель ДМ, Інструменти карти, Дзвінок, Масштаб, Музика, Таймер, Загін, Журнал), zones, size; presets Стандарт / Більше карти / З відео; view as ДМ/Гравець; screen size; undo/redo; Порядок дій (also digit order); phones take only action order. Tabs Бій / Карта світу | dm | I (link in battle settings and from Rules) | battle-interface/InterfaceEditor.tsx, ActionOrder.tsx, components/interface-editor/* | - | y | - |

## Hotkeys (file refs relative to repo root)
| key | action | file |
|---|---|---|
| 1-9 | dock action by position | lib/hooks/battle/turn/useActionHotkeys.ts |
| Shift+1-9 | alternate variant of that action, where one exists | same |
| Q | close the actions popover | same |
| H | hide/show whole HUD | lib/hooks/battle/scene/hud/useHudVisibility.ts |
| L | open/close log | components/battle/scene/top/BattleLogButton.tsx |
| P | player view (DM) | lib/hooks/common/input/usePlayerViewKey.ts |
| M | mute mic in call | lib/hooks/call/use-call-hotkey.ts, lib/constants/media/call.ts |
| V | cameras on tokens | lib/hooks/call/use-token-cams.ts |
| 1-9 | soundboard slots while the sounds panel is mounted (overlaps the action digits; runtime behaviour not tested) | lib/hooks/soundboard/useSoundboardKeys.ts |
| Enter | attack in quick attack card | components/battle/wizards/QuickAttackCard.tsx |
| Esc | close token card, drawers, DM panel, quick attack, aiming, brush, placing, fog/terrain/look/maze tool, intro | lib/hooks/common/input/useEscape.ts and callers |
| Arrows, Enter/Space, Esc | palette flyout navigation | components/battle/map/panels/palette/palette-keys.ts |
| Arrows, Enter, Esc | placement and start zones (setup) | lib/hooks/battles/setup/placement/usePlacementInput.ts, usePlacementZones.ts |
| wheel / pinch / drag | map zoom and pan | lib/hooks/battle/camera/useCameraGestures.ts |

Note for the global search hotkey: no Cmd/Ctrl+K handler turned up in the battle code. The single-key handlers skip events with Ctrl/Meta held, so Cmd+K would not collide with them.

Existing help to replace or link: slugs dm-battle, dm-battle-plan, dm-battle-interface, player-battle (lib/onboarding/help/dm.ts, player.ts; messages/{uk,en}/help.json). The battle demo tour is in lib/onboarding/demo-tours.ts around lines 172-210. Dev-only components/battle/dev/** is excluded.
