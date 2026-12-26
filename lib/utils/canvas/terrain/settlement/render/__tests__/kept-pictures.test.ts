import { beforeEach, describe, expect, it } from 'vitest';

import { CELL, type CellCanvas, cellCanvas } from '@/lib/utils/canvas/terrain/settlement/__tests__/cell-canvas';
import { createKeptPictures, type KeptPictures } from '@/lib/utils/canvas/terrain/settlement/render/kept-pictures';

const SIZE = 4 * CELL;

const cellsOf = (canvas: HTMLCanvasElement) => [...(canvas as unknown as CellCanvas).cells];

const [a, b, c] = [{}, {}, {}];

let made = 0;

let pictures: KeptPictures<object>;

const canvas = (colour: string) => {
    const cv = cellCanvas(SIZE, SIZE);

    const ctx = cv.getContext('2d')!;

    ctx.fillStyle = colour;
    ctx.fillRect(CELL, CELL, CELL, CELL);

    return ctx;
};

function paint(owner: object, colour: string): string {
    const ctx = canvas(colour);

    if (pictures.of(owner).restore(ctx)) return 'kept';

    pictures.of(owner).keep(ctx);

    return 'painted';
}

beforeEach(() => {
    made = 0;
    pictures = createKeptPictures((w, h) => {
        made++;

        return cellCanvas(w, h);
    }, 2);
});

describe('kept pictures', () => {
    it('are kept from the second painting on', () => {
        expect([paint(a, 'red'), made]).toEqual(['painted', 0]);
        expect([paint(a, 'red'), made]).toEqual(['painted', 1]);
        expect([paint(a, 'red'), made]).toEqual(['kept', 1]);
        expect(paint(b, 'red')).toBe('painted');
    });

    it('replace what is on the canvas, whatever its transform, and are not changed by what is painted over them', () => {
        const first = canvas('red');

        const want = cellsOf(first.canvas);

        for (let i = 0; i < 2; i++) pictures.of(a).keep(first);

        first.fillRect(0, 0, SIZE, SIZE);

        for (let i = 0; i < 2; i++) {
            const next = canvas('blue');

            next.setTransform(2, 0, 0, 2, -5, -7);
            expect(pictures.of(a).restore(next)).toBe(true);
            expect(cellsOf(next.canvas)).toEqual(want);
            expect(next.getTransform()).toMatchObject({ a: 2, e: -5, f: -7 });
            next.fillRect(0, 0, SIZE, SIZE);
        }
    });

    it('the one not used for the longest time makes room, its canvas is used again', () => {
        for (const owner of [a, a, b, b, a, c, c]) paint(owner, 'red');

        expect([a, b, c].map((owner) => paint(owner, 'red'))).toEqual(['kept', 'painted', 'painted']);
        expect(made).toBe(2);
    });

    it('a forgotten one is painted again', () => {
        for (const owner of [a, a]) paint(owner, 'red');

        pictures.forget(a);
        expect([paint(a, 'red'), paint(a, 'red'), made]).toEqual(['painted', 'kept', 1]);
    });
});
