import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const sql = readFileSync(
    path.resolve(
        __dirname,
        '../migrations/20270110000000_track_categories_playlists/migration.sql'
    ),
    'utf8'
);

describe('track categories and playlists migration', () => {
    it('is expand-only: no DROP, no ALTER COLUMN, new columns nullable or defaulted', () => {
        expect(sql).not.toMatch(/\bDROP\b/i);
        expect(sql).not.toMatch(/ALTER COLUMN/i);
        expect(sql).toMatch(
            /ALTER TABLE "campaign_tracks" ADD COLUMN "category" TEXT;/
        );
        expect(sql).toMatch(
            /ADD COLUMN "isFavorite" BOOLEAN NOT NULL DEFAULT false;/
        );
        expect(sql).toMatch(
            /ALTER TABLE "campaign_tracks_base" ADD COLUMN "category" TEXT;/
        );
    });

    it('playlists cascade from the campaign, items cascade from playlist and keep no FK to the layered tracks table', () => {
        expect(sql).toMatch(/CREATE TABLE "campaign_track_playlists"/);
        expect(sql).toMatch(
            /CREATE INDEX "campaign_track_playlists_campaign_id_sort_order_idx" ON "campaign_track_playlists"\("campaign_id", "sort_order"\)/
        );
        expect(sql).toMatch(
            /PRIMARY KEY \("playlist_id","track_id"\)/
        );
        expect(sql).toMatch(
            /_campaign_id_fkey" FOREIGN KEY \("campaign_id"\) REFERENCES "campaigns"\("id"\) ON DELETE CASCADE/
        );
        expect(sql).toMatch(
            /_playlist_id_fkey" FOREIGN KEY \("playlist_id"\) REFERENCES "campaign_track_playlists"\("id"\) ON DELETE CASCADE/
        );
        expect(sql).not.toMatch(/_track_id_fkey/);
        expect(sql).toMatch(/INDEX "campaign_track_playlist_items_track_id_idx"/);
    });

    it.each(['campaign_track_playlists', 'campaign_track_playlist_items'])(
        'enables RLS on %s',
        (table) => {
            expect(sql).toContain(
                `ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY;`
            );
        }
    );
});
