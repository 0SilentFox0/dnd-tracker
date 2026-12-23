import { Prisma } from '@prisma/client';

import 'server-only';
import { prisma } from '@/lib/db';

const OBJECT_NAME = '([a-f0-9]{32}\\.[a-z0-9]+)';

/** Which of the uploaded object names occur anywhere in the database. A stored URL may be pasted into any field and copied into templates, layers, battles and snapshots, so whole rows of every table are searched, not a list of known columns: call it once for all names. */
export async function referencedObjectNames(
    names: string[],
    signal?: AbortSignal
): Promise<Set<string>> {
    const tables = await prisma.$queryRaw<{ name: string }[]>`
        SELECT quote_ident(relname) AS name FROM pg_class
        WHERE relkind IN ('r', 'p') AND relnamespace = 'public'::regnamespace`;

    const found = new Set<string>();

    for (const table of tables) {
        signal?.throwIfAborted();

        const rows = await prisma.$queryRaw<{ name: string }[]>`
            SELECT DISTINCT hit[1] AS name
            FROM ${Prisma.raw(table.name)} AS _row,
                regexp_matches(_row::text, ${OBJECT_NAME}, 'g') AS hit
            WHERE hit[1] = ANY(${names}::text[])`;

        for (const { name } of rows) found.add(name);
    }

    return found;
}
