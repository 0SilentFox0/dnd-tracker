#!/usr/bin/env tsx
/**
 * Fills the `talentStats` cache (passive `modifyStat wfrpX flat` talents) on existing wfrp heroes. Additive: only that key is touched; a second run writes nothing.
 * Dry run by default (--dry-run is accepted too); --apply writes with a compare-and-swap on the stored characteristics.
 *
 *   pnpm exec tsx --env-file=.env.local --tsconfig tsconfig.scripts.json scripts/templates/systems/wfrp/archive/backfill-talent-stats.ts [--dry-run | --apply] [--allow-remote]
 */
import { Prisma } from '@prisma/client';

import { planTalentStats } from './backfill-talent-stats-plan';

import '@/lib/utils/rules/systems/registry';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { PRESETS } from '@/lib/utils/rules/systems/catalog';
import { EXT_TX_OPTIONS } from '@/scripts/db/lib/backfill-ext-db';
import type { RawDb } from '@/scripts/db/lib/raw-db';
import { assertSeedTarget } from '@/scripts/shared/db-target/seed-target';

const WFRP_BASE = 'wfrp';

async function main() {
    const argv = process.argv.slice(2);

    const apply = argv.includes('--apply');

    if (apply && argv.includes('--dry-run'))
        throw new Error('--apply and --dry-run are mutually exclusive');

    const host = assertSeedTarget(
        process.env.DATABASE_URL,
        argv.includes('--allow-remote')
    );

    const { prisma } = await import('@/lib/db');

    const db: RawDb = prisma;

    try {
        const campaigns = await prisma.campaign.findMany({
            select: { id: true, rules: true },
        });

        const ids = campaigns
            .filter((c) => {
                const system = isRecord(c.rules) ? c.rules.system : undefined;

                const key =
                    isRecord(system) && typeof system.key === 'string'
                        ? system.key
                        : undefined;

                return key !== undefined && PRESETS[key]?.base === WFRP_BASE;
            })
            .map((c) => c.id);

        const [characters, feats] = await Promise.all([
            prisma.character.findMany({
                where: { campaignId: { in: ids } },
                select: { id: true, campaignId: true, characteristics: true },
            }),
            prisma.feat.findMany({
                where: { campaignId: { in: ids } },
                select: { id: true, campaignId: true, abilities: true },
            }),
        ]);

        const byCampaign = new Map<
            string,
            Map<string, { abilities: unknown }>
        >();

        for (const f of feats) {
            const m = byCampaign.get(f.campaignId) ?? new Map();

            m.set(f.id, f);
            byCampaign.set(f.campaignId, m);
        }

        const plans = planTalentStats(
            characters,
            (campaignId) => byCampaign.get(campaignId) ?? new Map()
        );

        const writes = plans.filter((p) => p.action === 'write');

        console.log(
            `DB: ${host} · ${apply ? 'APPLY' : 'DRY RUN'} · wfrp campaigns ${ids.length} · heroes ${plans.length} · to write ${writes.length}`
        );

        for (const p of writes)
            console.log(
                `write ${p.id}: talentStats ${JSON.stringify(p.after?.talentStats ?? null)}`
            );

        if (!apply || writes.length === 0) return;

        await db.$transaction(async (tx) => {
            for (const p of writes) {
                const rows = await tx.$queryRaw<{ id: string }[]>(
                    Prisma.sql`UPDATE characters SET characteristics = ${JSON.stringify(p.after)}::jsonb WHERE id = ${p.id} AND characteristics = ${JSON.stringify(p.before)}::jsonb RETURNING id`
                );

                if (rows.length !== 1)
                    throw new Error(`${p.id}: row changed since it was read`);
            }
        }, EXT_TX_OPTIONS);

        console.log(`written ${writes.length}`);
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((e) => {
    console.error(e instanceof Error ? e.message : 'error');
    process.exitCode = 1;
});
