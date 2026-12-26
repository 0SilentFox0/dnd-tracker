#!/usr/bin/env tsx
// tsx scripts/templates/link-campaign.ts <campaignId> <templateKey|templateId> [--apply] [--locale uk]
//   [--map pairs.json] [--offer-new] [--accept-new-requires] [--no-lineage] [--kinds a,b] [--allow-remote] [--backup file] | --rollback backup.json
//   rollback is only safe before any sync ran after linking (it restores the saved baseline)
import { readFileSync } from 'node:fs';

import '@/lib/utils/rules/systems/registry';
import { prisma } from '@/lib/db';
import { assertSeedTarget } from '@/scripts/shared/db-target/seed-target';
import {
    applyLink,
    defaultBackupPath,
    planLink,
    rollbackLink,
} from '@/scripts/templates/lib/link/campaign';
import { blockers, formatPlan } from '@/scripts/templates/lib/link/report';

function flag(argv: string[], name: string): string | undefined {
    const i = argv.indexOf(name);

    return i >= 0 ? argv[i + 1] : undefined;
}

async function main(argv: string[]) {
    const allowRemote = argv.includes('--allow-remote');

    const host = assertSeedTarget(process.env.DATABASE_URL, allowRemote);

    console.info(`database host: ${host}`);

    const rollback = flag(argv, '--rollback');

    if (rollback) {
        console.info('rolled back', await rollbackLink(prisma, rollback));

        return;
    }

    const valued = new Set(
        ['--locale', '--map', '--kinds', '--backup'].flatMap((f) => {
            const i = argv.indexOf(f);

            return i >= 0 ? [i + 1] : [];
        })
    );

    const [campaignId, template] = argv.filter(
        (a, i) => !a.startsWith('--') && !valued.has(i)
    );

    if (!campaignId || !template)
        throw new Error(
            'Usage: link-campaign.ts <campaignId> <templateKey|templateId> [--apply] [--locale uk] [--map pairs.json] [--offer-new] [--kinds a,b] [--allow-remote] | --rollback backup.json'
        );

    const mapFile = flag(argv, '--map');

    const offerNew = argv.includes('--offer-new');

    const plan = await planLink(prisma, {
        campaignId,
        template,
        locale: flag(argv, '--locale'),
        offerNew,
        noLineage: argv.includes('--no-lineage'),
        kinds: flag(argv, '--kinds')?.split(','),
        manual: mapFile ? JSON.parse(readFileSync(mapFile, 'utf8')) : undefined,
    });

    console.info(formatPlan(plan));

    if (!argv.includes('--apply')) {
        console.info('dry run; pass --apply to write');

        return;
    }

    const problems = blockers(plan, argv.includes('--accept-new-requires'));

    if (problems.length)
        throw new Error(`refusing to apply: ${problems.join('; ')}`);

    const done = await applyLink(prisma, plan, {
        offerNew,
        backupPath: flag(argv, '--backup') ?? defaultBackupPath(campaignId),
    });

    console.info(`linked ${done.rows} rows; backup: ${done.backupPath}`);
}

main(process.argv.slice(2))
    .catch((e) => {
        console.error(e instanceof Error ? e.message : e);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
