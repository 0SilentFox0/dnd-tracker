import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '../../..');

const sources = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const p = join(dir, e.name);

        if (e.isDirectory())
            return e.name === '__tests__' || e.name === 'node_modules'
                ? []
                : sources(p);

        return e.name.endsWith('.ts') ? [p] : [];
    });

describe('registerD20Ext keys', () => {
    it('are unique across systems', () => {
        const calls = sources(ROOT).flatMap((file) => {
            const text = readFileSync(file, 'utf8');

            return [
                ...text.matchAll(/registerD20Ext\(\{\s*key:\s*'([^']+)'/g),
            ].map((m) => m[1]);
        });

        const sites = sources(ROOT).reduce(
            (n, file) =>
                n +
                (readFileSync(file, 'utf8').match(/registerD20Ext\(\{/g) ?? [])
                    .length,
            0
        );

        expect(calls).toHaveLength(sites);
        expect(sites).toBeGreaterThanOrEqual(6);
        expect(new Set(calls).size).toBe(calls.length);
    });
});
