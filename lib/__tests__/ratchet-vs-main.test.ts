import { describe, expect, it } from 'vitest';

import {
    approvedFiles,
    chooseBase,
    isDeletion,
    parsePushRefs,
    ratchetGrowth,
    ratchetSize,
} from '@/scripts/shared/ratchet-vs-main';

describe('ratchetSize', () => {
    it('sums numeric-count objects', () => {
        expect(ratchetSize({ 'a.ts': 2, 'b.ts': 3 })).toBe(5);
    });

    it('counts object elements of arrays as one each', () => {
        expect(ratchetSize([{ file: 'a' }, { glob: 'b', reason: 'r' }])).toBe(
            2
        );
    });

    it('counts array strings and string-valued objects', () => {
        expect(ratchetSize(['a', 'b'])).toBe(2);
        expect(ratchetSize({ a: 'why', b: 'why' })).toBe(2);
    });

    it('recurses into nested objects', () => {
        expect(ratchetSize({ code: { a: 5, b: 1 }, other: { c: 2 } })).toBe(8);
    });

    it('treats empty containers as zero', () => {
        expect(ratchetSize([])).toBe(0);
        expect(ratchetSize({})).toBe(0);
    });
});

describe('ratchetGrowth', () => {
    it('reports growth with sizes', () => {
        expect(ratchetGrowth('r.json', { a: 2 }, { a: 1 })).toEqual({
            name: 'r.json',
            base: 1,
            current: 2,
        });
    });

    it('passes equal and shrunk ratchets', () => {
        expect(ratchetGrowth('r.json', { a: 1 }, { a: 1 })).toBeNull();
        expect(ratchetGrowth('r.json', { a: 1 }, { a: 4 })).toBeNull();
    });

    it('accepts a ratchet file that is new on the branch', () => {
        expect(ratchetGrowth('r.json', ['x'], null)).toBeNull();
        expect(ratchetGrowth('r.json', [], null)).toBeNull();
    });
});

describe('approvedFiles', () => {
    it('parses Ratchet-growth trailers', () => {
        const log = [
            'feat: x',
            '',
            'Ratchet-growth: ratchets/a.json - temporary exemption',
            '',
            'fix: y',
            'Ratchet-growth: ratchets/b.json - other reason',
            'Ratchet-growth: ratchets/c.json -',
            'Ratchet-growth: nope',
        ].join('\n');

        expect([...approvedFiles(log)].sort()).toEqual([
            'ratchets/a.json',
            'ratchets/b.json',
        ]);
    });
});

describe('cycles baseline size', () => {
    const f = 'ratchets/import-cycles-baseline.json';

    it('counts files and edges so a hand-grown entry is caught', () => {
        expect(ratchetSize(['a | b #2'], f)).toBe(4);
        expect(ratchetGrowth(f, ['a | b | c #2'], ['a | b #2'])?.current).toBe(
            5
        );
    });

    it('ignores edges when the base is an old format', () => {
        expect(ratchetGrowth(f, ['a | b #2'], ['a | b'])).toBeNull();
        expect(ratchetGrowth(f, ['a | b | c #2'], ['a | b'])?.current).toBe(3);
    });
});

describe('parsePushRefs', () => {
    it('parses stdin lines and drops deletions', () => {
        const z = '0'.repeat(40);

        const refs = parsePushRefs(
            `refs/heads/main aaa refs/heads/main bbb\n\n(delete) ${z} refs/heads/x ccc\n`
        );

        expect(refs).toHaveLength(2);
        expect(refs[0]).toEqual({
            localRef: 'refs/heads/main',
            localSha: 'aaa',
            remoteRef: 'refs/heads/main',
            remoteSha: 'bbb',
        });
        expect(refs.map(isDeletion)).toEqual([false, true]);
    });
});

describe('chooseBase', () => {
    const z = '0'.repeat(40);

    it('prefers the known remote sha', () => {
        expect(
            chooseBase({ remoteSha: 'r1', remoteKnownLocally: true, mergeBase: 'm' })
        ).toBe('r1');
    });

    it('falls back to the merge-base for a new or unknown remote', () => {
        expect(
            chooseBase({ remoteSha: z, remoteKnownLocally: false, mergeBase: 'm' })
        ).toBe('m');
        expect(
            chooseBase({ remoteSha: 'r1', remoteKnownLocally: false, mergeBase: 'm' })
        ).toBe('m');
        expect(
            chooseBase({ remoteSha: z, remoteKnownLocally: false, mergeBase: null })
        ).toBeNull();
    });
});
