import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { tempRepo } from './helpers/temp-repo';

import { cycleFileCounts } from '@/scripts/shared/ratchets/cycles';
import {
    allowGrowthReason,
    growthOf,
    growthVerdict,
    renamesSince,
} from '@/scripts/shared/ratchets/growth';
import { type Snapshot, snapshotVerdicts } from '@/scripts/shared/system-ratchet';

describe('growthOf', () => {
    it('reports every new or higher entry', () => {
        expect(
            growthOf({ a: 2, b: 1, c: 1, d: 0 }, { a: 1, b: 1, c: 0 })
        ).toEqual(['a: 1 -> 2', 'c: 0 -> 1']);
        expect(growthOf({ x: 1 }, {})).toEqual(['x: 0 -> 1']);
    });

    it('a lower entry does not pay for a new one, also in a split or a move', () => {
        expect(growthOf({ 'a.ts': 2, 'b.ts': 2 }, { 'big.ts': 4 })).toEqual([
            'a.ts: 0 -> 2',
            'b.ts: 0 -> 2',
        ]);
        expect(growthOf({ a: 1, b: 2 }, { a: 9 })).toEqual(['b: 0 -> 2']);
    });

    it('treats shrinking as fine', () =>
        expect(growthOf({ a: 1 }, { a: 5, b: 2 })).toEqual([]));
});

describe('allowGrowthReason', () => {
    it('reads the reason after the flag', () => {
        expect(allowGrowthReason(['--write', '--allow-growth', 'why'])).toBe(
            'why'
        );
    });

    it('is null without the flag and empty without a reason', () => {
        expect(allowGrowthReason(['--write'])).toBeNull();
        expect(allowGrowthReason(['--allow-growth'])).toBe('');
        expect(allowGrowthReason(['--allow-growth', '--write'])).toBe('');
    });
});

describe('growthVerdict', () => {
    const allow = ['--write', '--allow-growth', 'new module'];

    it('passes without growth', () => {
        expect(growthVerdict('f.json', { a: 1 }, { a: 2 }, [])).toEqual({
            ok: true,
        });
    });

    it('refuses growth without a reason', () => {
        const v = growthVerdict('f.json', { a: 1 }, {}, ['--write']);

        expect(v.ok).toBe(false);
        expect(v.message).toContain('a: 0 -> 1');
    });

    it('accepts growth with a reason and echoes it with the number it approves', () => {
        const v = growthVerdict('f.json', { a: 1, b: 2 }, { b: 2 }, allow);

        expect(v.ok).toBe(true);
        expect(v.message).toContain(
            'Ratchet-growth: f.json 2 -> 3 - new module'
        );
        expect(v.message).toContain('a: 0 -> 1');
    });

    it('refuses an empty reason', () => {
        expect(
            growthVerdict('f.json', { a: 1 }, {}, ['--allow-growth']).ok
        ).toBe(false);
    });

    it('a split needs a reason too, and shows both ends', () => {
        const next = { 'old.ts': 1, 'new.ts': 3 };

        const prev = { 'old.ts': 4 };

        const v = growthVerdict('f.json', next, prev, ['--write']);

        expect(v.ok).toBe(false);
        expect(v.message).toContain('new.ts: 0 -> 3');
        expect(v.message).toContain('old.ts: 4 -> 1');
        expect(growthVerdict('f.json', next, prev, allow).ok).toBe(true);
    });

    it('a long function does not become three', () =>
        expect(
            growthVerdict(
                'f.json',
                { b: 130, c: 130, d: 130 },
                { a: 429 },
                []
            ).ok
        ).toBe(false));
});

