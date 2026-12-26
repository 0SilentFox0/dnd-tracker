import type { Prisma } from '@prisma/client';

import {
    applyProfileDiff,
    diffProfiles,
    type ProfileReleasePlan,
} from '@/lib/server/profiles/release';
import type { BundleSpellProfile } from '@/lib/server/templates/spell-profiles';
import { jsonContentInput } from '@/lib/utils/common/records/json';

export { profileHash as spellProfileHash } from '@/lib/server/profiles/release';

export type SpellProfileReleasePlan = ProfileReleasePlan<BundleSpellProfile>;

export async function planSpellProfileRelease(
    db: Prisma.TransactionClient,
    templateId: string,
    current: BundleSpellProfile[]
): Promise<SpellProfileReleasePlan> {
    const open = await db.spellProfileRelease.findMany({
        where: { sourceCampaignId: templateId, validTo: null },
        select: {
            spellId: true,
            validFrom: true,
            lore: true,
            facts: true,
            gallery: true,
        },
    });

    return diffProfiles(
        open.map((row) => ({ ...row, id: row.spellId })),
        current,
        (p) => p.spellId
    );
}

export function applySpellProfileRelease(
    db: Prisma.TransactionClient,
    templateId: string,
    plan: SpellProfileReleasePlan,
    version: number
): Promise<void> {
    return applyProfileDiff(plan, {
        close: (ids) =>
            db.spellProfileRelease.updateMany({
                where: {
                    sourceCampaignId: templateId,
                    validTo: null,
                    spellId: { in: ids },
                },
                data: { validTo: version },
            }),
        insert: (profiles) =>
            db.spellProfileRelease.createMany({
                data: profiles.map((p) => ({
                    sourceCampaignId: templateId,
                    spellId: p.spellId,
                    lore: jsonContentInput(p.lore),
                    facts: jsonContentInput(p.facts),
                    gallery: jsonContentInput(p.gallery),
                    validFrom: version,
                })),
            }),
    });
}
