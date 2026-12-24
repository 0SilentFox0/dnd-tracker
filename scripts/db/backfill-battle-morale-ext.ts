#!/usr/bin/env tsx
/**
 * Copies the `battle_participants.morale` column into `state.system.data.ext.morale.value`, for rows with a slot and without one. Run after the build that writes both places is live: that build still reads the column, the next one reads the slot.
 * The column, `snapshot`, `snapshotHash` and `battle_snapshots` (history, read through the same fallback) are never written. Dry run by default; --apply writes with a compare-and-set on the old state and column and keeps a snapshot for --revert.
 *
 *   pnpm exec tsx --env-file=.env.local --tsconfig tsconfig.scripts.json scripts/db/backfill-battle-morale-ext.ts [--apply | --revert <file> | --report [--expect-zero]] [--allow-remote] [--snapshot-dir <dir>] [--force]
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { unsafeCast } from '@/lib/utils/common/cast';
import {
    type ExtCliArgs,
    extRowKey,
    extSnapshotFileName,
    parseExtArgs,
    parseExtSnapshot,
    writeSnapshotAtomically,
} from '@/scripts/db/lib/backfill-ext-common';
import { revertExtSnapshot } from '@/scripts/db/lib/backfill-ext-db';
import {
    applyParticipantColumns,
    BATTLE_STATE_STORE,
    loadParticipantColumns,
} from '@/scripts/db/lib/backfill-participant-columns-db';
import {
    type ColumnsChange,
    planParticipantColumns,
} from '@/scripts/db/lib/backfill-participant-columns-plan';
import type { RawDb } from '@/scripts/db/lib/raw-db';
import { assertSeedTarget } from '@/scripts/shared/seed-target';

const KIND = 'battle-morale-ext';

interface Target {
    host: string;
    database: string;
}

async function revert(db: RawDb, { revertFile, force }: ExtCliArgs) {
    const snapshot = parseExtSnapshot(
        readFileSync(revertFile ?? '', 'utf8'),
        KIND
    );

    const { restored, skipped } = await revertExtSnapshot(
        db,
        snapshot,
        force,
        BATTLE_STATE_STORE
    );

    for (const s of skipped)
        console.log(`warning ${extRowKey(s.row)}: ${s.action}`);

    console.log(`REVERT · restored ${restored}/${snapshot.rows.length}`);
}

async function apply(
    db: RawDb,
    changes: readonly ColumnsChange[],
    snapshotDir: string,
    target: Target
) {
    if (changes.length === 0) {
        console.log('nothing to write');

        return;
    }

    const now = new Date();

    const file = join(
        snapshotDir,
        extSnapshotFileName(KIND, target.host, target.database, now)
    );

    mkdirSync(snapshotDir, { recursive: true });

    const { written, skipped } = await applyParticipantColumns(
        db,
        changes,
        (rows) =>
            writeSnapshotAtomically(file, {
                version: 1,
                kind: KIND,
                createdAt: now.toISOString(),
                ...target,
                rows,
            })
    );

    console.log(`written ${written}/${changes.length} · snapshot: ${file}`);

    if (skipped.length > 0) {
        console.log(
            `changed since they were read, run again: ${skipped.join(', ')}`
        );
        process.exitCode = 1;
    }
}

async function main() {
    const args = parseExtArgs(process.argv.slice(2));

    const host = assertSeedTarget(process.env.DATABASE_URL, args.allowRemote);

    const database = new URL(process.env.DATABASE_URL ?? '').pathname.slice(1);

    const { prisma } = await import('@/lib/db');

    const db = unsafeCast<RawDb>(prisma);

    try {
        console.log(`DB: ${host}/${database}`);

        if (args.mode === 'revert') return await revert(db, args);

        const { changes, unchanged } = planParticipantColumns(
            await loadParticipantColumns(db)
        );

        console.log(
            `${args.mode === 'apply' ? 'APPLY' : 'DRY RUN'} · to rewrite ${changes.length} · already equal ${unchanged}`
        );

        if (args.expectZero && changes.length > 0) process.exitCode = 1;

        if (args.mode === 'apply')
            await apply(db, changes, args.snapshotDir, { host, database });
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((e) => {
    console.error(e instanceof Error ? e.message : 'error');
    process.exitCode = 1;
});