describe('a move that git confirms', () => {
    const verdict = (
        next: Record<string, number>,
        prev: Record<string, number>,
        renames: Record<string, string> = { 'a.ts': 'dir/b.ts' },
        argv: string[] = ['--write']
    ) =>
        growthVerdict(
            'f.json',
            next,
            prev,
            argv,
            () => new Map(Object.entries(renames))
        );

    it.each([
        ['a file', 'a.ts', 'dir/b.ts'],
        ['a function', 'a.ts#Outer.inner~2', 'dir/b.ts#Outer.inner~2'],
        ['an entry of a group', 'd20 a.ts', 'd20 dir/b.ts'],
        ['the edges of a cycle', 'edges:a.ts', 'edges:dir/b.ts'],
    ])('passes without a reason and is printed: %s', (_, from, to) => {
        const v = verdict({ [to]: 3 }, { [from]: 4 });

        expect(v.ok).toBe(true);
        expect(v.message).toContain(`${from} -> ${to}: 3`);
    });

    it.each<[string, Record<string, number>, Record<string, number>]>([
        ['a higher number', { 'dir/b.ts': 5 }, { 'a.ts': 4 }],
        [
            'a copy: the old entry is still there',
            { 'a.ts': 4, 'dir/b.ts': 4 },
            { 'a.ts': 4 },
        ],
        [
            'a target that had an entry',
            { 'dir/b.ts': 4 },
            { 'a.ts': 4, 'dir/b.ts': 1 },
        ],
        ['a file git did not pair', { 'c.ts': 4 }, { 'a.ts': 4 }],
        [
            'another function of the file',
            { 'dir/b.ts#g': 130 },
            { 'a.ts#f': 130 },
        ],
        ['another group', { 'wfrp dir/b.ts': 1 }, { 'd20 a.ts': 1 }],
        [
            'the other half of a split',
            { 'dir/b.ts': 2, 'dir/c.ts': 2 },
            { 'a.ts': 4 },
        ],
    ])('still asks for a reason: %s', (_, next, prev) =>
        expect(verdict(next, prev).ok).toBe(false)
    );

    it('is told apart from the growth next to it', () => {
        const next = { 'dir/b.ts': 4, 'new.ts': 1 };

        const refused = verdict(next, { 'a.ts': 4 });

        expect(refused.ok).toBe(false);
        expect(refused.message).toMatch(
            /refusing[^]*new\.ts: 0 -> 1[^]*moved[^]*a\.ts -> dir\/b\.ts: 4/
        );
        expect(refused.message).not.toContain('dir/b.ts: 0 -> 4');

        const allowed = verdict(next, { 'a.ts': 4 }, undefined, [
            '--allow-growth',
            'why',
        ]);

        expect(allowed.ok).toBe(true);
        expect(allowed.message).toContain('f.json 4 -> 5 - why');
        expect(allowed.message).not.toContain('dir/b.ts: 0 -> 4');
    });

    it('git is not asked when nothing grew', () => {
        const renames = vi.fn(() => new Map<string, string>());

        growthVerdict('f.json', { a: 1 }, { a: 2 }, [], renames);
        expect(renames).not.toHaveBeenCalled();
    });
});

describe('renamesSince', () => {
    const BASELINE = 'ratchets/r.json';

    const lines = (from: number, count: number) =>
        Array.from({ length: count }, (_, i) => `const v${from + i} = 1;\n`);

    const body = lines(0, 100).join('');

    let repo: ReturnType<typeof tempRepo>;

    const renames = () =>
        Object.fromEntries(renamesSince(BASELINE, repo.dir));

    const move = (from: string, to: string) => {
        fs.mkdirSync(path.dirname(path.join(repo.dir, to)), {
            recursive: true,
        });
        repo.git('mv', from, to);
    };

    beforeEach(() => {
        for (const key of Object.keys(process.env))
            if (key.startsWith('GIT_')) vi.stubEnv(key, undefined);

        repo = tempRepo('ratchet-');
        repo.write('lib/a b [id].ts', body);
        repo.write('lib/c.ts', lines(500, 100).join(''));
        repo.write(BASELINE, '{}\n');
        repo.commit();
    });

    afterEach(() => {
        repo.remove();
        vi.unstubAllEnvs();
    });

    it('pairs a folder moved with git mv, before the commit', () => {
        move('lib', 'systems/x');
        expect(renames()).toEqual({
            'lib/a b [id].ts': 'systems/x/a b [id].ts',
            'lib/c.ts': 'systems/x/c.ts',
        });
    });

    it('pairs it after the move and the edit went in as two commits, a second move too', () => {
        move('lib/c.ts', 'systems/x/c.ts');
        repo.commit();
        repo.write('systems/x/c.ts', lines(490, 105).join(''));
        repo.commit();
        expect(renames()).toEqual({ 'lib/c.ts': 'systems/x/c.ts' });

        move('systems/x/c.ts', 'systems/y/d.ts');
        expect(renames()).toEqual({ 'lib/c.ts': 'systems/y/d.ts' });
    });

    it('forgets the moves the ratchet file was committed with', () => {
        move('lib/c.ts', 'systems/x/c.ts');
        repo.write(BASELINE, '{"a":1}\n');
        repo.commit();
        expect(renames()).toEqual({});
    });

    it('finds no pair for a rewritten file, a copy, a split and an unrelated file', () => {
        move('lib/c.ts', 'systems/x/c.ts');
        repo.write('systems/x/c.ts', lines(530, 100).join(''));
        repo.write('lib/copy.ts', body);
        repo.git('add', '-A');
        expect(renames()).toEqual({});

        repo.git('rm', '-qf', 'lib/a b [id].ts', 'lib/copy.ts');
        repo.write('lib/half-1.ts', lines(0, 50).join(''));
        repo.write('lib/half-2.ts', lines(50, 50).join(''));
        repo.git('add', '-A');
        expect(renames()).toEqual({});
    });

    it('one deleted file pays for one new file', () => {
        move('lib/a b [id].ts', 'lib/one.ts');
        repo.write('lib/two.ts', body);
        repo.git('add', '-A');
        expect(Object.keys(renames())).toEqual(['lib/a b [id].ts']);
    });

    it('does not see a plain mv before git add', () => {
        fs.renameSync(
            path.join(repo.dir, 'lib/c.ts'),
            path.join(repo.dir, 'lib/d.ts')
        );
        expect(renames()).toEqual({});
        repo.git('add', 'lib/d.ts');
        expect(renames()).toEqual({ 'lib/c.ts': 'lib/d.ts' });
    });

    it('is empty for a ratchet file that was never committed', () =>
        expect(renamesSince('ratchets/new.json', repo.dir).size).toBe(0));
});

