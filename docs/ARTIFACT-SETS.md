# Сети артефактів

Сет об'єднує кілька артефактів кампанії. **Бонус сету** діє, лише коли персонаж **екіпірував усі** артефакти, що належать цьому сету (поле `setId` артефакта). Сети дає модуль `artifactsets` бази `d20` (`systems/artifactsets/`): у кампанії без модуля виду `artifact-sets`, його сторінки й бонусів немає.

## Створення (ДМ)

1. **Кампанія → ДМ → Сети артефактів** (`dm/system/artifact-sets`): створити сет, описати здібності повного комплекту, обрати артефакти-члени. Форма — `systems/artifactsets/ui/content/ArtifactSetForm.tsx`.
2. Або при створенні чи редагуванні артефакта обрати наявний сет у полі «Сет».

## Дані

| Поле | Зміст |
|------|-------|
| `abilities` | Бонус повного комплекту у форматі здібностей (`AbilitiesSchema`, [architecture/abilities.md](architecture/abilities.md)) |
| `setBonus` | Лише текст для довідки: `{ name?, description? }` |
| `icon` | URL іконки сету |
| `artifactIds` | Склад сету (вхідне поле API); сервер переписує `setId` артефактів (`server/content/sync-members.ts`) |

Старих ключів `setBonus` (`bonuses`, `modifiers`, `spellSlotBonus`, `passiveEffects`, `effectScope`) немає: усе, що вони вміли, описують `abilities`.

## Бій і лист

- `findSetProgress` (`systems/artifactsets/server/battle/apply-completed-sets.ts`) рахує, скільки предметів сету вдягнено; `findCompletedSets` лишає повні сети.
- Здібності повних сетів додає джерело `artifactSet` (`systems/artifactsets/rules/ability-sources.ts`) одразу після здібностей артефактів.
- Сети й склад завантажує `loadArtifactSetBattleMaps` (`load-maps.ts`), у контексті бою вони лежать в `ext.artifactsets`.

## API

- `GET/POST /api/campaigns/:id/artifact-sets`
- `GET/PATCH/DELETE /api/campaigns/:id/artifact-sets/:setId`

Обидва маршрути обслуговує спільна фабрика контенту; ресурс — `systems/artifactsets/server/content/artifact-sets.ts`, схеми — `schema.ts` поруч.

## Бібліотечні сети героїв

Шість готових сетів для героїв кампанії лежать у пакеті шаблону `heroes-homm`, а не створюються вручну через UI.

- **Дані:** `data/templates/heroes-homm/{artifact-sets,artifacts}.json` — сет (`slug`, `name`, `description`, `abilities`) і артефакти, що посилаються на нього полем `setId`; переклад — `i18n/uk.json`, іконки — `icons.json`.
- **Посів у БД:** `pnpm template import heroes-homm` оновлює шаблон, кампанію створюють із нього (для віддаленої БД додатково `--allow-remote`).
- **Іконки:** `pnpm import-artifact-icons`, потім `pnpm upload-assets-to-supabase` (bucket `artifact-icons`).
- **Бонуси — це `abilities`, а не `setBonus`:** бонус повного комплекту сету та ефекти кожного артефакта описані в уніфікованій моделі здібностей (`lib/utils/abilities/`), тому старий формат `setBonus` для бібліотечних сетів не використовується.

| Сет | Герой |
|-----|-------|
| Мрія лучника | Айвен |
| Обладунки гномських королів | Семгрун |
| Регалії Сар-Ісси | Зехір |
| Дух лева | Годрик |
| Регалії світанку | Ізабель |
| Кігті Ігг-Шайла | Раїлаг |
