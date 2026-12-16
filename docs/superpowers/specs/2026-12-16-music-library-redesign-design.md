# Редизайн бібліотеки музики (`/dm/music`) — спека

Затверджений план власника: `~/.claude/plans/users-silentfox-desktop-screenshot-2026-peaceful-sloth.md`.
Референс: `~/Desktop/Screenshot 2026-12-16 at 19.55.22.png`.

## Мета
Сторінка музики виглядає як каталог: ліва колонка з категоріями й лічильниками, «Обране» і плейлисти,
секції за категоріями з горизонтальними картками треків, «Усі →», сортування, сітка/список, пошук, банер.

## Рішення
- **Категорія** — окрема колонка `campaign_tracks.category` (nullable). Масового переписування немає:
  `trackCategoryOf(track) = track.category ?? trackGroupName(track.title)`, `trackLabelOf` знімає префікс,
  поки `category` порожня. Префікс переїжджає в `category` під час збереження в `EditTrackDialog`.
  Бойові треки зберігають назву й зарезервований ключ `__battle`.
- **Обране** — `campaign_tracks.is_favorite` (bool, default false), у `NOT_HASHED` шару шаблонів і не в базовій моделі.
- **Плейлисти** — таблиці `campaign_track_playlists` + `campaign_track_playlist_items` (PK `(playlist_id, track_id)`),
  рукописний CRUD поза `ContentKind`: `GET/POST /track-playlists`, `PATCH/DELETE/PUT(items) /track-playlists/[playlistId]`, лише DM.
  Ліміту білінгу немає. Плейлисти не копіюються між кампаніями (фіксуємо в docs).
- **Фону немає**, арт — у `CatalogBanner` через `<CatalogArt name="music" />` (`public/catalog/music-banner.webp`).

## Що переиспользуємо
`CatalogShell`, `CatalogBanner`, `CatalogArt`, `GroupRail` (+`RailDrop`, select на телефоні), `SearchInput`,
`EmptyState`/`SearchEmptyState`, `ContentCopyButton`, `UploadTrackButton`, `AddYoutubeTrackDialog`, `EditTrackDialog`,
`TrackTitleInput`, `HudCard`, `SelectField`, хуки `useTrackPreview`, `usePlaylistView` (`lib/hooks/audio`, розширюємо),
`useMusicLibrary`, `useSearch`; іконки `react-icons/gi`. Нове: `TrackCard`, `TrackRow`, `TrackSection`, `MusicRail`,
`lib/constants/music-categories.ts` (ключові слова → ключ іконки). `TrackGroups`/`TrackList` видаляються.

## UI (коротко)
Шапка (назва, «N з M треків», копіювання, золота «Додати трек» з меню Файл/YouTube) → банер зі статистикою
(треків, категорій, тривалість, в обраному) → тулбар (пошук, сортування Порядок/Назва/Тривалість, сітка/список
у `localStorage` з try/catch) → колонка (Усі, категорії, Обране, Плейлисти + «Новий плейлист»; drop трека на
плейлист = додати, на категорію = змінити категорію) → тіло: у режимі «Усі» секції по 8 треків з «Усі →»,
інакше повна сітка; у плейлисті ручний порядок і «Прибрати з плейлиста». `data-tour` `music.library|play|source` зберігаються.
Золото тільки для активного пункту, треку, що грає, основної дії й заповненого сердечка; цілі ≥ 40px; телефон — select + 1 колонка.

## Споживачі
`DmPlaylist` (бій) і `show/editor/TrackPicker` групують через `trackCategoryOf`/`trackLabelOf`.
Фільтри Обране/плейлисти в `DmPlaylist` — тільки якщо вміщаються (можна відкласти).

## Тести
Юніт: `trackCategoryOf`/`trackLabelOf`, `buildTrackPatch` (префікс → category), `moveTrackInGroup` за категорією,
мапінг іконок, sort/scope `usePlaylistView`. API: tracks (category, isFavorite), роути плейлистів (403 гравцю, 404 чужій
кампанії, порядок items), хеш шару не змінюється від `isFavorite`, пін-тест міграції. DOM: `TrackCard`, `MusicRail`, сторінка.

## Поза обсягом
Переписування шаблонів на `category` — під час наступної публікації наприкінці епіку; копіювання плейлистів.
