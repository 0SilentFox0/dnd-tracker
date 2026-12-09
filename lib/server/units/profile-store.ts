import type { UnitProfile as UnitProfileRow } from '@prisma/client';

import { prisma } from '@/lib/db';
import { fromJson, jsonContentInput } from '@/lib/utils/common/json';
import type { PageFacts } from '@/types/rich-page';
import type { RichDoc } from '@/types/scenario';
import type { UnitProfile, UnitProfileValues } from '@/types/unit-profile';

const EMPTY_DOC: RichDoc = { type: 'doc', content: [] };

export const emptyUnitProfile = (unitId: string): UnitProfile => ({
    unitId,
    lore: EMPTY_DOC,
    facts: { tags: [], fields: [], text: EMPTY_DOC },
    gallery: [],
    version: 0,
});

const toProfile = (
    unitId: string,
    row: Pick<UnitProfileRow, 'lore' | 'facts' | 'gallery'>,
    version: number
): UnitProfile => ({
    unitId,
    lore: fromJson<RichDoc>(row.lore),
    facts: fromJson<PageFacts>(row.facts),
    gallery: fromJson<string[]>(row.gallery),
    version,
});

async function readBaseProfile(campaignId: string, unitId: string) {
    const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: { baseSourceId: true, baseVersion: true },
    });

    if (!campaign?.baseSourceId || campaign.baseVersion == null) return null;

    const { baseSourceId, baseVersion } = campaign;

    return prisma.unitProfileRelease.findFirst({
        where: {
            sourceCampaignId: baseSourceId,
            unitId,
            validFrom: { lte: baseVersion },
            OR: [{ validTo: null }, { validTo: { gt: baseVersion } }],
        },
    });
}

/** Local row, else (layered campaign) the published base row at its baseVersion, else empty; version 0 = no local row */
export async function readUnitProfile(
    campaignId: string,
    unitId: string
): Promise<UnitProfile> {
    const row = await prisma.unitProfile.findUnique({
        where: { campaignId_unitId: { campaignId, unitId } },
    });

    if (row) return toProfile(unitId, row, row.version);

    const base = await readBaseProfile(campaignId, unitId);

    return base ? toProfile(unitId, base, 0) : emptyUnitProfile(unitId);
}

export async function readUnitProfileVersion(
    campaignId: string,
    unitId: string
) {
    const row = await prisma.unitProfile.findUnique({
        where: { campaignId_unitId: { campaignId, unitId } },
        select: { version: true },
    });

    return row?.version ?? 0;
}

const jsonField = <T>(v: T | undefined) =>
    v === undefined ? undefined : jsonContentInput(v);

const toData = (patch: Partial<UnitProfileValues>) => ({
    lore: jsonField(patch.lore),
    facts: jsonField(patch.facts),
    gallery: jsonField(patch.gallery),
});

/** Returns null on a version mismatch (stale write or a concurrent first save). */
export async function saveUnitProfile(
    campaignId: string,
    unitId: string,
    expectedVersion: number,
    patch: Partial<UnitProfileValues>
): Promise<UnitProfile | null> {
    if (expectedVersion === 0) {
        const { lore, facts, gallery } = await readUnitProfile(
            campaignId,
            unitId
        );

        try {
            const row = await prisma.unitProfile.create({
                data: {
                    campaignId,
                    unitId,
                    ...toData({ lore, facts, gallery, ...patch }),
                },
            });

            return toProfile(unitId, row, row.version);
        } catch (e) {
            if ((e as { code?: string }).code === 'P2002') return null;

            throw e;
        }
    }

    try {
        const row = await prisma.unitProfile.update({
            where: {
                campaignId_unitId: { campaignId, unitId },
                version: expectedVersion,
            },
            data: { ...toData(patch), version: { increment: 1 } },
        });

        return toProfile(unitId, row, row.version);
    } catch (e) {
        if ((e as { code?: string }).code === 'P2025') return null;

        throw e;
    }
}
