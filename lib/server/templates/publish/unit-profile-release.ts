import type { Prisma } from '@prisma/client';

import {
    applyProfileDiff,
    diffProfiles,
    type ProfileReleasePlan,
} from '@/lib/server/profiles/release';
import type { BundleUnitProfile } from '@/lib/server/templates/unit-profiles';
import { jsonContentInput } from '@/lib/utils/common/records/json';

export { profileHash } from '@/lib/server/profiles/release';

export type UnitProfileReleasePlan = ProfileReleasePlan<BundleUnitProfile>;

export async function planProfileRelease(
    db: Prisma.TransactionClient,
    templateId: string,
    current: BundleUnitProfile[]
): Promise<UnitProfileReleasePlan> {
    const open = await db.unitProfileRelease.findMany({
        where: { sourceCampaignId: templateId, validTo: null },
        select: {
            unitId: true,
            validFrom: true,
            lore: true,
            facts: true,
            gallery: true,
        },
    });

    return diffProfiles(
        open.map((row) => ({ ...row, id: row.unitId })),
        current,
        (p) => p.unitId
    );
}

export function applyProfileRelease(
    db: Prisma.TransactionClient,
    templateId: string,
    plan: UnitProfileReleasePlan,
    version: number
): Promise<void> {
    return applyProfileDiff(plan, {
        close: (ids) =>
            db.unitProfileRelease.updateMany({
                where: {
                    sourceCampaignId: templateId,
                    validTo: null,
                    unitId: { in: ids },
                },
                data: { validTo: version },
            }),
        insert: (profiles) =>
            db.unitProfileRelease.createMany({
                data: profiles.map((p) => ({
                    sourceCampaignId: templateId,
                    unitId: p.unitId,
                    lore: jsonContentInput(p.lore),
                    facts: jsonContentInput(p.facts),
                    gallery: jsonContentInput(p.gallery),
                    validFrom: version,
                })),
            }),
    });
}
