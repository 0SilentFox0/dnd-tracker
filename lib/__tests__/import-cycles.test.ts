import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { ROOT } from './helpers/static-graph';

import {
    comparableCounts,
    currentCycles,
    cycleFileCounts,
    diffBaseline,
    findSccs,
    formatSccsWithEdges,
    type Graph,
    importsOf,
    readBaseline,
    sccGrowth,
} from '@/scripts/shared/ratchets/cycles';

vi.setConfig({ testTimeout: 30_000 });

describe('import cycles ratchet', () => {
    it('matches the baseline', () => {
        const { added, removed } = diffBaseline(
            currentCycles(),
            readBaseline()
        );

        expect(added, 'new import cycle: break it').toEqual([]);
        expect(
            removed,
            'a cycle is gone: shrink the baseline (pnpm cycles --write)'
        ).toEqual([]);
    });
});

describe('findSccs', () => {
    it('groups a -> b -> c -> a into one SCC', () => {
        const graph: Graph = new Map([
            ['a', ['b']],
            ['b', ['c']],
            ['c', ['a', 'd']],
            ['d', []],
        ]);

        expect(findSccs(graph)).toEqual([['a', 'b', 'c']]);
    });

    it('ignores acyclic graphs and reports self-imports', () => {
        expect(
            findSccs(
                new Map([
                    ['a', ['b']],
                    ['b', []],
                ])
            )
        ).toEqual([]);
        expect(findSccs(new Map([['a', ['a']]]))).toEqual([['a']]);
    });
});

describe('importsOf', () => {
    const file = path.join(ROOT, 'lib/__tests__/x.ts');

    it('resolves the @/ alias', () => {
        expect(importsOf(file, `import { prisma } from '@/lib/db';`)).toEqual([
            'lib/db.ts',
        ]);
    });

    it('ignores type-only imports', () => {
        expect(
            importsOf(
                file,
                `import type { A } from '@/lib/db';\nimport { type B } from '@/lib/db';`
            )
        ).toEqual([]);
    });
});

describe('SCC growth', () => {
    const base = ['a | b | c #3'];

    it('flags a new SCC', () => {
        expect(sccGrowth(['x | y #2'], base)).toEqual(['new cycle: x | y']);
    });

    it('flags an SCC gaining a file', () => {
        expect(sccGrowth(['a | b | c | d #4'], base)[0]).toContain(
            'gained files: d'
        );
    });

    it('flags the same files with an extra edge', () => {
        expect(sccGrowth(['a | b | c #4'], base)).toEqual([
            'cycle gained edges: 3 -> 4 (a ...)',
        ]);
    });

    it('passes a shrink and an unchanged SCC', () => {
        expect(sccGrowth(['a | b #2'], base)).toEqual([]);
        expect(sccGrowth(['a | b | c #3'], base)).toEqual([]);
        expect(sccGrowth(['a | b | c #2'], base)).toEqual([]);
    });

    it('reads old baseline entries without edges', () => {
        expect(sccGrowth(['a | b | c #9'], ['a | b | c'])).toEqual([]);
    });

    it('counts intra-SCC edges only', () => {
        const graph: Graph = new Map([
            ['a', ['b', 'd']],
            ['b', ['a']],
            ['d', []],
        ]);

        expect(formatSccsWithEdges(graph, findSccs(graph))).toEqual([
            'a | b #2',
        ]);
    });

    it('counts files and edges in the write-time sizes', () => {
        expect(cycleFileCounts(['a | b #2'])).toEqual({
            a: 1,
            b: 1,
            'edges:a': 2,
        });
    });
});

describe('diffBaseline with old entries', () => {
    it('matches an old entry without edges by file set', () => {
        expect(diffBaseline(['a | b #2'], ['a | b'])).toEqual({
            added: [],
            removed: [],
        });
    });

    it('still reports a changed file set or changed known edges', () => {
        expect(diffBaseline(['a | b | c #3'], ['a | b'])).toEqual({
            added: ['a | b | c #3'],
            removed: ['a | b'],
        });
        expect(diffBaseline(['a | b #3'], ['a | b #2'])).toEqual({
            added: ['a | b #3'],
            removed: ['a | b #2'],
        });
    });
});

describe('comparableCounts', () => {
    it('drops edge keys for SCCs whose baseline has no edges', () => {
        expect(comparableCounts(['a | b #2', 'x | y #1'], ['a | b'])).toEqual({
            a: 1,
            b: 1,
            x: 1,
            y: 1,
            'edges:x': 1,
        });
    });
});
