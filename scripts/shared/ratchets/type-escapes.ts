// pnpm ratchet:type-escapes [--write] [--allow-growth "<reason>"]: ratchets/type-escapes-exempt.json = { "<file>#<kind>": count } of the ESCAPE_KINDS (only shrinks)
import fs from 'node:fs';
import path from 'node:path';

import {
    collectTypeEscapes,
    ESCAPE_KINDS,
} from '@/lib/__tests__/helpers/type-escapes';
import {
    enforceNoGrowth,
    readCountsFile,
} from '@/scripts/shared/ratchets/growth';

export const TYPE_ESCAPES_FILE = 'ratchets/type-escapes-exempt.json';

if (process.argv.includes('--write')) {
    const counts = collectTypeEscapes();

    enforceNoGrowth(
        TYPE_ESCAPES_FILE,
        counts,
        readCountsFile(TYPE_ESCAPES_FILE) ?? counts
    );

    fs.writeFileSync(
        path.resolve(__dirname, '../../..', TYPE_ESCAPES_FILE),
        `${JSON.stringify(counts, null, 4)}\n`
    );

    const sum = (kind: string) =>
        Object.entries(counts)
            .filter(([k]) => k.endsWith(`#${kind}`))
            .reduce((a, [, n]) => a + n, 0);

    console.log(
        Object.keys(ESCAPE_KINDS)
            .map((kind) => `${kind} ${sum(kind)}`)
            .join(', ')
    );
}
