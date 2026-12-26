#!/usr/bin/env tsx
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { isRecord } from '@/lib/utils/common/records/is-record';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';

/** `ext.<module>.<field>` next to `<field>`; a name taken twice stays under `ext`, where the diff shows it */
function flatData({ ext, ...base }: Record<string, unknown>) {
    const out: Record<string, unknown> = { ...base };

    const clashes: Record<string, unknown> = {};

    for (const [module, state] of Object.entries(ext as object))
        for (const [field, value] of Object.entries(
            isRecord(state) ? state : { [module]: state }
        ))
            if (field in out) clashes[`${module}.${field}`] = value;
            else out[field] = value;

    return Object.keys(clashes).length ? { ...out, ext: clashes } : out;
}

/** Slots `{ key, data }` read the same whether a module keeps its state flat or under `data.ext.<module>`. */
export function flatSlots(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(flatSlots);

    if (!isRecord(value)) return value;

    const out = Object.fromEntries(
        Object.entries(value).map(([k, v]) => [k, flatSlots(v)])
    );

    return typeof out.key === 'string' &&
        isRecord(out.data) &&
        isRecord(out.data.ext)
        ? { ...out, data: flatData(out.data) }
        : out;
}

const shown = (v: unknown) =>
    v === undefined ? '(none)' : JSON.stringify(v).slice(0, 400);

export function diffValues(a: unknown, b: unknown, path = ''): string[] {
    if (jsonEqual(a, b)) return [];

    if (Array.isArray(a) && Array.isArray(b))
        return Array.from({ length: Math.max(a.length, b.length) }, (_, i) =>
            diffValues(a[i], b[i], `${path}[${i}]`)
        ).flat();

    if (isRecord(a) && isRecord(b))
        return [...new Set([...Object.keys(a), ...Object.keys(b)])]
            .sort()
            .flatMap((k) =>
                diffValues(a[k], b[k], path ? `${path}.${k}` : k)
            );

    return [`${path}\n    - ${shown(a)}\n    + ${shown(b)}`];
}

export function diffDumps(
    expected: string,
    actual: string,
    anyModulePath: boolean
): Array<{ file: string; lines: string[] }> {
    const read = (dir: string, file: string) => {
        const path = join(dir, file);

        if (!existsSync(path)) return undefined;

        const dump: unknown = JSON.parse(readFileSync(path, 'utf8'));

        return anyModulePath ? flatSlots(dump) : dump;
    };

    return readdirSync(actual)
        .filter((f) => f.endsWith('.json'))
        .sort()
        .map((file) => ({
            file,
            lines: diffValues(read(expected, file), read(actual, file)),
        }));
}

function main(argv: readonly string[]) {
    const [expected, actual] = argv;

    if (!expected || !actual)
        throw new Error(
            'usage: diff-dumps.ts <expected dir> <actual dir> [--any-module-path] [--limit <n>]'
        );

    const at = argv.indexOf('--limit');

    const limit = at < 0 ? 40 : Number(argv[at + 1]);

    const files = diffDumps(
        expected,
        actual,
        argv.includes('--any-module-path')
    );

    if (!files.length) throw new Error(`no dumps in ${actual}`);

    for (const { file, lines } of files) {
        console.info(
            `${lines.length ? '❌' : '✅'} ${file}: ${lines.length} differences`
        );

        for (const line of lines.slice(0, limit)) console.info(`  ${line}`);

        if (lines.length > limit)
            console.info(`  ... ${lines.length - limit} more`);
    }

    process.exit(files.some((f) => f.lines.length) ? 1 : 0);
}

if (require.main === module) main(process.argv.slice(2));
