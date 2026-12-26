import { describe, expect, it } from 'vitest';

import { layoutLabels } from '@/lib/utils/canvas/terrain/world/label-layout';
import type { TerrainLabel } from '@/types/maps/terrain';

const measure = (l: TerrainLabel) => Array.from(l.text).map(() => l.size * 0.6);

const label = (p: Partial<TerrainLabel> = {}): TerrainLabel => ({ text: 'Vesperia', x: 0, y: 0, size: 20, ...p });

const rect = (l: TerrainLabel, p: { dx: number; dy: number; k: number }) => {
    const w = l.text.length * l.size * 0.6 * p.k;

    const h = l.size * p.k;

    return { x0: l.x + p.dx - w / 2, x1: l.x + p.dx + w / 2, y0: l.y + p.dy - h / 2, y1: l.y + p.dy + h / 2 };
};

const apart = (a: ReturnType<typeof rect>, b: ReturnType<typeof rect>) =>
    a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0;

describe('layoutLabels', () => {
    it('separates two labels at one point and keeps the higher priority one still', () => {
        const ls = [label({ text: 'Sea', kind: 'sea' }), label({ text: 'Allium', kind: 'region' })];

        const p = layoutLabels(ls, measure);

        expect(p[1]).toMatchObject({ dx: 0, dy: 0, k: 1, collides: false });
        expect(apart(rect(ls[0], p[0]), rect(ls[1], p[1]))).toBe(true);
    });

    it('separates three labels in a row', () => {
        const ls = [
            label({ text: 'Allium', x: 0, y: 0 }),
            label({ text: 'Vesperia', x: 40, y: 4 }),
            label({ text: 'Dragonia', x: 90, y: 2 }),
        ];

        const p = layoutLabels(ls, measure);

        expect(p.some((x) => x.collides)).toBe(false);

        for (let i = 0; i < 3; i++) {
            for (let j = i + 1; j < 3; j++) expect(apart(rect(ls[i], p[i]), rect(ls[j], p[j]))).toBe(true);
        }
    });

    it('leaves non-overlapping labels untouched', () => {
        const ls = [label({ x: 0 }), label({ x: 1000 })];

        expect(layoutLabels(ls, measure)).toEqual([
            { dx: 0, dy: 0, k: 1, collides: false },
            { dx: 0, dy: 0, k: 1, collides: false },
        ]);
    });

    it('is deterministic', () => {
        const ls = [label(), label({ text: 'B' }), label({ text: 'C', kind: 'area' })];

        expect(layoutLabels(ls, measure)).toEqual(layoutLabels(ls, measure));
    });

    it('moves a rotated label along its own normal', () => {
        const ls = [label({ text: 'Allium' }), label({ text: 'Dragon', size: 12, x: 10, y: 14, r: 0.4 })];

        const p = layoutLabels(ls, measure);

        expect(p[1].collides).toBe(false);
        expect(p[1].dx !== 0 || p[1].dy !== 0 || p[1].k < 1).toBe(true);
    });

    it('keeps an unplaceable label at its spot and flags it', () => {
        const ls = [label({ size: 400, text: 'WWWWWWWWWW' }), label({ size: 10, text: 'Tiny', kind: 'sea' })];

        const p = layoutLabels(ls, measure);

        expect(p[1]).toMatchObject({ dx: 0, dy: 0, k: 1, collides: true });
    });
});
