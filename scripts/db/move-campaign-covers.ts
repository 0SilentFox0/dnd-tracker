#!/usr/bin/env tsx
/**
 * Dry run by default; `--apply` uploads and writes. A remote database or storage also needs `--allow-remote`
 * (the local setup shares Supabase storage with production).
 */
import { prisma } from '@/lib/db';
import { resolveCoverForPersistence } from '@/lib/supabase/storage/campaign-cover-storage';
import { moveCampaignCovers } from '@/scripts/db/lib/move-campaign-covers';
import {
    assertSeedTarget,
    assertStorageTarget,
} from '@/scripts/shared/db-target/seed-target';

async function main() {
    const args = process.argv.slice(2);

    const apply = args.includes('--apply');

    const allowRemote = args.includes('--allow-remote');

    const host = assertSeedTarget(process.env.DATABASE_URL, allowRemote);

    if (apply)
        assertStorageTarget(process.env.NEXT_PUBLIC_SUPABASE_URL, allowRemote);

    console.log(`database: ${host}${apply ? '' : ' · DRY RUN'}`);

    const moves = await moveCampaignCovers(
        prisma,
        resolveCoverForPersistence,
        apply
    );

    for (const move of moves) console.log(JSON.stringify(move));

    console.log(`covers kept as data URLs: ${moves.length}`);

    if (moves.some((m) => m.outcome === 'failed')) process.exitCode = 1;
}

main()
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
