import { describe, expect, it } from 'vitest';

import { createHistory } from '@/lib/utils/terrain/history';
import { paintDab } from '@/lib/utils/terrain/mask/brush';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { applyDiff, finishPatch, snapshotTiles } from '@/lib/utils/terrain/mask/tiles';

const dab = { x: 70, y: 70, radius: 20, softness: 0.5, strength: 1 };

function stroke(set: ReturnType<typeof createMaskSet>, materials: number[]) {
    const rect = { x0: 40, y0: 40, x1: 100, y1: 100 };

    const patch = snapshotTiles(set, rect, [...new Set(materials.map((m) => m >> 2))]);

    for (const m of materials) {
        paintDab(set, m, dab, 'paint');
    }

    return finishPatch(set, patch);
}

const copy = (s: ReturnType<typeof createMaskSet>) => s.data.map((d) => d.slice());

describe('tile diff', () => {
    it('undo restores bytes, redo reapplies', () => {
        const set = createMaskSet(150, 130, 1);

        const orig = copy(set);

        const diff = stroke(set, [0]);

        const painted = copy(set);

        expect(painted[0]).not.toEqual(orig[0]);
        applyDiff(set, diff, 'undo');
        expect(set.data[0]).toEqual(orig[0]);
        applyDiff(set, diff, 'redo');
        expect(set.data[0]).toEqual(painted[0]);
    });

    it('covers two masks in one entry', () => {
        const set = createMaskSet(150, 130, 5);

        const orig = copy(set);

        const diff = stroke(set, [0, 4]);

        expect(new Set(diff.map((d) => d.mask))).toEqual(new Set([0, 1]));
        applyDiff(set, diff, 'undo');
        expect(set.data).toEqual(orig);
    });

    it('drops unchanged tiles', () => {
        const set = createMaskSet(150, 130, 1);

        const patch = snapshotTiles(set, { x0: 0, y0: 0, x1: 150, y1: 130 });

        expect(finishPatch(set, patch)).toEqual([]);
    });
});

describe('history', () => {
    const make = () => {
        const set = createMaskSet(150, 130, 1);

        return { set, diff: stroke(set, [0]) };
    };

    it('undo/redo walk the stack', () => {
        const h = createHistory();

        const { diff } = make();

        h.push({ kind: 'mask', diff });
        expect(h.canUndo).toBe(true);
        expect(h.undo()).toEqual({ kind: 'mask', diff });
        expect(h.canUndo).toBe(false);
        expect(h.canRedo).toBe(true);
        expect(h.redo()?.kind).toBe('mask');
        expect(h.redo()).toBeNull();
    });

    it('push after undo clears redo', () => {
        const h = createHistory();

        const { diff } = make();

        h.push({ kind: 'mask', diff });
        h.push({ kind: 'mask', diff });
        h.undo();
        h.push({ kind: 'scene', before: {}, after: { seed: 1 } });
        expect(h.canRedo).toBe(false);
    });

    it('an entry weighs what it changed, not the whole map', () => {
        const stamps = Array.from({ length: 3000 }, (_, i) => ({ t: 'castle', v: 0, x: i, y: i, s: 1, r: 0 }));

        const added = { t: 'castle', v: 1, x: 5, y: 5, s: 1, r: 0 };

        const h = createHistory();

        h.push({ kind: 'scene', before: { stamps }, after: { stamps: [...stamps, added] } });

        expect(h.bytes).toBeLessThan(60_000);
        expect(h.bytes).toBeGreaterThan(JSON.stringify(added).length);

        const one = h.bytes;

        h.push({ kind: 'stroke', steps: [{ kind: 'scene', before: { stamps }, after: { stamps: [] } }, { kind: 'scene', before: { seed: 1 }, after: { seed: 2 } }] });

        expect(h.bytes - one).toBeGreaterThan(JSON.stringify(stamps).length);
    });

    it('drops oldest entries over budget, leaving the mask untouched', () => {
        const { set, diff } = make();

        const size = diff.reduce((n, t) => n + t.before.length + t.after.length, 0);

        const h = createHistory(size * 2 + 1);

        const snap = copy(set);

        for (let i = 0; i < 5; i++) {
            h.push({ kind: 'mask', diff });
        }

        expect(h.bytes).toBeLessThanOrEqual(size * 2 + 1);
        expect(h.undo()).not.toBeNull();
        expect(h.undo()).not.toBeNull();
        expect(h.undo()).toBeNull();
        expect(set.data).toEqual(snap);
    });
});
