import { describe, expect, it, vi } from 'vitest';

import { mockCtx, type Rec } from '@/lib/utils/canvas/terrain/settlement/__tests__/mock-ctx';
import { renderSettlementSwatch, renderSettlementSwatches, renderSettlementSwatchesChunked, resetSettlementSwatchCache, SETTLEMENT_SWATCH_IDS } from '@/lib/utils/canvas/terrain/settlement/preview/swatches';
import type { SettlementTextures } from '@/lib/utils/canvas/terrain/settlement/textures';

const tex: SettlementTextures = {
    biome: {},
    pat: {},
    avg: { terracotta: [1, 1, 1], slate: [1, 1, 1], shingle: [1, 1, 1], thatch: [1, 1, 1], lead: [1, 1, 1], moss: [1, 1, 1], stone: [1, 1, 1] },
    roofSrc: {},
};

function factory() {
    const made: Rec[] = [];

    const make = vi.fn((w: number, h: number) => {
        const rec = mockCtx(w, h);

        made.push(rec);

        return { width: w, height: h, getContext: () => rec.ctx, toDataURL: () => 'data:image/png;base64,AA' } as unknown as HTMLCanvasElement;
    });

    return { make, made };
}

describe('settlement swatches', () => {
    it('renders every palette item and parameter value to a data URL', () => {
        expect(SETTLEMENT_SWATCH_IDS).toHaveLength(36);

        resetSettlementSwatchCache();

        const f = factory();

        const map = renderSettlementSwatches('color', tex, f.make);

        expect(map.size).toBe(36);

        for (const url of map.values()) expect(url).toMatch(/^data:image\/png/);
    });

    it('renders in chunks, one scheduled step each, and caches the result', () => {
        resetSettlementSwatchCache();

        const queue: (() => void)[] = [];

        const schedule = (run: () => void) => {
            queue.push(run);

            return () => {};
        };

        const done = vi.fn();

        renderSettlementSwatchesChunked('color', tex, 'schematic', done, schedule, factory().make);

        let steps = 0;

        for (let next = queue.shift(); next; next = queue.shift()) {
            next();
            steps++;
        }

        expect(steps).toBe(Math.ceil(36 / 4));
        expect(done).toHaveBeenCalledOnce();
        expect(done.mock.calls[0][0].size).toBe(36);

        renderSettlementSwatchesChunked('color', tex, 'schematic', done, schedule);

        expect(queue).toHaveLength(0);
        expect(done).toHaveBeenCalledTimes(2);
    });

    it('renders a style once and serves the cache afterwards', () => {
        resetSettlementSwatchCache();

        const f = factory();

        renderSettlementSwatches('ink', tex, f.make);

        const calls = f.make.mock.calls.length;

        renderSettlementSwatches('ink', tex, f.make);

        expect(f.make.mock.calls.length).toBe(calls);
    });

    it('fills the dock tile with water before the layers', () => {
        const f = factory();

        renderSettlementSwatch('dock', 'color', tex, f.make);

        const out = f.made[0];

        expect(out.sets.find((s) => s.prop === 'fillStyle')?.value).toBe('#6fa3b4');
        expect(out.calls.some((c) => c.name === 'drawImage')).toBe(true);
    });

    it('caches the painted and schematic looks separately', () => {
        resetSettlementSwatchCache();

        const f = factory();

        renderSettlementSwatches('color', tex, f.make, 'schematic');

        const after = f.make.mock.calls.length;

        renderSettlementSwatches('color', tex, f.make, 'painted');
        expect(f.make.mock.calls.length).toBeGreaterThan(after);

        const again = f.make.mock.calls.length;

        renderSettlementSwatches('color', tex, f.make, 'painted');
        renderSettlementSwatches('color', tex, f.make, 'schematic');
        expect(f.make.mock.calls.length).toBe(again);
    });

    it('draws the painted tile with the raised dock painter', () => {
        const f = factory();

        renderSettlementSwatch('dock', 'color', tex, f.make, 'painted');

        expect(f.made[2].calls.some((c) => c.name === 'translate' && (c.args[1] as number) < 0)).toBe(true);
    });
});
