import { describe, expect, it } from 'vitest';

import { drawMasks, MASK_PX_PER_CELL, maskPixelSize } from '../mask-texture';

import type { HazardMaskCell } from '@/lib/utils/battle/grid';

interface Call {
    canvas: number;
    op: string;
    fill?: unknown;
    args?: number[];
}

function factory() {
    const calls: Call[] = [];

    let n = 0;

    const make = (w: number, h: number) => {
        const id = n++;

        let fill: unknown;

        const g = {
            set fillStyle(v: unknown) {
                fill = v;
            },
            get fillStyle() {
                return fill;
            },
            globalCompositeOperation: '',
            filter: '',
            fillRect: (...args: number[]) =>
                calls.push({ canvas: id, op: 'fillRect', fill, args }),
            beginPath: () => undefined,
            moveTo: () => undefined,
            lineTo: () => undefined,
            closePath: () => undefined,
            fill: () => calls.push({ canvas: id, op: 'fill', fill }),
            drawImage: () => calls.push({ canvas: id, op: 'drawImage' }),
        };

        return { width: w, height: h, getContext: () => g } as never;
    };

    return { make, calls };
}

const cell = (
    col: number,
    row: number,
    channel: HazardMaskCell['channel'],
    genericIndex?: number
): HazardMaskCell => ({ key: `${col}:${row}`, col, row, channel, genericIndex });

describe('drawMasks', () => {
    const grid = { cols: 4, rows: 3, kind: 'square' as const };

    it('sizes masks at 16 px per cell', () => {
        expect(maskPixelSize(grid)).toEqual({
            width: 4 * MASK_PX_PER_CELL,
            height: 3 * MASK_PX_PER_CELL,
        });
    });

    it('routes each channel to its texture and colour', () => {
        const { make, calls } = factory();

        drawMasks(
            [
                cell(0, 0, 'fire'),
                cell(1, 0, 'poison'),
                cell(2, 0, 'cold'),
                cell(3, 0, 'necrotic'),
                cell(0, 1, 'generic', 1),
            ],
            grid,
            make
        );

        const rects = calls.filter((c) => c.op === 'fillRect' && c.fill !== '#000');

        const fills = rects.map((c) => c.fill);

        expect(fills).toEqual(['#ff0000', '#00ff00', '#ff0000', '#0000ff', '#00ff00']);
        expect(rects[0].args).toEqual([0, 0, 16, 16]);
        expect(rects[2].args).toEqual([32, 0, 16, 16]);
    });

    it('returns three blurred canvases separate from the sharp one', () => {
        const { make, calls } = factory();

        const out = drawMasks([cell(0, 0, 'fire')], grid, make);

        expect(out).toHaveLength(3);
        expect(calls.filter((c) => c.op === 'drawImage')).toHaveLength(3);
    });

    it('folds generic indexes beyond the third slot', () => {
        const { make, calls } = factory();

        drawMasks([cell(0, 0, 'generic', 3)], grid, make);

        const fills = calls
            .filter((c) => c.op === 'fillRect' && c.fill !== '#000')
            .map((c) => c.fill);

        expect(fills).toEqual(['#0000ff']);
    });

    it('draws hex cells as polygons', () => {
        const { make, calls } = factory();

        drawMasks([cell(1, 1, 'acid')], { cols: 3, rows: 3, kind: 'hex' }, make);

        expect(calls.filter((c) => c.op === 'fill')).toHaveLength(1);
    });
});
