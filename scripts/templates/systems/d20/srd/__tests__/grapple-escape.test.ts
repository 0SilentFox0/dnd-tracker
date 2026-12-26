import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const DIR = path.join(process.cwd(), 'data/templates/srd-5.2');

function unescapable(node: unknown, at: string): string[] {
    if (!node || typeof node !== 'object') return [];

    const row = node as Record<string, unknown>;

    const name = row.slug ?? row.name;

    const here = typeof name === 'string' ? `${at}/${name}` : at;

    const own =
        row.kind === 'applyCondition' &&
        row.condition === 'grappled' &&
        row.escapeDc === undefined
            ? [here]
            : [];

    return [
        ...own,
        ...Object.values(row).flatMap((v) => unescapable(v, here)),
    ];
}

describe('srd-5.2 grapples', () => {
    it('every one says how to escape it', () => {
        const found = readdirSync(DIR)
            .filter((f) => f.endsWith('.json'))
            .flatMap((f) =>
                unescapable(
                    JSON.parse(readFileSync(path.join(DIR, f), 'utf8')),
                    f
                )
            );

        expect(found).toEqual([]);
    });
});
