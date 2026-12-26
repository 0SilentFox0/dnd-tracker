// pnpm route-js [--check | --write [--allow-growth "<reason>"]] [--build <dir>], after `next build`
// ratchets/route-js-budgets.json = { route: KB gzip of the first-load JS, 3 % reserve } (only shrinks)
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

import {
    enforceNoGrowth,
    readCountsFile,
} from '@/scripts/shared/ratchets/growth';

const BUDGETS = 'ratchets/route-js-budgets.json';

const RESERVE = 1.03;

const ROOT = path.resolve(__dirname, '../../..');

const arg = (name: string) => {
    const at = process.argv.indexOf(name);

    return at < 0 ? undefined : process.argv[at + 1];
};

const build = path.resolve(arg('--build') ?? ROOT);

const sizes = new Map<string, number>();

const sizeOf = (chunk: string) => {
    const known = sizes.get(chunk);

    if (known !== undefined) return known;

    const size = gzipSync(fs.readFileSync(path.join(build, chunk))).length;

    sizes.set(chunk, size);

    return size;
};

const stats = JSON.parse(
    fs.readFileSync(
        path.join(build, '.next/diagnostics/route-bundle-stats.json'),
        'utf8'
    )
) as Array<{ route: string; firstLoadChunkPaths: string[] }>;

const measured = Object.fromEntries(
    stats
        .map(({ route, firstLoadChunkPaths }) => [
            route,
            Math.ceil(
                firstLoadChunkPaths.reduce((sum, c) => sum + sizeOf(c), 0) /
                    1024
            ),
        ])
        .sort(([a], [b]) => String(a).localeCompare(String(b)))
) as Record<string, number>;

const budgets = readCountsFile(BUDGETS);

if (process.argv.includes('--write')) {
    const next = Object.fromEntries(
        Object.entries(measured).map(([route, kb]) => {
            const fresh = Math.ceil(kb * RESERVE);

            const before = budgets?.[route];

            // a route inside its budget never raises it
            return [
                route,
                before === undefined || kb > before
                    ? fresh
                    : Math.min(before, fresh),
            ];
        })
    );

    enforceNoGrowth(BUDGETS, next, budgets ?? next);
    fs.writeFileSync(
        path.join(ROOT, BUDGETS),
        `${JSON.stringify(next, null, 4)}\n`
    );
    console.log(`${Object.keys(next).length} routes written`);
} else {
    for (const [route, kb] of Object.entries(measured))
        console.log(`${String(kb).padStart(5)} KB  ${route}`);
}

if (process.argv.includes('--check')) {
    const names = new Set([
        ...Object.keys(measured),
        ...Object.keys(budgets ?? {}),
    ]);

    const failures = [...names].flatMap((route) => {
        const kb = measured[route];

        const limit = budgets?.[route];

        if (kb === undefined) return [`${route}: in ${BUDGETS}, not built`];

        if (limit === undefined) return [`${route}: ${kb} KB, no budget`];

        return kb > limit ? [`${route}: ${kb} KB over ${limit} KB`] : [];
    });

    if (failures.length) {
        console.error(failures.join('\n'));
        process.exit(1);
    }

    console.log('route JS within budgets');
}
