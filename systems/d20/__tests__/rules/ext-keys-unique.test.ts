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

// `defineModuleExt(HOST, 'module'` and `HOST.extend('module'`, with or without a type argument
const DEFINED = /\bdefineModuleExt(?:<[^(]*>)?\(\s*(\w+),\s*'([^']+)'/g;

const EXTENDED = /\b([A-Z][A-Z0-9_]*)\.extend(?:<[^(]*>)?\(\s*'([^']+)'/g;

const SITES = /\bdefineModuleExt(?:<[^(]*>)?\(/g;

describe('module keys in the ext of a system slot', () => {
    const texts = sources(ROOT).map((file) => readFileSync(file, 'utf8'));

    const keysOf = (pattern: RegExp) =>
        texts.flatMap((text) =>
            [...text.matchAll(pattern)].map((m) => `${m[1]}/${m[2]}`)
        );

    const defined = keysOf(DEFINED);

    const all = [...defined, ...keysOf(EXTENDED)];

    it('every defineModuleExt call names its slot and module literally', () => {
        const sites = texts.flatMap((text) => text.match(SITES) ?? []);

        expect(defined).toHaveLength(sites.length);
        expect(sites.length).toBeGreaterThanOrEqual(7);
    });

    it('are unique per slot across systems', () => {
        expect(all.filter((key, i) => all.indexOf(key) !== i)).toEqual([]);
    });

    it('one module may keep state on the participant and on the scene', () => {
        expect(all).toEqual(
            expect.arrayContaining([
                'D20_STATE/morale',
                'D20_SCENE/morale',
                'D20_STATE/initiativeSwap',
                'D20_SCENE/initiativeSwap',
            ])
        );
    });
});
