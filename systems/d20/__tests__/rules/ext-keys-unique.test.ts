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

const REGISTERED = /\bregisterD20Ext\(\{\s*key:\s*()'([^']+)'/g;

const SITES = /\bdefineModuleExt(?:<[^(]*>)?\(|\bregisterD20Ext\(\{/g;

describe('module keys in the ext of a system slot', () => {
    const texts = sources(ROOT).map((file) => readFileSync(file, 'utf8'));

    const keysOf = (pattern: RegExp) =>
        texts.flatMap((text) =>
            [...text.matchAll(pattern)].map(
                ([, host, module]) => `${host || 'D20_STATE'}/${module}`
            )
        );

    it('are unique per slot across systems', () => {
        const defined = [...keysOf(DEFINED), ...keysOf(REGISTERED)];

        const all = [...defined, ...keysOf(EXTENDED)];

        expect(defined).toHaveLength(
            texts.flatMap((text) => text.match(SITES) ?? []).length
        );
        expect(defined.length).toBeGreaterThanOrEqual(7);
        expect(all.filter((key, i) => all.indexOf(key) !== i)).toEqual([]);
    });

    it('a module may keep state on the participant and on the scene', () => {
        const all = [...keysOf(DEFINED), ...keysOf(REGISTERED), ...keysOf(EXTENDED)];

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
