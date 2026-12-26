import { WORLD_MAPS_BUCKET } from '@/lib/constants/campaign/world';
import { bucketObjectPath } from '@/lib/utils/common/image-url';

export interface WorldMapRow {
    id: string;
    campaignId: string;
    imageUrl: string;
    width: number;
    height: number;
}

export interface TerrainArtRow {
    scene: { masks?: string[] } & Record<string, unknown>;
    sceneVersion: number;
    bakedUrl: string | null;
    bakedSceneVersion: number | null;
    animUrl: string | null;
}

export type MarkerRow = Record<string, unknown>;

export interface BackupFile {
    url: string;
    path: string;
    sha256: string;
}

export interface BackupManifest {
    mapId: string;
    campaignId: string;
    takenAt: string;
    worldMap: { imageUrl: string; width: number; height: number };
    terrainArt: TerrainArtRow | null;
    markers: MarkerRow[];
    files: BackupFile[];
}

export const MANIFEST_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export function filesToBackup(
    map: Pick<WorldMapRow, 'imageUrl'>,
    art: TerrainArtRow | null
): string[] {
    const urls = [
        map.imageUrl,
        art?.bakedUrl,
        art?.animUrl,
        ...(art?.scene.masks ?? []),
    ];

    return [...new Set(urls.filter((u): u is string => !!u))];
}

export function protectPlan(
    map: Pick<WorldMapRow, 'campaignId' | 'imageUrl'>,
    newKey: string
): { copyFrom: string; copyTo: string; setImageUrl: string } {
    const copyFrom = bucketObjectPath(map.imageUrl, WORLD_MAPS_BUCKET);

    if (!copyFrom) throw new Error('imageUrl is not in the world-maps bucket');

    const ext = copyFrom.split('.').pop();

    const copyTo = `${map.campaignId}/${newKey}.${ext}`;

    const marker = `/${WORLD_MAPS_BUCKET}/`;

    const at = map.imageUrl.indexOf(marker);

    return {
        copyFrom,
        copyTo,
        setImageUrl: `${map.imageUrl.slice(0, at + marker.length)}${copyTo}`,
    };
}

export interface RestoreState {
    worldMap: { imageUrl: string; width: number; height: number };
    hasTerrainArt: boolean;
    missingUrls: string[];
}

export interface RestoreActions {
    deleteTerrainArt: boolean;
    setWorldMap: BackupManifest['worldMap'] | null;
    copy: { copyFrom: string; copyTo: string } | null;
    reupload: string[];
}

// The local row must never point at the original: prod references it and a local bake would delete it.
export function restorePlan(
    manifest: Pick<BackupManifest, 'worldMap' | 'campaignId'>,
    current: RestoreState,
    newKey: string
): RestoreActions {
    const want = manifest.worldMap;

    const have = current.worldMap;

    const reupload = current.missingUrls.includes(want.imageUrl) ? [want.imageUrl] : [];

    const settled =
        have.imageUrl !== want.imageUrl &&
        have.width === want.width &&
        have.height === want.height &&
        !current.hasTerrainArt;

    if (settled) return { deleteTerrainArt: false, setWorldMap: null, copy: null, reupload };

    const { copyFrom, copyTo, setImageUrl } = protectPlan(
        { campaignId: manifest.campaignId, imageUrl: want.imageUrl },
        newKey
    );

    return {
        deleteTerrainArt: current.hasTerrainArt,
        setWorldMap: { imageUrl: setImageUrl, width: want.width, height: want.height },
        copy: { copyFrom, copyTo },
        reupload,
    };
}

export function isFreshManifest(
    manifest: Pick<BackupManifest, 'mapId' | 'takenAt'>,
    mapId: string,
    now: Date,
    maxAgeMs = MANIFEST_MAX_AGE_MS
): boolean {
    const age = now.getTime() - Date.parse(manifest.takenAt);

    return manifest.mapId === mapId && age >= 0 && age <= maxAgeMs;
}

export const backupDirName = (mapId: string, now: Date) =>
    `${mapId}-${now.toISOString().slice(0, 19).replace(/:/g, '').replace('T', '-')}`;
