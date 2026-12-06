import type { WorldLocationPage } from '@prisma/client';

import { prisma } from '@/lib/db';
import { fromJson, jsonContentInput } from '@/lib/utils/common/json';
import type { RichDoc } from '@/types/scenario';
import type {
    LocationFacts,
    LocationPage,
} from '@/types/world-location';

const EMPTY_DOC: RichDoc = { type: 'doc', content: [] };

export type LocationSubject = { markerId: string } | { enemyPinId: string };

const subjectId = (s: LocationSubject) =>
    'markerId' in s ? s.markerId : s.enemyPinId;

/** `markerId` carries the subject id: a marker, or an enemy pin for DM-only enemy pages. */
export const emptyLocationPage = (id: string): LocationPage => ({
    markerId: id,
    bannerUrl: null,
    gallery: [],
    kind: null,
    lore: EMPTY_DOC,
    facts: { tags: [], fields: [], text: EMPTY_DOC },
    inside: EMPTY_DOC,
    battleIds: [],
    trackIds: [],
    version: 0,
});

export const toLocationPage = (row: WorldLocationPage): LocationPage => ({
    markerId: row.markerId ?? row.enemyPinId ?? '',
    bannerUrl: row.bannerUrl,
    gallery: fromJson<string[]>(row.gallery),
    kind: row.kind,
    lore: fromJson<RichDoc>(row.lore),
    facts: fromJson<LocationFacts>(row.facts),
    inside: fromJson<RichDoc>(row.inside),
    battleIds: row.battleIds,
    trackIds: row.trackIds,
    version: row.version,
});

export async function readLocationPage(subject: LocationSubject) {
    const row = await prisma.worldLocationPage.findUnique({
        where: subject,
    });

    return row ? toLocationPage(row) : emptyLocationPage(subjectId(subject));
}

export async function readLocationPageMeta(subject: LocationSubject) {
    const row = await prisma.worldLocationPage.findUnique({
        where: subject,
        select: { bannerUrl: true, gallery: true, version: true },
    });

    return row
        ? { ...row, gallery: fromJson<string[]>(row.gallery) }
        : { bannerUrl: null, gallery: [], version: 0 };
}

export type LocationPagePatch = {
    bannerUrl?: string | null;
    gallery?: string[];
    kind?: string | null;
    lore?: RichDoc;
    facts?: LocationFacts;
    inside?: RichDoc;
    battleIds?: string[];
    trackIds?: string[];
};

const jsonField = <T>(v: T | undefined) =>
    v === undefined ? undefined : jsonContentInput(v);

const toData = (patch: LocationPagePatch) => ({
    ...patch,
    gallery: jsonField(patch.gallery),
    lore: jsonField(patch.lore),
    facts: jsonField(patch.facts),
    inside: jsonField(patch.inside),
});

/** Returns null on a version mismatch (stale write or a concurrent first save). */
export async function saveLocationPage(
    subject: LocationSubject,
    expectedVersion: number,
    patch: LocationPagePatch
): Promise<LocationPage | null> {
    const data = toData(patch);

    if (expectedVersion === 0) {
        try {
            const row = await prisma.worldLocationPage.create({
                data: { ...subject, ...data },
            });

            return toLocationPage(row);
        } catch (e) {
            if ((e as { code?: string }).code === 'P2002') return null;

            throw e;
        }
    }

    const { count } = await prisma.worldLocationPage.updateMany({
        where: { ...subject, version: expectedVersion },
        data: { ...data, version: { increment: 1 } },
    });

    return count === 0 ? null : readLocationPage(subject);
}
