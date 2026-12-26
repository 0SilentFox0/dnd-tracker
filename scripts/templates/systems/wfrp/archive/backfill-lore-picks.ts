#!/usr/bin/env tsx
/**
 * Lore Casting and Dark Weave moved from `wfrpSpellList` (the loader granted the whole list in battle) to `wfrpSpellPick` (one free spell, the rest for XP).
 * This writes the spells the hero used to get into `knownSpells` so nothing is lost. Additive: only appends missing ids, a second run writes nothing.
 * Dry run by default (--dry-run is accepted too); --apply writes with a compare-and-swap on `knownSpells`. Run it after the new feats reach the campaigns.
 *
 *   pnpm exec tsx --env-file=.env.local --tsconfig tsconfig.scripts.json scripts/templates/systems/wfrp/archive/backfill-lore-picks.ts [--dry-run | --apply] [--allow-remote]
 */
import { Prisma } from '@prisma/client';

import { planLorePicks } from './backfill-lore-picks-plan';

import '@/lib/utils/rules/systems/registry';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { PRESETS } from '@/lib/utils/rules/systems/catalog';
import { EXT_TX_OPTIONS } from '@/scripts/db/lib/backfill-ext-db';
import type { RawDb } from '@/scripts/db/lib/raw-db';
import { assertSeedTarget } from '@/scripts/shared/db-target/seed-target';

const WFRP_BASE = 'wfrp';

function groupBy<T extends { campaignId: string }>(rows: T[]) {
    const out = new Map<string, T[]>();

    for (const r of rows)
        out.set(r.campaignId, [...(out.get(r.campaignId) ?? []), r]);

    return out;
}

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

        const [heroes, feats, spells] = await Promise.all([
            prisma.character.findMany({
                where: { campaignId: { in: ids } },
                select: {
                    id: true,
                    campaignId: true,
                    characteristics: true,
                    knownSpells: true,
                },
            }),
            prisma.feat.findMany({
                where: { campaignId: { in: ids } },
                select: { id: true, campaignId: true, abilities: true },
            }),
            prisma.spell.findMany({
                where: { campaignId: { in: ids } },
                select: { id: true, campaignId: true, lists: true },
            }),
        ]);

        const featsBy = groupBy(feats);

        const spellsBy = groupBy(spells);

        const plans = planLorePicks(
            heroes,
            (campaignId) =>
                new Map((featsBy.get(campaignId) ?? []).map((f) => [f.id, f])),
            (campaignId) => spellsBy.get(campaignId) ?? []
        );

        const writes = plans.filter((p) => p.action === 'write');

        console.log(
            `DB: ${host} · ${apply ? 'APPLY' : 'DRY RUN'} · wfrp campaigns ${ids.length} · heroes ${plans.length} · to write ${writes.length}`
        );

        for (const p of writes)
            console.log(
                `write ${p.id}: +${p.after.length - p.before.length} spells`
            );

        if (!apply || writes.length === 0) return;

        await db.$transaction(async (tx) => {
            for (const p of writes) {
                const rows = await tx.$queryRaw<{ id: string }[]>(
                    Prisma.sql`UPDATE characters SET "knownSpells" = ${JSON.stringify(p.after)}::jsonb WHERE id = ${p.id} AND "knownSpells" = ${JSON.stringify(p.before)}::jsonb RETURNING id`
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
