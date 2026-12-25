import { Prisma } from '@prisma/client';

import 'server-only';
import { prisma } from '@/lib/db';

// not only minted names: seeded files are called by their content; an escape of an encoded address (%2F, %252F) is not part of the name
const OBJECT_NAME =
    '(?:%(?:25)*[0-9A-Fa-f]{2})?([A-Za-z0-9_-]+\\.[A-Za-z0-9]+)';

type Db = Pick<typeof prisma, '$queryRaw'>;

/** Which of the uploaded object names occur in any column of these tables. */
export async function objectNamesIn(
    db: Db,
    tables: readonly string[],
    names: string[],
    signal?: AbortSignal
): Promise<Set<string>> {
    const found = new Set<string>();

    for (const table of tables) {
        signal?.throwIfAborted();

        const rows = await db.$queryRaw<{ name: string }[]>`
            SELECT DISTINCT hit[1] AS name
            FROM ${Prisma.raw(table)} AS _row,
                regexp_matches(_row::text, ${OBJECT_NAME}, 'g') AS hit
            WHERE hit[1] = ANY(${names}::text[])`;

        for (const { name } of rows) found.add(name);
    }

    return found;
}

/** The same over the whole database. A stored URL may be pasted into any field and copied into templates, layers, battles and snapshots, so whole rows of every table are searched, not a list of known columns: call it once for all names. */
export async function referencedObjectNames(
    names: string[],
    signal?: AbortSignal
): Promise<Set<string>> {
    const tables = await prisma.$queryRaw<{ name: string }[]>`
        SELECT quote_ident(relname) AS name FROM pg_class
        WHERE relkind IN ('r', 'p') AND relnamespace = 'public'::regnamespace`;

    return objectNamesIn(
        prisma,
        tables.map((t) => t.name),
        names,
        signal
    );
}
