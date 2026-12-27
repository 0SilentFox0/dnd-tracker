import { z } from 'zod';

import type { Bundle, TemplateDb } from './bundle';

import { SPELL_PROFILE_GALLERY_MAX } from '@/lib/constants/spells/profile';
import {
    bundleProfileFactsSchema,
    bundleProfileLoreSchema,
} from '@/lib/server/profiles/bundle-schema';
import { jsonContentInput } from '@/lib/utils/common/records/json';
import { CONTENT_ID_RE } from '@/lib/utils/content/content-id';

export interface BundleSpellProfile {
    spellId: string;
    lore: unknown;
    facts: unknown;
    gallery: string[];
}

export const bundleSpellProfileSchema = z.object({
    spellId: z.string().regex(CONTENT_ID_RE),
    lore: bundleProfileLoreSchema,
    facts: bundleProfileFactsSchema,
    gallery: z.array(z.string().max(2048)).max(SPELL_PROFILE_GALLERY_MAX),
});

const toBundleProfile = (
    spellId: string,
    row: { lore: unknown; facts: unknown; gallery: unknown }
): BundleSpellProfile => ({
    spellId,
    lore: row.lore,
    facts: row.facts,
    gallery: row.gallery as string[],
});

/** Effective profiles (local row, else the published base row at the campaign's baseVersion); [] when the db has no profile delegate. */
export async function exportSpellProfiles(
    db: TemplateDb,
    campaignId: string,
    spellIds: string[],
    opts: { localOnly?: boolean } = {}
): Promise<BundleSpellProfile[]> {
    if (!db.spellProfile || spellIds.length === 0) return [];

    const out = new Map<string, BundleSpellProfile>();

    const local = await db.spellProfile.findMany({
        where: { campaignId, spellId: { in: spellIds } },
        select: { spellId: true, lore: true, facts: true, gallery: true },
        orderBy: { spellId: 'asc' },
    });

    for (const row of local) out.set(row.spellId, toBundleProfile(row.spellId, row));

    if (!opts.localOnly && db.spellProfileRelease) {
        const campaign = await db.campaign.findUnique({
            where: { id: campaignId },
            select: { baseSourceId: true, baseVersion: true },
        });

        if (campaign?.baseSourceId && campaign.baseVersion != null) {
            const base = await db.spellProfileRelease.findMany({
                where: {
                    sourceCampaignId: campaign.baseSourceId,
                    spellId: { in: spellIds.filter((id) => !out.has(id)) },
                    validFrom: { lte: campaign.baseVersion },
                    OR: [
                        { validTo: null },
                        { validTo: { gt: campaign.baseVersion } },
                    ],
                },
                select: { spellId: true, lore: true, facts: true, gallery: true },
                orderBy: { spellId: 'asc' },
            });

            for (const row of base)
                out.set(row.spellId, toBundleProfile(row.spellId, row));
        }
    }

    return spellIds.flatMap((id) => out.get(id) ?? []);
}

export const spellProfilesOf = (
    source: Bundle,
    spellIds: ReadonlySet<string>
): BundleSpellProfile[] =>
    (source.spellProfiles ?? []).filter((p) => spellIds.has(p.spellId));

/** Upsert by (campaignId, spellId); version reset to 1. `mapId` is idMap.get(id) ?? id (layered imports keep base ids). */
export async function importSpellProfiles(
    db: TemplateDb,
    profiles: BundleSpellProfile[],
    campaignId: string,
    mapId: (sourceSpellId: string) => string
): Promise<void> {
    if (!db.spellProfile) return;

    for (const p of profiles) {
        const data = {
            lore: jsonContentInput(p.lore),
            facts: jsonContentInput(p.facts),
            gallery: jsonContentInput(p.gallery),
            version: 1,
        };

        const spellId = mapId(p.spellId);

        await db.spellProfile.upsert({
            where: { campaignId_spellId: { campaignId, spellId } },
            create: { campaignId, spellId, ...data },
            update: data,
        });
    }
}
