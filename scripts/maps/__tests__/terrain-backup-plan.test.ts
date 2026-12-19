import { describe, expect, it } from 'vitest';

import {
    backupDirName,
    filesToBackup,
    isFreshManifest,
    protectPlan,
    restorePlan,
    type TerrainArtRow,
} from '@/scripts/maps/lib/terrain-backup-plan';

const BASE = 'https://x.supabase.co/storage/v1/object/public/world-maps';

const map = {
    id: 'm1',
    campaignId: 'camp',
    imageUrl: `${BASE}/camp/orig.webp`,
    width: 800,
    height: 600,
};

const art = (over: Partial<TerrainArtRow> = {}): TerrainArtRow => ({
    scene: { masks: [] },
    sceneVersion: 3,
    bakedUrl: null,
    bakedSceneVersion: null,
    animUrl: null,
    ...over,
});

describe('filesToBackup', () => {
    it('returns only imageUrl for a map without terrain art', () => {
        expect(filesToBackup(map, null)).toEqual([map.imageUrl]);
    });

    it('merges duplicates and skips nulls', () => {
        const a = art({
            bakedUrl: `${BASE}/camp/b.webp`,
            scene: { masks: [map.imageUrl, `${BASE}/camp/terrain/m0.png`] },
        });

        expect(filesToBackup(map, a)).toEqual([
            map.imageUrl,
            `${BASE}/camp/b.webp`,
            `${BASE}/camp/terrain/m0.png`,
        ]);
    });
});

describe('protectPlan', () => {
    it('copies into the campaign folder of the same bucket', () => {
        const p = protectPlan(map, 'abc123');

        expect(p).toEqual({
            copyFrom: 'camp/orig.webp',
            copyTo: 'camp/abc123.webp',
            setImageUrl: `${BASE}/camp/abc123.webp`,
        });
    });

    it('rejects a foreign url', () => {
        expect(() =>
            protectPlan({ ...map, imageUrl: 'https://e.com/a.webp' }, 'k')
        ).toThrow();
    });
});

describe('restorePlan', () => {
    const manifest = {
        campaignId: 'camp',
        worldMap: { imageUrl: map.imageUrl, width: 800, height: 600 },
    };

    const copied = { imageUrl: `${BASE}/camp/k1.webp`, width: 800, height: 600 };

    it('restores onto a copy of the original and deletes terrain art', () => {
        const r = restorePlan(
            manifest,
            {
                worldMap: { imageUrl: `${BASE}/camp/baked.webp`, width: 4096, height: 3072 },
                hasTerrainArt: true,
                missingUrls: [],
            },
            'k1'
        );

        expect(r).toEqual({
            deleteTerrainArt: true,
            setWorldMap: copied,
            copy: { copyFrom: 'camp/orig.webp', copyTo: 'camp/k1.webp' },
            reupload: [],
        });
    });

    it('re-protects a row that still points at the prod original', () => {
        const r = restorePlan(
            manifest,
            { worldMap: manifest.worldMap, hasTerrainArt: false, missingUrls: [] },
            'k1'
        );

        expect(r.setWorldMap).toEqual(copied);
        expect(r.copy).toEqual({ copyFrom: 'camp/orig.webp', copyTo: 'camp/k1.webp' });
    });

    it('is a no-op on an already restored map', () => {
        expect(
            restorePlan(
                manifest,
                { worldMap: copied, hasTerrainArt: false, missingUrls: [] },
                'k2'
            )
        ).toEqual({ deleteTerrainArt: false, setWorldMap: null, copy: null, reupload: [] });
    });

    it('reuploads a vanished original', () => {
        const r = restorePlan(
            manifest,
            { worldMap: manifest.worldMap, hasTerrainArt: false, missingUrls: [map.imageUrl] },
            'k1'
        );

        expect(r.reupload).toEqual([map.imageUrl]);
    });
});

describe('isFreshManifest', () => {
    const now = new Date('2026-12-19T12:00:00Z');

    it('accepts a recent manifest of the same map', () => {
        expect(isFreshManifest({ mapId: 'm1', takenAt: '2026-12-19T01:00:00Z' }, 'm1', now)).toBe(true);
    });

    it('rejects stale or foreign manifests', () => {
        expect(isFreshManifest({ mapId: 'm1', takenAt: '2026-12-17T01:00:00Z' }, 'm1', now)).toBe(false);
        expect(isFreshManifest({ mapId: 'm2', takenAt: '2026-12-19T01:00:00Z' }, 'm1', now)).toBe(false);
    });
});

it('names the backup folder by map, date and time', () => {
    expect(backupDirName('m1', new Date('2026-12-19T12:03:09Z'))).toBe('m1-2026-12-19-120309');
    expect(backupDirName('m1', new Date('2026-12-19T12:03:10Z'))).not.toBe(backupDirName('m1', new Date('2026-12-19T12:03:09Z')));
});
