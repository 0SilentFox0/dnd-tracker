import { z } from 'zod';

import type { Bundle, TemplateDb } from './bundle';

import { UNIT_PROFILE_GALLERY_MAX } from '@/lib/constants/content/unit-profile';
import {
    bundleProfileFactsSchema,
    bundleProfileLoreSchema,
} from '@/lib/server/profiles/bundle-schema';
import { jsonContentInput } from '@/lib/utils/common/records/json';
import { CONTENT_ID_RE } from '@/lib/utils/content/content-id';

export interface BundleUnitProfile {
    unitId: string;
    lore: unknown;
    facts: unknown;
    gallery: string[];
}

export const bundleUnitProfileSchema = z.object({
    unitId: z.string().regex(CONTENT_ID_RE),
    lore: bundleProfileLoreSchema,
    facts: bundleProfileFactsSchema,
    gallery: z.array(z.string().max(2048)).max(UNIT_PROFILE_GALLERY_MAX),
});

const toBundleProfile = (
    unitId: string,
    row: { lore: unknown; facts: unknown; gallery: unknown }
): BundleUnitProfile => ({
    unitId,
    lore: row.lore,
    facts: row.facts,
    gallery: row.gallery as string[],
});

/** Effective profiles (local row, else the published base row at the campaign's baseVersion); [] when the db has no profile delegate. */
export async function exportUnitProfiles(
    db: TemplateDb,
    campaignId: string,
    unitIds: string[],
    opts: { localOnly?: boolean } = {}
): Promise<BundleUnitProfile[]> {
    if (!db.unitProfile || unitIds.length === 0) return [];

    const out = new Map<string, BundleUnitProfile>();

    const local = await db.unitProfile.findMany({
        where: { campaignId, unitId: { in: unitIds } },
        select: { unitId: true, lore: true, facts: true, gallery: true },
        orderBy: { unitId: 'asc' },
    });

    for (const row of local) out.set(row.unitId, toBundleProfile(row.unitId, row));

    if (!opts.localOnly && db.unitProfileRelease) {
        const campaign = await db.campaign.findUnique({
            where: { id: campaignId },
            select: { baseSourceId: true, baseVersion: true },
        });

        if (campaign?.baseSourceId && campaign.baseVersion != null) {
            const base = await db.unitProfileRelease.findMany({
                where: {
                    sourceCampaignId: campaign.baseSourceId,
                    unitId: { in: unitIds.filter((id) => !out.has(id)) },
                    validFrom: { lte: campaign.baseVersion },
                    OR: [
                        { validTo: null },
                        { validTo: { gt: campaign.baseVersion } },
                    ],
                },
                select: { unitId: true, lore: true, facts: true, gallery: true },
                orderBy: { unitId: 'asc' },
            });

            for (const row of base)
                out.set(row.unitId, toBundleProfile(row.unitId, row));
        }
    }

    return unitIds.flatMap((id) => out.get(id) ?? []);
}

export const profilesOf = (
    source: Bundle,
    unitIds: ReadonlySet<string>
): BundleUnitProfile[] =>
    (source.unitProfiles ?? []).filter((p) => unitIds.has(p.unitId));

/** Upsert by (campaignId, unitId); version reset to 1. `mapId` is idMap.get(id) ?? id (layered imports keep base ids). */
export async function importUnitProfiles(
    db: TemplateDb,
    profiles: BundleUnitProfile[],
    campaignId: string,
    mapId: (sourceUnitId: string) => string
): Promise<void> {
    if (!db.unitProfile) return;

    for (const p of profiles) {
        const data = {
            lore: jsonContentInput(p.lore),
            facts: jsonContentInput(p.facts),
            gallery: jsonContentInput(p.gallery),
            version: 1,
        };

        const unitId = mapId(p.unitId);

        await db.unitProfile.upsert({
            where: { campaignId_unitId: { campaignId, unitId } },
            create: { campaignId, unitId, ...data },
            update: data,
        });
    }
}
