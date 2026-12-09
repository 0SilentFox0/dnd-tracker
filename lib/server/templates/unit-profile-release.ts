import type { Prisma } from '@prisma/client';

import type { BundleUnitProfile } from './unit-profiles';

import { hashJson } from '@/lib/utils/battle/store/stable-json';
import { jsonContentInput } from '@/lib/utils/common/json';

const CHUNK = 200;

export const profileHash = (
    p: Pick<BundleUnitProfile, 'lore' | 'facts' | 'gallery'>
): string => hashJson({ lore: p.lore, facts: p.facts, gallery: p.gallery });

export interface ProfileReleasePlan {
    inserts: BundleUnitProfile[];
    closes: string[];
    /** Newest validFrom among the open rows. */
    latest: number;
}

export async function planProfileRelease(
    db: Prisma.TransactionClient,
    templateId: string,
    current: BundleUnitProfile[]
): Promise<ProfileReleasePlan> {
    const open = await db.unitProfileRelease.findMany({
        where: { sourceCampaignId: templateId, validTo: null },
        select: { unitId: true, validFrom: true, lore: true, facts: true, gallery: true },
    });

    const openHashes = new Map(
        open.map((row) => [
            row.unitId,
            profileHash({
                lore: row.lore,
                facts: row.facts,
                gallery: row.gallery as string[],
            }),
        ])
    );

    const now = new Map(current.map((p) => [p.unitId, profileHash(p)]));

    return {
        latest: open.reduce((max, row) => Math.max(max, row.validFrom), 0),
        inserts: current.filter(
            (p) => openHashes.get(p.unitId) !== now.get(p.unitId)
        ),
        closes: [...openHashes]
            .filter(([unitId, hash]) => now.get(unitId) !== hash)
            .map(([unitId]) => unitId),
    };
}

export async function applyProfileRelease(
    db: Prisma.TransactionClient,
    templateId: string,
    plan: ProfileReleasePlan,
    version: number
): Promise<void> {
    for (let i = 0; i < plan.closes.length; i += CHUNK)
        await db.unitProfileRelease.updateMany({
            where: {
                sourceCampaignId: templateId,
                validTo: null,
                unitId: { in: plan.closes.slice(i, i + CHUNK) },
            },
            data: { validTo: version },
        });

    for (let i = 0; i < plan.inserts.length; i += CHUNK)
        await db.unitProfileRelease.createMany({
            data: plan.inserts.slice(i, i + CHUNK).map((p) => ({
                sourceCampaignId: templateId,
                unitId: p.unitId,
                lore: jsonContentInput(p.lore),
                facts: jsonContentInput(p.facts),
                gallery: jsonContentInput(p.gallery),
                validFrom: version,
            })),
        });
}
