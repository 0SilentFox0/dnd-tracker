import type { Prisma } from '@prisma/client';

import type { BundleSpellProfile } from './spell-profiles';

import { hashJson } from '@/lib/utils/battle/store/stable-json';
import { jsonContentInput } from '@/lib/utils/common/json';

const CHUNK = 200;

export const spellProfileHash = (
    p: Pick<BundleSpellProfile, 'lore' | 'facts' | 'gallery'>
): string => hashJson({ lore: p.lore, facts: p.facts, gallery: p.gallery });

export interface SpellProfileReleasePlan {
    inserts: BundleSpellProfile[];
    closes: string[];
    /** Newest validFrom among the open rows. */
    latest: number;
}

export async function planSpellProfileRelease(
    db: Prisma.TransactionClient,
    templateId: string,
    current: BundleSpellProfile[]
): Promise<SpellProfileReleasePlan> {
    const open = await db.spellProfileRelease.findMany({
        where: { sourceCampaignId: templateId, validTo: null },
        select: { spellId: true, validFrom: true, lore: true, facts: true, gallery: true },
    });

    const openHashes = new Map(
        open.map((row) => [
            row.spellId,
            spellProfileHash({
                lore: row.lore,
                facts: row.facts,
                gallery: row.gallery as string[],
            }),
        ])
    );

    const now = new Map(current.map((p) => [p.spellId, spellProfileHash(p)]));

    return {
        latest: open.reduce((max, row) => Math.max(max, row.validFrom), 0),
        inserts: current.filter(
            (p) => openHashes.get(p.spellId) !== now.get(p.spellId)
        ),
        closes: [...openHashes]
            .filter(([spellId, hash]) => now.get(spellId) !== hash)
            .map(([spellId]) => spellId),
    };
}

export async function applySpellProfileRelease(
    db: Prisma.TransactionClient,
    templateId: string,
    plan: SpellProfileReleasePlan,
    version: number
): Promise<void> {
    for (let i = 0; i < plan.closes.length; i += CHUNK)
        await db.spellProfileRelease.updateMany({
            where: {
                sourceCampaignId: templateId,
                validTo: null,
                spellId: { in: plan.closes.slice(i, i + CHUNK) },
            },
            data: { validTo: version },
        });

    for (let i = 0; i < plan.inserts.length; i += CHUNK)
        await db.spellProfileRelease.createMany({
            data: plan.inserts.slice(i, i + CHUNK).map((p) => ({
                sourceCampaignId: templateId,
                spellId: p.spellId,
                lore: jsonContentInput(p.lore),
                facts: jsonContentInput(p.facts),
                gallery: jsonContentInput(p.gallery),
                validFrom: version,
            })),
        });
}
