# Бібліотека музики

Треки кампанії (`campaign_tracks`), їхні категорії, обране й плейлисти. Плеєр у бою/показі — [show.md](show.md), CRUD треків — фабрика контенту ([content-api.md](content-api.md), `lib/server/content/resources/tracks.ts`).

## Дані

- `campaign_tracks.category TEXT NULL` — вільна назва категорії. Читання з запасним варіантом: порожня категорія береться з префікса назви (`«Група - Назва»`, `trackGroupName`); бойові треки HoMM (`BATTLE_TITLE_KEYWORD`) йдуть у службову групу `__battle`, без префікса — `__other`. Усе читання йде через `trackCategoryOf(track)` / `trackLabelOf(track)` (`lib/utils/audio/playlist-groups.ts`), а не через `title` напряму.
- `campaign_tracks.isFavorite BOOLEAN` — стан кампанії, **не входить у базову модель** (`campaign_tracks_base` має лише `category`); у шарах контенту поле лежить у `NOT_HASHED` (`lib/db/layer/config.ts`), тож перемикання зірочки не рахується зміною відносно шаблону.
- `campaign_track_playlists` (`campaignId`, `name`, `sortOrder`) і `campaign_track_playlist_items` (`playlistId`, `trackId`, `sortOrder`, PK за парою), каскадне видалення playlist → items; обидві таблиці з RLS. `trackId` — публічний id треку (у шаровій кампанії це base id) без FK на `campaign_tracks`, бо та таблиця шарова; видалення треку прибирає його items у `tracksResource.remove`. `isFavorite` — поле кампанії, у бандли шаблонів не потрапляє (`EXCLUDED_COLUMNS`). Міграція expand-only.
- Плейлисти **не копіюються** між кампаніями (ні в копіюванні контенту, ні в шаблонах); категорії копіюються з треками. Міграція шаблонів на `category` відкладена до наступної публікації — до того шаблони живуть на префіксі назви.

## Маршрути

`app/api/campaigns/[id]/track-playlists` (GET, POST) і `.../[playlistId]` (PATCH — перейменування, DELETE, PUT — повний список треків у порядку); хендлери — `lib/server/audio/playlist-handlers.ts`. Клієнт: `lib/api/track-playlists.ts` → `useTrackPlaylists`, `useToggleFavorite` (`lib/hooks/music`). Категорія й `isFavorite` змінюються звичайним PATCH треку.

## UI

- Сторінка `dm/music`: `useMusicPage` + `useMusicCollections` (`lib/hooks/music`), `MusicRail` (рейка категорій/обране/плейлисти на `GroupRail`), `PlaylistBar`, `PlaylistNameDialog`, `AddTrackMenu`. Частини в `components/music/`: `MusicTracks` (секції за категоріями або один список, дії картки), `MusicToolbar` (пошук, сортування), `MusicDialogs`, `useMusicBanner` (статистика банера).
- Треки: `components/music/track/` — `TrackCollection` → `TrackSection` → `TrackCard` (лише сітка: 2 колонки від 1100px, 1 на телефоні; кадр `.hud-frame-card`/`-lit` з `components/hud/hud.css`) з `TrackSectionHeader` (медальйон, лічильник, `.orn`); `TrackPlayButton`, `TrackMeta`, `TrackMenu`, `TrackActionButtons`; іконка категорії — `TrackCategoryIcon` + `trackCategoryIconKey` (`lib/constants/media/music-categories.ts`, ключові слова uk записані `\u`-escape, щоб не потрапляти в i18n-виключення).
- Плеєр бою (`components/audio/DmPlaylist.tsx`) і вибір треку в показі (`components/music/TrackPicker.tsx`) групують і підписують треки теж через `trackCategoryOf`/`trackLabelOf`; фільтри обраного/плейлистів у бойовому плеєрі не додані.
- Маркери демо-туру `music.library|play|source` лишилися (`source` — бейдж джерела першого треку з посиланням).
- Замінені `TrackGroups`/`TrackList`.
- Список категорій у datalist полів треку (`listGroupPrefixes`, `lib/utils/audio/playlist-groups.ts`) іде через `trackCategoryOf`: без бойових префіксів рас (`__battle`, `__other` відкидаються).
