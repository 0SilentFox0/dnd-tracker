// pnpm ratchet:file-size [--write] [--allow-growth "<reason>"]: ratchets/file-size-exempt.json = { file: lines } of .ts/.tsx files over 500 lines as formatted (only shrinks)
import fs from 'node:fs';
import path from 'node:path';

import { collectOversize } from '@/lib/__tests__/helpers/file-size';
import {
    enforceNoGrowth,
    readCountsFile,
} from '@/scripts/shared/ratchets/growth';

export const FILE_SIZE_FILE = 'ratchets/file-size-exempt.json';

const write = async () => {
    const counts = await collectOversize();

    enforceNoGrowth(
        FILE_SIZE_FILE,
        counts,
        readCountsFile(FILE_SIZE_FILE) ?? counts
    );

    fs.writeFileSync(
        path.resolve(__dirname, '../../..', FILE_SIZE_FILE),
        `${JSON.stringify(counts, null, 4)}\n`
    );

    console.log(
        `${Object.keys(counts).length} files, ${Object.values(counts).reduce((a, b) => a + b, 0)} lines`
    );
};

if (process.argv.includes('--write')) void write();
