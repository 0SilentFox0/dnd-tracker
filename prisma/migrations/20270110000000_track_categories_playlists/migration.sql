ALTER TABLE "campaign_tracks" ADD COLUMN "category" TEXT;

ALTER TABLE "campaign_tracks" ADD COLUMN "isFavorite" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "campaign_tracks_base" ADD COLUMN "category" TEXT;

CREATE TABLE "campaign_track_playlists" (
    "id" TEXT NOT NULL,
    "campaign_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "campaign_track_playlists_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "campaign_track_playlist_items" (
    "playlist_id" TEXT NOT NULL,
    "track_id" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "campaign_track_playlist_items_pkey" PRIMARY KEY ("playlist_id","track_id")
);

CREATE INDEX "campaign_track_playlists_campaign_id_sort_order_idx" ON "campaign_track_playlists"("campaign_id", "sort_order");

CREATE INDEX "campaign_track_playlist_items_track_id_idx" ON "campaign_track_playlist_items"("track_id");

ALTER TABLE "campaign_track_playlists" ADD CONSTRAINT "campaign_track_playlists_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "campaign_track_playlist_items" ADD CONSTRAINT "campaign_track_playlist_items_playlist_id_fkey" FOREIGN KEY ("playlist_id") REFERENCES "campaign_track_playlists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "campaign_track_playlist_items" ADD CONSTRAINT "campaign_track_playlist_items_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "campaign_tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "campaign_track_playlists" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "campaign_track_playlist_items" ENABLE ROW LEVEL SECURITY;
