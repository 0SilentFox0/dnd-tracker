import { type Prisma } from '@prisma/client';

import 'server-only';
import { prisma } from '@/lib/db';
import { backgroundOf } from '@/lib/server/battle-maps/background-cleanup';
import { campaignMapMaxSide } from '@/lib/server/battle-maps/campaign-limits';
import {
    copiedHeader,
    type CopiedMapFiles,
    copiedTerrain,
    copyMapFiles,
    terrainFilesOf,
} from '@/lib/server/battle-maps/map-files';
import { getCampaignPlan } from '@/lib/server/billing/entitlements';
import { limitsOf } from '@/lib/utils/billing/plan';
import { asRecord } from '@/lib/utils/common/records/json';

export type MapCopySkipReason =
    | 'exists'
    | 'limit'
    | 'file-failed'
    | 'not-found'
    | 'error';

export interface CopyMapsResult {
    created: Array<{ id: string; name: string }>;
    skipped: Array<{ name: string; reason: MapCopySkipReason }>;
}

const normalized = (name: string) => name.trim().toLowerCase();

type SourceMap = Prisma.BattleMapGetPayload<{
    include: { chunks: true; art: true; terrain: true };
}>;

/** Null when the target reached its map limit meanwhile. */
const createCopy = (
    map: SourceMap,
    files: CopiedMapFiles,
    target: { campaignId: string; mapLimit: number }
) =>
    prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`battle-map-create:${target.campaignId}`}))`;

        const count = await tx.battleMap.count({
            where: { campaignId: target.campaignId },
        });

        if (count >= target.mapLimit) return null;

        const background = backgroundOf(map.header);

        const bakedUrl =
            background && map.art?.bakedUrl === background
                ? files.urlOf(background)
                : null;

        return tx.battleMap.create({
            data: {
                campaignId: target.campaignId,
                name: map.name,
                cols: map.cols,
                rows: map.rows,
                header: copiedHeader(
                    asRecord(map.header),
                    files
                ) as Prisma.InputJsonObject,
                mapVersion: 1,
                ...(map.art && {
                    art: {
                        create: {
                            scene: map.art.scene as Prisma.InputJsonValue,
                            sceneVersion: 1,
                            bakedUrl,
                            bakedAt: bakedUrl ? new Date() : null,
                            bakedSceneVersion: bakedUrl ? 1 : null,
                        },
                    },
                }),
                ...(map.terrain && {
                    terrain: {
                        create: copiedTerrain(map.terrain, background, files),
                    },
                }),
                chunks: {
                    create: map.chunks.map((c) => ({
                        cx: c.cx,
                        cy: c.cy,
                        data: c.data,
                        ...(c.tileLayers === null
                            ? {}
                            : {
                                  tileLayers:
                                      c.tileLayers as Prisma.InputJsonValue,
                              }),
                    })),
                },
            },
            select: { id: true },
        });
    });

export async function copyMaps(args: {
    sourceCampaignId: string;
    targetCampaignId: string;
    ids: string[];
    dryRun?: boolean;
}): Promise<CopyMapsResult> {
    const { sourceCampaignId, targetCampaignId, dryRun } = args;

    const result: CopyMapsResult = { created: [], skipped: [] };

    const sources = await prisma.battleMap.findMany({
        where: { campaignId: sourceCampaignId, id: { in: args.ids } },
        include: { chunks: true, art: true, terrain: true },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });

    const found = new Set(sources.map((m) => m.id));

    for (const id of new Set(args.ids))
        if (!found.has(id))
            result.skipped.push({ name: id, reason: 'not-found' });

    if (sources.length === 0) return result;

    const [existing, maxSide, startCount, plan] = await Promise.all([
        prisma.battleMap.findMany({
            where: { campaignId: targetCampaignId },
            select: { name: true },
        }),
        campaignMapMaxSide(targetCampaignId),
        prisma.battleMap.count({ where: { campaignId: targetCampaignId } }),
        getCampaignPlan(targetCampaignId),
    ]);

    const mapLimit = limitsOf(plan).battleMaps;

    const names = new Set(existing.map((m) => normalized(m.name)));

    let count = startCount;

    for (const map of sources) {
        const skip = (reason: MapCopySkipReason) =>
            result.skipped.push({ name: map.name, reason });

        if (names.has(normalized(map.name))) {
            skip('exists');

            continue;
        }

        if (
            count >= mapLimit ||
            Math.max(map.cols, map.rows) > maxSide
        ) {
            skip('limit');

            continue;
        }

        if (dryRun) {
            names.add(normalized(map.name));

            count += 1;

            result.created.push({ id: '', name: map.name });

            continue;
        }

        const files = await copyMapFiles(sourceCampaignId, targetCampaignId, [
            backgroundOf(map.header),
            ...terrainFilesOf(map.header, map.terrain),
        ]);

        if (!files) {
            skip('file-failed');

            continue;
        }

        try {
            const created = await createCopy(map, files, {
                campaignId: targetCampaignId,
                mapLimit,
            });

            if (!created) {
                await files.discard();
                skip('limit');

                continue;
            }

            names.add(normalized(map.name));

            count += 1;

            result.created.push({ id: created.id, name: map.name });
        } catch (error) {
            await files.discard();

            console.error('copyMaps row failed', map.id, error);

            skip('error');
        }
    }

    return result;
}
