import type { Prisma, WorldLocationPage } from '@prisma/client';

import { prisma } from '@/lib/db';
import type { RichDoc } from '@/types/scenario';
import type {
    LocationFacts,
    LocationPage,
    LocationRollTable,
} from '@/types/world-location';

const EMPTY_DOC: RichDoc = { type: 'doc', content: [] };

export const emptyLocationPage = (markerId: string): LocationPage => ({
    markerId,
    bannerUrl: null,
    gallery: [],
    kind: null,
    lore: EMPTY_DOC,
    facts: { tags: [], fields: [], text: EMPTY_DOC },
    inside: EMPTY_DOC,
    battleIds: [],
    trackIds: [],
    rollTables: [],
    version: 0,
});

export const toLocationPage = (row: WorldLocationPage): LocationPage => ({
    markerId: row.markerId,
    bannerUrl: row.bannerUrl,
    gallery: row.gallery as string[],
    kind: row.kind,
    lore: row.lore as unknown as RichDoc,
    facts: row.facts as unknown as LocationFacts,
    inside: row.inside as unknown as RichDoc,
    battleIds: row.battleIds,
    trackIds: row.trackIds,
    rollTables: row.rollTables as unknown as LocationRollTable[],
    version: row.version,
});

export async function readLocationPage(markerId: string) {
    const row = await prisma.worldLocationPage.findUnique({
        where: { markerId },
    });

    return row ? toLocationPage(row) : emptyLocationPage(markerId);
}

export type LocationPagePatch = {
    bannerUrl?: string | null;
    kind?: string | null;
    lore?: RichDoc;
    facts?: LocationFacts;
    inside?: RichDoc;
};

const toData = (patch: LocationPagePatch) => ({
    ...patch,
    lore: patch.lore as unknown as Prisma.InputJsonValue | undefined,
    facts: patch.facts as unknown as Prisma.InputJsonValue | undefined,
    inside: patch.inside as unknown as Prisma.InputJsonValue | undefined,
});

/** Returns null on a version mismatch (stale write or a concurrent first save). */
export async function saveLocationPage(
    markerId: string,
    expectedVersion: number,
    patch: LocationPagePatch
): Promise<LocationPage | null> {
    const data = toData(patch);

    if (expectedVersion === 0) {
        try {
            const row = await prisma.worldLocationPage.create({
                data: { markerId, ...data },
            });

            return toLocationPage(row);
        } catch (e) {
            if ((e as { code?: string }).code === 'P2002') return null;

            throw e;
        }
    }

    const { count } = await prisma.worldLocationPage.updateMany({
        where: { markerId, version: expectedVersion },
        data: { ...data, version: { increment: 1 } },
    });

    return count === 0 ? null : readLocationPage(markerId);
}
