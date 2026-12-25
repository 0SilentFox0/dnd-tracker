import { describe, expect, it } from 'vitest';

import {
    backgroundBox,
    backgroundColsOf,
    backgroundRowsOf,
    gridForCellSize,
    impliedCellPx,
    MAX_SIDE,
    MIN_SIDE,
} from '@/lib/utils/battle/grid';
import { bakedBackgroundSpan } from '@/lib/utils/battle/map-art/bake-size';

const tomb = { width: 1980, height: 1200 };

describe('розмір клітинки фону', () => {
    it('cols/rows — округлена кількість клітинок фону; ширина фону в клітинках без округлення', () => {
        expect(gridForCellSize(tomb, 99)).toEqual({
            cols: 20,
            rows: 12,
            backgroundCols: 20,
        });
        expect(gridForCellSize({ width: 1000, height: 600 }, 64)).toEqual({
            cols: 16,
            rows: 9,
            backgroundCols: 15.625,
        });
    });

    it('обмеження MIN_SIDE..MAX_SIDE', () => {
        expect(gridForCellSize({ width: 100, height: 100 }, 200)).toMatchObject(
            { cols: MIN_SIDE, rows: MIN_SIDE }
        );
        expect(
            gridForCellSize({ width: 9000, height: 9000 }, 24)
        ).toMatchObject({ cols: MAX_SIDE, rows: MAX_SIDE });
        expect(MAX_SIDE).toBe(60);
    });

    it('без збереженого масштабу фон вписується в cols×rows; клітинка — з нього', () => {
        expect(backgroundColsOf({ cols: 20, rows: 12 }, tomb)).toBeCloseTo(
            19.8
        );
        expect(impliedCellPx({ cols: 20, rows: 12 }, tomb)).toBe(100);
        expect(
            impliedCellPx(
                { cols: 16, rows: 9, backgroundCols: 15.625 },
                { width: 1000, height: 600 }
            )
        ).toBe(64);
    });

    it('рамка фону: зсув у частках клітинки; масштаб — лише коли відомі пропорції', () => {
        expect(backgroundBox({ cols: 20, rows: 12 }, 10, null)).toEqual({
            left: 0,
            top: 0,
            width: 200,
            height: 120,
        });
        expect(
            backgroundBox(
                { cols: 20, rows: 12, gridOffset: { x: 0.5, y: 0.25 } },
                40,
                0.6
            )
        ).toEqual({ left: -20, top: -10, width: 800, height: 480 });
        expect(
            backgroundBox(
                { cols: 16, rows: 9, backgroundCols: 15.625 },
                10,
                0.6
            )
        ).toEqual({ left: 0, top: 0, width: 160, height: 93.75 });
    });

    it('окрема кількість рядків фону дає неквадратні клітинки; без неї стара поведінка', () => {
        expect(
            backgroundBox(
                { cols: 16, rows: 9, backgroundCols: 10, backgroundRows: 8 },
                10,
                0.6
            )
        ).toMatchObject({ width: 100, height: 80 });
        expect(
            backgroundBox({ cols: 16, rows: 9, backgroundCols: 10 }, 10, 0.6)
        ).toMatchObject({ width: 100, height: 60 });
    });

    it('backgroundRowsOf: збережене або з пропорцій', () => {
        expect(
            backgroundRowsOf(
                { cols: 20, rows: 12, backgroundCols: 10, backgroundRows: 7 },
                tomb
            )
        ).toBe(7);
        expect(
            backgroundRowsOf({ cols: 20, rows: 12, backgroundCols: 19.8 }, tomb)
        ).toBeCloseTo(12);
    });
});

describe('backgroundBox fills the grid', () => {
    const base = { cols: 24, rows: 13, backgroundCols: 23.5 };

    it('stretches a calibrated image over a sub-cell gap on both axes', () => {
        const box = backgroundBox(base, 10, 12.4 / 23.5);

        expect(box.width).toBe(240);
        expect(box.height).toBe(130);
    });

    it('leaves a gap of a whole cell or more alone', () => {
        const box = backgroundBox(base, 10, 10 / 23.5);

        expect(box.width).toBe(240);
        expect(box.height).toBeCloseTo(100);
    });

    it.each(['square', 'hex'] as const)('%s: does not stretch a picture by a whole column, whatever the cell size', (grid) => {
        const span = bakedBackgroundSpan({ cols: 16, rows: 14, gridType: grid });

        for (let cellPx = 20; cellPx < 80; cellPx += 0.7) {
            const own = backgroundBox({ cols: 16, rows: 14, ...span }, cellPx, 1, grid);

            const box = backgroundBox({ cols: 17, rows: 15, ...span }, cellPx, 1, grid);

            expect(box.width).toBeCloseTo(own.width, 6);
            expect(box.height).toBeCloseTo(own.height, 6);
        }
    });

    it('keeps an explicit backgroundRows height', () => {
        const box = backgroundBox({ ...base, backgroundRows: 12.4 }, 10, 0.5);

        expect(box.height).toBeCloseTo(124);
    });
});