describe('the system snapshot', () => {
    const empty = {
        imports: [],
        surface: { code: {}, schema: [], messages: [] },
        literals: {},
        vocab: {},
        coreImports: {},
    };

    const verdicts = (
        next: Partial<Snapshot>,
        recorded: Partial<Snapshot>,
        argv: string[] = ['--write'],
        renames: Record<string, string> = {}
    ) =>
        snapshotVerdicts(
            { ...empty, ...next },
            { ...empty, ...recorded },
            argv,
            () => new Map(Object.entries(renames))
        ).filter((v) => !v.ok);

    const legendary = 'lib/server/battles/legendary-mutation.ts';

    it('refuses a new file paid for by a word that left another one', () => {
        const next = { vocab: { d20: { [legendary]: 37, 'lib/new.ts': 4 } } };

        const recorded = { vocab: { d20: { [legendary]: 41 } } };

        const [refused] = verdicts(next, recorded);

        expect(refused.message).toContain('d20 lib/new.ts: 0 -> 4');
        expect(
            verdicts(next, recorded, ['--allow-growth', 'moved'])
        ).toEqual([]);
    });

    it.each<[string, Partial<Snapshot>, Partial<Snapshot>]>([
        [
            'imports',
            { imports: [{ file: 'b.ts', reason: 'x' }] },
            { imports: [{ file: 'a.ts', reason: 'x' }] },
        ],
        [
            'surface code',
            { surface: { ...empty.surface, code: { a: 1, b: 1 } } },
            { surface: { ...empty.surface, code: { a: 2 } } },
        ],
        [
            'surface schema',
            { surface: { ...empty.surface, schema: ['Foo.lair'] } },
            { surface: { ...empty.surface, schema: ['Foo.morale'] } },
        ],
        [
            'surface messages',
            { surface: { ...empty.surface, messages: ['uk:a.lair'] } },
            { surface: { ...empty.surface, messages: ['uk:a.morale'] } },
        ],
        ['literals', { literals: { a: 1, b: 1 } }, { literals: { a: 2 } }],
        [
            'core imports',
            { coreImports: { ui: { a: 3, b: 1 } } },
            { coreImports: { ui: { a: 2, b: 2 } } },
        ],
        [
            'vocabulary of another system',
            { vocab: { d20: { a: 1 }, wfrp: {} } },
            { vocab: { d20: {}, wfrp: { a: 1 } } },
        ],
    ])('refuses a covered growth of %s', (_, next, recorded) =>
        expect(verdicts(next, recorded)).toHaveLength(1)
    );

    it('a moved file passes in every part that counts files', () => {
        const at = (file: string): Partial<Snapshot> => ({
            imports: [{ file, reason: 'x' }],
            surface: { ...empty.surface, code: { [file]: 2 } },
            literals: { [file]: 1 },
            vocab: { d20: { [file]: 3 } },
            coreImports: { ui: { [file]: 4 } },
        });

        const [next, recorded] = [at('systems/x/a.ts'), at('lib/a.ts')];

        expect(verdicts(next, recorded)).toHaveLength(5);
        expect(
            verdicts(next, recorded, undefined, {
                'lib/a.ts': 'systems/x/a.ts',
            })
        ).toEqual([]);
    });

    it('passes when entries only fall', () =>
        expect(
            verdicts({ literals: { a: 1 } }, { literals: { a: 2, b: 1 } })
        ).toEqual([]));
});

describe('cycleFileCounts', () => {
    it('flattens SCC strings to files', () => {
        expect(cycleFileCounts(['a | b', 'c | d'])).toEqual({
            a: 1,
            b: 1,
            c: 1,
            d: 1,
        });
    });
});
