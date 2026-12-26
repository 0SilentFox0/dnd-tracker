import type { Prisma } from '@prisma/client';

import 'server-only';
import { BATTLE_MAP_BACKGROUND_FORMATS } from '@/lib/constants/battle/map-limits';
import { backgroundOf } from '@/lib/server/battle-maps/background-cleanup';
import {
    ownedBattleMapBackgroundPath,
    removeBattleMapBackgroundFiles,
} from '@/lib/server/battle-maps/background-upload';
import { BATTLE_MAPS_BUCKET } from '@/lib/supabase/storage/battle-map-storage';
import { copyStorageObject } from '@/lib/supabase/storage/copy-object';
import { asRecord, toInputJsonObject } from '@/lib/utils/common/records/json';

type Url = string | null | undefined;

type StoredTerrain = Pick<
    Prisma.TerrainArtGetPayload<object>,
    'scene' | 'sceneVersion' | 'bakedUrl' | 'bakedSceneVersion' | 'animUrl'
>;

const animUrlOf = (header: unknown): string | null => {
    const value = asRecord(header).terrainAnimUrl;

    return typeof value === 'string' ? value : null;
};

const masksOf = (scene: unknown): string[] => {
    const { masks } = asRecord(scene);

    return Array.isArray(masks)
        ? masks.filter((m): m is string => typeof m === 'string')
        : [];
};

/** The painted terrain's own files: masks and the animation mask, without the background. */
export const terrainFilesOf = (
    header: unknown,
    terrain?: Pick<StoredTerrain, 'scene' | 'animUrl'> | null
): Url[] => [
    animUrlOf(header),
    terrain?.animUrl,
    ...masksOf(terrain?.scene),
];

const EXTENSIONS: string[] = Object.values(BATTLE_MAP_BACKGROUND_FORMATS);

export interface CopiedMapFiles {
    /** The copy's url of a source file; any other url stays as it is. */
    urlOf: (url: string) => string;
    /** Removes the copies when the row that needs them was not written. */
    discard: () => Promise<void>;
}

/** Copies the files the source campaign owns; null when one of them failed, with nothing left behind. */
export async function copyMapFiles(
    sourceCampaignId: string,
    targetCampaignId: string,
    urls: Url[]
): Promise<CopiedMapFiles | null> {
    const copies = [...new Set(urls)].flatMap((url) => {
        const from = url && ownedBattleMapBackgroundPath(sourceCampaignId, url);

        return url && from
            ? [{ url, from, ext: EXTENSIONS.find((e) => from.endsWith(`.${e}`)) }]
            : [];
    });

    if (copies.some((c) => !c.ext)) return null;

    const results = await Promise.all(
        copies.map(async ({ url, from, ext }) => {
            const to = `${targetCampaignId}/${crypto.randomUUID().replace(/-/g, '')}.${ext}`;

            return [
                url,
                await copyStorageObject(BATTLE_MAPS_BUCKET, from, to),
            ] as const;
        })
    );

    const copied = new Map(
        results.flatMap(([url, r]) => (r.ok ? [[url, r.url] as const] : []))
    );

    const discard = async () => {
        if (copied.size === 0) return;

        try {
            await removeBattleMapBackgroundFiles(targetCampaignId, [
                ...copied.values(),
            ]);
        } catch (error) {
            console.warn('[battle-map-files] cleanup failed', error);
        }
    };

    if (copied.size < copies.length) {
        console.warn(
            '[battle-map-files] copy failed',
            results.flatMap(([, r]) => (r.ok ? [] : [r.message]))
        );
        await discard();

        return null;
    }

    return { urlOf: (url) => copied.get(url) ?? url, discard };
}

export function copiedHeader<T extends object>(
    header: T,
    { urlOf }: CopiedMapFiles
): T {
    const background = backgroundOf(header);

    const animUrl = animUrlOf(header);

    return {
        ...header,
        ...(background ? { background: urlOf(background) } : {}),
        ...(animUrl ? { terrainAnimUrl: urlOf(animUrl) } : {}),
    };
}

/** The scene keeps its versions, so a bake that was behind the scene stays behind it. */
export function copiedTerrain(
    terrain: StoredTerrain,
    background: string | null,
    { urlOf }: CopiedMapFiles
): Prisma.TerrainArtUncheckedCreateWithoutBattleMapInput {
    const bakedUrl =
        background && terrain.bakedUrl === background
            ? urlOf(background)
            : null;

    return {
        scene: toInputJsonObject({
            ...asRecord(terrain.scene),
            masks: masksOf(terrain.scene).map(urlOf),
        }),
        sceneVersion: terrain.sceneVersion,
        bakedUrl,
        bakedSceneVersion: bakedUrl ? terrain.bakedSceneVersion : null,
        animUrl: terrain.animUrl && urlOf(terrain.animUrl),
    };
}
