import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { diffDumps, diffValues, flatSlots } from '../battle-sweep/diff-dumps';
import { normalised, slotTrace, traceSlots } from '../battle-sweep/dump';

const flat = { system: { key: 'wfrp', data: { cast: 1, frenzy: true } } };

const moved = {
    system: { key: 'wfrp', data: { cast: 1, ext: { fury: { frenzy: true } } } },
};

describe('battle-sweep dump', () => {
    it('replaces times and minted ids, keeps game numbers', () =>
        expect(
            normalised({
                b: new Date('2026-12-23T10:00:00.123Z'),
                a: 'unit-1798761600000-7f1f63b6-5a0c-4b57-9d1b-0a4ac6f7a111',
                hp: 17,
                pausedAt: 1798761600000,
            })
        ).toEqual({
            a: 'unit-<ms>-<uuid>',
            b: '<time>',
            hp: 17,
            pausedAt: '<ms>',
        }));

    it('traces a slot when its state changes, not when a field only moves', () => {
        const step = (name: string, battleData: { system?: unknown }) =>
            traceSlots(name, {
                id: 'b',
                initiativeOrder: [
                    { basicInfo: { id: 'p', name: 'P' }, battleData },
                ],
            });

        step('start', {});
        step('attack', flat);
        step('move', flat);
        step('spell', moved);
        step('next-turn', {});

        expect(slotTrace.map((t) => t.step)).toEqual([
            'start',
            'attack',
            'next-turn',
        ]);
    });
});

describe('battle-sweep diff', () => {
    const dirs: string[] = [];

    const dirWith = (files: Record<string, unknown>) => {
        const dir = mkdtempSync(join(tmpdir(), 'sweep-diff-'));

        dirs.push(dir);

        for (const [name, value] of Object.entries(files))
            writeFileSync(join(dir, name), JSON.stringify(value));

        return dir;
    };

    afterEach(() => {
        for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true });
    });

    it('names the path of each difference', () => {
        expect(diffValues({ a: [1, 2] }, { a: [1, 2] })).toEqual([]);
        expect(diffValues({ a: [1, 2], b: 1 }, { a: [1, 3, 4] })).toEqual([
            'a[1]\n    - 2\n    + 3',
            'a[2]\n    - (none)\n    + 4',
            'b\n    - 1\n    + (none)',
        ]);
    });

    it('sees a moved module field only in the strict mode', () => {
        const [a, b] = [
            dirWith({ 't.json': flat }),
            dirWith({ 't.json': moved }),
        ];

        expect(diffDumps(a, b, true)[0].lines).toEqual([]);
        expect(diffDumps(a, b, false)[0].lines).toHaveLength(2);
    });

    it('sees a changed value of a moved field in both modes', () => {
        const other = {
            system: {
                key: 'wfrp',
                data: { cast: 1, ext: { fury: { frenzy: 2 } } },
            },
        };

        const [a, b] = [
            dirWith({ 't.json': flat }),
            dirWith({ 't.json': other }),
        ];

        expect(diffDumps(a, b, true)[0].lines).toEqual([
            'system.data.frenzy\n    - true\n    + 2',
        ]);
    });

    it('keeps a field that two owners name the same way apart', () =>
        expect(
            flatSlots({
                key: 'd20',
                data: { used: 1, ext: { lair: { used: 2 } } },
            })
        ).toEqual({
            key: 'd20',
            data: { used: 1, ext: { 'lair.used': 2 } },
        }));

    it('leaves `ext` outside a system slot alone', () =>
        expect(flatSlots({ data: { ext: { a: { b: 1 } } } })).toEqual({
            data: { ext: { a: { b: 1 } } },
        }));

    it('reports a template without a reference', () => {
        const [{ lines }] = diffDumps(
            dirWith({}),
            dirWith({ 't.json': flat }),
            false
        );

        expect(lines).toHaveLength(1);
    });
});
