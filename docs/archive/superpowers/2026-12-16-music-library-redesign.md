# План: редизайн бібліотеки музики

Спека: `docs/archive/superpowers/2026-12-16-music-library-redesign-design.md`. Деталі по файлах — у затвердженому
плані `~/.claude/plans/users-silentfox-desktop-screenshot-2026-peaceful-sloth.md` (розділи «Частина 1/2/3», «Тести»).
Worktree: `/Users/silentfox/Work/dnd-tracker-music`, гілка `feat/music-library-redesign`. Виконання: Sonnet, один диспатч на частину,
коміт наприкінці кожної частини. Тести під час роботи — тільки `pnpm test:related`/`test:changed`; повний прогін — один раз у кінці.

## Частина 1 — дані
**Файли:** `prisma/migrations/20270110000000_track_categories_playlists/migration.sql`, `prisma/schema/core.prisma`,
`scripts/db/gen-base-models.ts` (виключити `isFavorite`), `lib/db/layer/config.ts` (`NOT_HASHED += isFavorite`),
`lib/utils/audio/{playlist-groups,track-edit,order}.ts`, `types/audio.ts`, `lib/schemas/music.ts`,
`lib/server/content/resources/tracks.ts`, `lib/server/audio/track-store.ts`,
`app/api/campaigns/[id]/track-playlists/{route.ts,[playlistId]/route.ts}` + хелпер/схеми, `lib/api/track-playlists.ts`,
`lib/hooks/music/{useTrackPlaylists.ts,keys.ts,index.ts}`, хук фаворита (оптимістичний `update({ isFavorite })`),
`lib/server/demo/seed/extras.ts` (категорії демо-треків).

**Сигнатури:**
- `trackCategoryOf(t: Pick<CampaignTrack,'title'|'category'>): string | null`; `trackLabelOf(t): string`.
- `buildTrackPatch` → при порожній `category` і префіксі в назві повертає `{ title: label, category: prefix }`.
- `TrackPlaylist { id; name; sortOrder; trackIds: string[] }`.
- Роути: `GET` → `TrackPlaylist[]`; `POST {name}` → `TrackPlaylist`; `PATCH {name}`; `DELETE`; `PUT {trackIds}` (повний порядок,
  треки іншої кампанії → 400/404). Усе через `requireDM`, `parseBody`, `loadOwned`, `errorResponse` (тексти в `api-errors.ts`/i18n).

**Тести:** пін-тест міграції (RLS для обох таблиць, expand-only), `playlist-groups` (fallback, бойові назви), `track-edit`,
`order` за категорією, `tracks-api` (category/isFavorite), роути плейлистів (403/404/порядок), хеш шару незмінний від `isFavorite`.
Після міграції: `pnpm exec prisma migrate dev` на локальній БД, `prisma generate`, `gen-base-models`.

## Частина 2 — UI сторінки
**Файли:** `app/(app)/campaigns/[id]/dm/music/page-client.tsx` (на `CatalogShell`), `components/music/{TrackCard,TrackRow,TrackSection,MusicRail,TrackCategoryIcon}.tsx`,
`lib/constants/music-categories.ts`, `lib/hooks/audio/usePlaylistView.ts` (`sort`, `view`, `scope: all|category|favorites|playlist`),
`components/music/EditTrackDialog.tsx` (поле «Категорія», комбобокс), видалення `TrackGroups.tsx`/`TrackList.tsx` і їхніх тестів,
скелетон `components/music/skeleton` під нову розкладку. Компоненти ≤ ~7 пропсів, дії групою `actions={{...}}`; без `fetch` у компонентах.

**Тести:** мапінг іконок, sort/scope `usePlaylistView`, DOM `TrackCard` (play/pause, сердечко, меню), `MusicRail` (лічильники, вибір),
сторінка (секції, «Усі →»). Ключі i18n — одразу в `messages/{uk,en}/music.json` (обидві мови).

## Частина 3 — споживачі, i18n, документація
**Файли:** `components/audio/DmPlaylist.tsx`, `components/show/editor/TrackPicker.tsx` (через `trackCategoryOf`/`trackLabelOf`),
`lib/onboarding/whats-new.ts` + `messages/{uk,en}/whatsNew.json`, `docs/architecture/*` (розділ треків: `category`, плейлисти,
`NOT_HASHED`, плейлисти не копіюються), `docs/STATUS.md`. Перевірити тур демо музики (`data-tour`).

## Фінал (контролер)
Opus-рев'ю диффу гілки → фікси (Sonnet) → `/simplify` (1 агент) → повний `pnpm test:run` + `tsc` + lint по теках →
`next build && next start -p 3100`, жива перевірка (Sonnet + браузер) за чеклістом з затвердженого плану → без пушу; спитати про preview.
