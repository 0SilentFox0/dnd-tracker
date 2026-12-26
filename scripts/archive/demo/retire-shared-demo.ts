#!/usr/bin/env tsx
import { prisma } from '@/lib/db';
import { assertSeedTarget } from '@/scripts/shared/db-target/seed-target';

const SHARED_DEMO_ID = 'example-demo-5e';

type Tx = Pick<typeof prisma, '$queryRawUnsafe' | '$executeRawUnsafe'>;

const quote = (name: string) => `"${name.replace(/"/g, '""')}"`;

async function campaignTables(db: Tx) {
    const rows = await db.$queryRawUnsafe<
        { table_name: string; column_name: string }[]
    >(
        `select table_name, column_name from information_schema.columns
         where table_schema = 'public' and column_name in ('campaignId', 'campaign_id')
           and table_name <> 'campaigns' order by table_name`
    );

    return rows.map((r) => ({ table: r.table_name, column: r.column_name }));
}

async function assertRetirable(db: Tx) {
    const rows = await db.$queryRawUnsafe<
        { kind: string; demoOwnerId: string | null }[]
    >(
        `select kind, "demoOwnerId" from campaigns where id = $1`,
        SHARED_DEMO_ID
    );

    if (!rows.length) return false;

    const [row] = rows;

    if (row.kind !== 'demo' || row.demoOwnerId !== null)
        throw new Error(
            `Refusing: ${SHARED_DEMO_ID} is not a shared kind=demo campaign (kind=${row.kind}, demoOwnerId=${row.demoOwnerId})`
        );

    return true;
}

async function countRows(
    db: Tx,
    tables: Awaited<ReturnType<typeof campaignTables>>
) {
    const counts: Record<string, number> = {};

    for (const { table, column } of tables) {
        const [{ n }] = await db.$queryRawUnsafe<{ n: number | bigint }[]>(
            `select count(*) as n from ${quote(table)} where ${quote(column)} = $1`,
            SHARED_DEMO_ID
        );

        if (Number(n) > 0) counts[table] = Number(n);
    }

    counts.campaigns = 1;

    return counts;
}

async function main() {
    const allowRemote = process.argv.includes('--allow-remote');

    const dryRun = process.argv.includes('--dry-run');

    const expectedHost = process.argv
        .find((arg) => arg.startsWith('--expected-host='))
        ?.slice('--expected-host='.length);

    const host = assertSeedTarget(process.env.DATABASE_URL, allowRemote);

    if (
        allowRemote &&
        (process.env.VERCEL_ENV !== 'production' ||
            !expectedHost ||
            host !== expectedHost)
    ) {
        throw new Error(
            'Remote run requires Vercel production environment and an exact --expected-host match.'
        );
    }

    console.info(`${allowRemote ? 'Production' : 'Local'} database: ${host}`);

    const result = await prisma.$transaction(
        async (tx) => {
            if (!(await assertRetirable(tx))) return null;

            const tables = await campaignTables(tx);

            const counts = await countRows(tx, tables);

            if (dryRun) return counts;

            for (const { table, column } of tables)
                if (counts[table])
                    await tx.$executeRawUnsafe(
                        `delete from ${quote(table)} where ${quote(column)} = $1`,
                        SHARED_DEMO_ID
                    );

            await tx.$executeRawUnsafe(
                `delete from campaigns where id = $1 and kind = 'demo' and "demoOwnerId" is null`,
                SHARED_DEMO_ID
            );

            return counts;
        },
        { timeout: 120_000 }
    );

    if (!result) {
        console.info(`${SHARED_DEMO_ID} is absent, nothing to do`);

        return;
    }

    console.info(
        dryRun ? 'Would delete (rows by table):' : 'Deleted (rows by table):'
    );
    console.table(result);
    console.info(
        'Rows removed by ON DELETE CASCADE from deeper tables are not counted.'
    );
}

main()
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
