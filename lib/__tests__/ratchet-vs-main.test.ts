import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import {
    chooseBase,
    growthTrailers,
    isDeletion,
    logRange,
    parsePushRefs,
    ratchetGrowth,
    ratchetSize,
    unapprovedGrowth,
} from '@/scripts/shared/ratchets/vs-main';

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

    it('counts what a file entry of an array records', () =>
        expect(ratchetSize([{ file: 'a', count: 3 }, { file: 'b' }])).toBe(4));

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

    it('passes a moved entry', () => {
        const file = 'ratchets/function-length-exempt.json';

        expect(
            ratchetGrowth(file, { 'b.ts#f': 210 }, { 'a.ts#f': 210 })
        ).toBeNull();
        expect(
            ratchetGrowth(
                'ratchets/system-vocab-exempt.json',
                { d20: { 'b.ts': 3 } },
                { d20: { 'a.ts': 3 } }
            )
        ).toBeNull();
    });

    it('accepts a ratchet file that is new on the branch', () => {
        expect(ratchetGrowth('r.json', ['x'], null)).toBeNull();
        expect(ratchetGrowth('r.json', [], null)).toBeNull();
    });
});

describe('ratchets of the audit', () => {
    const lengths = 'ratchets/function-length-exempt.json';

    it('covers the length list once the base has it, also by the number of long functions', () => {
        expect(ratchetGrowth(lengths, { a: 130 }, null)).toBeNull();
        expect(
            ratchetGrowth(lengths, { a: 150, b: 121 }, { a: 150 })
        ).toMatchObject({ base: 150, current: 271 });
        expect(
            ratchetGrowth(lengths, { b: 130, c: 130, d: 130 }, { a: 429 })
        ).toMatchObject({ what: 'over 120 lines', base: 1, current: 3 });
        expect(
            ratchetGrowth(lengths, { a: 201, b: 201 }, { a: 300, b: 190 })
        ).toMatchObject({ what: 'over 200 lines', base: 1, current: 2 });
        expect(ratchetGrowth(lengths, { b: 429 }, { a: 429 })).toBeNull();
    });

    it('covers the list of 5e leaks once the base has it', () => {
        const leaks = 'ratchets/known-5e-leaks.json';

        const base = { heroRow: { level: 'create.ts#level' }, ui: {} };

        expect(ratchetGrowth(leaks, base, null)).toBeNull();
        expect(
            ratchetGrowth(leaks, { ...base, ui: { cr: 'x.tsx#cr' } }, base)
        ).toMatchObject({ base: 1, current: 2 });
    });

    it('lets neither section of the 5e leaks grow at the cost of the other', () => {
        const leaks = 'ratchets/known-5e-leaks.json';

        const base = {
            storage: { heroRow: { level: 'a#level', cr: 'a#cr' } },
            behaviour: { ui: {} },
        };

        expect(
            ratchetGrowth(
                leaks,
                {
                    storage: { heroRow: {} },
                    behaviour: { ui: { cr: 'x#cr' } },
                },
                base
            )
        ).toMatchObject({ what: 'behaviour', base: 0, current: 1 });
    });
});

describe('growthTrailers', () => {
    it('reads the file, the number and the commit, the newest commit first', () => {
        const log = [
            'sha2\nfix: y\n\nRatchet-growth: ratchets/b.json 3 -> 7 - other reason\n',
            'sha1\nfeat: x\n\nRatchet-growth: ratchets/a.json - temporary\n  code lib/x.ts: 7 -> 8\nRatchet-growth: ratchets/b.json -> 9 - why\nRatchet-growth: ratchets/c.json -\nRatchet-growth: ratchets/d.json 1 -> 2\nRatchet-growth: nope\n',
        ].join('\0');

        expect(growthTrailers(`${log}\0`)).toEqual([
            { file: 'ratchets/b.json', sha: 'sha2', size: 7 },
            { file: 'ratchets/a.json', sha: 'sha1', size: null },
            { file: 'ratchets/b.json', sha: 'sha1', size: 9 },
        ]);
    });
});

describe('unapprovedGrowth', () => {
    const f = 'ratchets/a.json';

    const grow = (current: number, size: number | null, atCommit: unknown) =>
        unapprovedGrowth(f, { x: current }, { x: 10 }, { size, atCommit });

    it('a trailer approves the number it names and nothing above it', () => {
        expect(grow(14, 14, { x: 14 })).toBeNull();
        expect(grow(12, 14, { x: 14 })).toBeNull();
        expect(grow(15, 14, { x: 14 })).toMatchObject({
            base: 14,
            current: 15,
        });
        expect(grow(15, 14, { x: 99 })).not.toBeNull();
    });

    it('a trailer without a number approves the size in its own commit', () => {
        expect(grow(14, null, { x: 14 })).toBeNull();
        expect(grow(15, null, { x: 14 })).toMatchObject({
            base: 14,
            current: 15,
        });
        expect(grow(15, null, null)).toMatchObject({ base: 10, current: 15 });
    });

    it('without a trailer growth is unapproved, without growth nothing is asked', () => {
        expect(unapprovedGrowth(f, { x: 11 }, { x: 10 }, null)).toMatchObject({
            base: 10,
            current: 11,
        });
        expect(unapprovedGrowth(f, { x: 9 }, { x: 10 }, null)).toBeNull();
        expect(unapprovedGrowth(f, { x: 9 }, null, null)).toBeNull();
    });

    it('a number of lines does not approve more long functions', () => {
        const lengths = 'ratchets/function-length-exempt.json';

        expect(
            unapprovedGrowth(
                lengths,
                { a: 130, b: 130 },
                { a: 150 },
                { size: 300, atCommit: { a: 300 } }
            )
        ).toMatchObject({ what: 'over 120 lines', base: 1, current: 2 });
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
            chooseBase({
                remoteSha: 'r1',
                remoteKnownLocally: true,
                mergeBase: 'm',
            })
        ).toBe('r1');
    });

    it('falls back to the merge-base for a new or unknown remote', () => {
        expect(
            chooseBase({
                remoteSha: z,
                remoteKnownLocally: false,
                mergeBase: 'm',
            })
        ).toBe('m');
        expect(
            chooseBase({
                remoteSha: 'r1',
                remoteKnownLocally: false,
                mergeBase: 'm',
            })
        ).toBe('m');
        expect(
            chooseBase({
                remoteSha: z,
                remoteKnownLocally: false,
                mergeBase: null,
            })
        ).toBeNull();
    });
});

describe('logRange', () => {
    it('reads no trailer of a commit main already had when a branch is checked', () => {
        expect(logRange('base', 'tip', false)).toEqual([
            'base..tip',
            '--not',
            'origin/main',
        ]);
    });

    it('reads the trailers of a push to main, whose commits are on main', () => {
        expect(logRange('before', 'after', true)).toEqual(['before..after']);
    });
});

describe('CI', () => {
    it('compares the ratchets with main, on pull requests and on pushes', () => {
        const workflow = fs.readFileSync(
            path.resolve(__dirname, '../../.github/workflows/test.yml'),
            'utf8'
        );

        const job = workflow.slice(
            workflow.indexOf('\n  ratchets:'),
            workflow.indexOf('\n  audit:')
        );

        expect(job).toContain('fetch-depth: 0');
        expect(job).toContain('ratchets:vs-main --require-base');
        expect(job).toContain('github.event.before');
    });
});
