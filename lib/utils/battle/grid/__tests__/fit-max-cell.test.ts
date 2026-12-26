import { describe, expect, it } from 'vitest';

import {
    fitMapView,
    MAX_FIT_CELL_PX,
    MIN_TAP_CELL_PX,
    viewCellPx,
} from '@/lib/utils/battle/grid/map/fit';

const phone = { width: 390, height: 700 };

const opts = {
    rotatable: true,
    alwaysRotate: true,
    minCell: MIN_TAP_CELL_PX,
    maxCell: MAX_FIT_CELL_PX,
};

describe('fitMapView maxCell', () => {
    it('caps a small map so cells stay below the max', () => {
        const map = { cols: 2, rows: 3 };

        const view = fitMapView(phone, map, opts);

        expect(viewCellPx(view, map)).toBeCloseTo(MAX_FIT_CELL_PX);
        expect(view.width).toBeLessThanOrEqual(phone.width);
    });

    it('fits a 4x6 map to the width', () => {
        const map = { cols: 4, rows: 6 };

        const view = fitMapView(phone, map, opts);

        expect(view.width).toBeLessThanOrEqual(phone.width);
        expect(viewCellPx(view, map)).toBeLessThanOrEqual(MAX_FIT_CELL_PX);
    });

    it('large maps still honour the min tap cell', () => {
        const map = { cols: 40, rows: 30 };

        const view = fitMapView(phone, map, opts);

        expect(viewCellPx(view, map)).toBeGreaterThanOrEqual(MIN_TAP_CELL_PX - 0.01);
    });

    it('is a no-op without maxCell', () => {
        const map = { cols: 2, rows: 3 };

        expect(fitMapView(phone, map, { ...opts, maxCell: 0 }).width).toBeGreaterThan(
            fitMapView(phone, map, opts).width
        );
    });
});
