import type { SpellProfile as SpellProfileRow } from '@prisma/client';

import { prisma } from '@/lib/db';
import { fromJson, jsonContentInput } from '@/lib/utils/common/json';
import type { PageFacts } from '@/types/rich-page';
import type { RichDoc } from '@/types/scenario';
import type { SpellProfile, SpellProfileValues } from '@/types/spell-profile';

const EMPTY_DOC: RichDoc = { type: 'doc', content: [] };

export const emptySpellProfile = (spellId: string): SpellProfile => ({
    spellId,
    lore: EMPTY_DOC,
    facts: { tags: [], fields: [], text: EMPTY_DOC },
    gallery: [],
    version: 0,
});

const toProfile = (
    spellId: string,
    row: Pick<SpellProfileRow, 'lore' | 'facts' | 'gallery'>,
    version: number
): SpellProfile => ({
    spellId,
    lore: fromJson<RichDoc>(row.lore),
    facts: fromJson<PageFacts>(row.facts),
    gallery: fromJson<string[]>(row.gallery),
    version,
});

async function readBaseProfile(campaignId: string, spellId: string) {
    const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: { baseSourceId: true, baseVersion: true },
    });

    if (!campaign?.baseSourceId || campaign.baseVersion == null) return null;

    const { baseSourceId, baseVersion } = campaign;

    return prisma.spellProfileRelease.findFirst({
        where: {
            sourceCampaignId: baseSourceId,
            spellId,
            validFrom: { lte: baseVersion },
            OR: [{ validTo: null }, { validTo: { gt: baseVersion } }],
        },
    });
}

/** Local row, else (layered campaign) the published base row at its baseVersion, else empty; version 0 = no local row */
export async function readSpellProfile(
    campaignId: string,
    spellId: string
): Promise<SpellProfile> {
    const row = await prisma.spellProfile.findUnique({
        where: { campaignId_spellId: { campaignId, spellId } },
    });

    if (row) return toProfile(spellId, row, row.version);

    const base = await readBaseProfile(campaignId, spellId);

    return base ? toProfile(spellId, base, 0) : emptySpellProfile(spellId);
}

export async function readSpellProfileVersion(
    campaignId: string,
    spellId: string
) {
    const row = await prisma.spellProfile.findUnique({
        where: { campaignId_spellId: { campaignId, spellId } },
        select: { version: true },
    });

    return row?.version ?? 0;
}

const jsonField = <T>(v: T | undefined) =>
    v === undefined ? undefined : jsonContentInput(v);

const toData = (patch: Partial<SpellProfileValues>) => ({
    lore: jsonField(patch.lore),
    facts: jsonField(patch.facts),
    gallery: jsonField(patch.gallery),
});

/** Returns null on a version mismatch (stale write or a concurrent first save). */
export async function saveSpellProfile(
    campaignId: string,
    spellId: string,
    expectedVersion: number,
    patch: Partial<SpellProfileValues>
): Promise<SpellProfile | null> {
    if (expectedVersion === 0) {
        const { lore, facts, gallery } = await readSpellProfile(
            campaignId,
            spellId
        );

        try {
            const row = await prisma.spellProfile.create({
                data: {
                    campaignId,
                    spellId,
                    ...toData({ lore, facts, gallery, ...patch }),
                },
            });

            return toProfile(spellId, row, row.version);
        } catch (e) {
            if ((e as { code?: string }).code === 'P2002') return null;

            throw e;
        }
    }

    try {
        const row = await prisma.spellProfile.update({
            where: {
                campaignId_spellId: { campaignId, spellId },
                version: expectedVersion,
            },
            data: { ...toData(patch), version: { increment: 1 } },
        });

        return toProfile(spellId, row, row.version);
    } catch (e) {
        if ((e as { code?: string }).code === 'P2025') return null;

        throw e;
    }
}
