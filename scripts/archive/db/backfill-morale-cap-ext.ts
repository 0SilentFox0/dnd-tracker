#!/usr/bin/env tsx
/**
 * Copies the pre-ext morale cap (snapshot.combatStats / snapshot.abilities) of participants in active battles into the module's `ext` entry of `battle_participants.state`.
 * Expand-only: reads already fall back to the snapshot; `snapshot`/`snapshotHash` and `battle_snapshots` (history) are never written. Dry run by default; --apply writes with a compare-and-set on the old state text. Prints the report's legacy-shape counters before and after.
 *
 *   pnpm exec tsx --env-file=.env.local --tsconfig tsconfig.scripts.json scripts/archive/db/backfill-morale-cap-ext.ts [--apply] [--allow-remote]
 */
import { Prisma } from '@prisma/client';

import { planCapExt } from '@/scripts/archive/db/lib/backfill-cap-ext-plan';
import type { RawDb } from '@/scripts/db/lib/battle-state-db';
import {
    buildReport,
    summarizeReports,
} from '@/scripts/db/lib/battle-state-plan';
import { assertSeedTarget } from '@/scripts/seed/seed-library-lib';

const flags = new Set(process.argv.slice(2));

async function main() {
    assertSeedTarget(process.env.DATABASE_URL, flags.has('--allow-remote'));

    const { loadHistory, loadParticipants, loadScenes } = await import(
        '@/scripts/db/lib/battle-state-db'
    );

    const { prisma } = await import('@/lib/db');

    const db = prisma as unknown as RawDb;

    const counters = async () => {
        const scenes = await loadScenes(db, { status: 'active' });

        const ids = scenes.map((s) => s.id);

        const rows = await loadParticipants(db, ids);

        const summary = summarizeReports(
            buildReport(scenes, rows, await loadHistory(db, ids))
        );

        return { rows, legacy: summary.legacyShapes };
    };

    try {
        const before = await counters();

        const { changes } = planCapExt(
            before.rows.map((r) => ({
                id: r.id,
                state: r.state,
                snapshot: r.snapshot,
                raw: r.stateText,
            }))
        );

        console.log(
            `${flags.has('--apply') ? 'APPLY' : 'DRY RUN'} · participants ${before.rows.length} · to rewrite ${changes.length} · legacy before ${JSON.stringify(before.legacy)}`
        );

        if (!flags.has('--apply')) return;

        let written = 0;

        for (const change of changes) {
            written += await prisma.$executeRaw(
                Prisma.sql`UPDATE battle_participants SET state = ${JSON.stringify(change.state)}::jsonb WHERE id = ${change.id} AND state::text = ${change.before}`
            );
        }

        console.log(`written ${written}/${changes.length}`);
        console.log(
            `legacy after ${JSON.stringify((await counters()).legacy)}`
        );
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
