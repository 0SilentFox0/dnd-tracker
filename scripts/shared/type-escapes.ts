// pnpm ratchet:type-escapes [--write] [--allow-growth "<reason>"]: ratchets/type-escapes-exempt.json = { "<file>#<kind>": count } of `as never`, `as unknown as`, eslint-disable (only shrinks)
import fs from 'node:fs';
import path from 'node:path';

import { collectTypeEscapes } from '@/lib/__tests__/helpers/type-escapes';
import {
    enforceNoGrowth,
    readCountsFile,
} from '@/scripts/shared/ratchet-growth';

export const TYPE_ESCAPES_FILE = 'ratchets/type-escapes-exempt.json';

if (process.argv.includes('--write')) {
    const counts = collectTypeEscapes();

    enforceNoGrowth(
        TYPE_ESCAPES_FILE,
        counts,
        readCountsFile(TYPE_ESCAPES_FILE) ?? counts
    );

    fs.writeFileSync(
        path.resolve(__dirname, '../..', TYPE_ESCAPES_FILE),
        `${JSON.stringify(counts, null, 4)}\n`
    );

    const sum = (kind: string) =>
        Object.entries(counts)
            .filter(([k]) => k.endsWith(`#${kind}`))
            .reduce((a, [, n]) => a + n, 0);

    console.log(
        `asNever ${sum('asNever')}, asUnknownAs ${sum('asUnknownAs')}, eslintDisable ${sum('eslintDisable')}`
    );
}
