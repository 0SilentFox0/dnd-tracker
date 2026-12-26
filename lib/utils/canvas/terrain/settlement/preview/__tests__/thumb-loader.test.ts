import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { mockCtx } from '@/lib/utils/canvas/terrain/settlement/__tests__/mock-ctx';
import { resetSettlementPreviewCache } from '@/lib/utils/canvas/terrain/settlement/preview/style-preview';
import { resetSettlementSwatchCache, SETTLEMENT_SWATCH_IDS } from '@/lib/utils/canvas/terrain/settlement/preview/swatches';
import { loadSettlementPreviews, loadSettlementSwatches } from '@/lib/utils/canvas/terrain/settlement/preview/thumb-loader';
import { FakeTerrainWorker, stubTerrainWorker } from '@/lib/workers/__tests__/fake-terrain-worker';

class FakeOffscreenCanvas {
    private readonly ctx: unknown;

    constructor(readonly width: number, readonly height: number) {
        this.ctx = mockCtx(width, height).ctx;
    }

    getContext() {
        return this.ctx;
    }

    convertToBlob({ type }: { type: string }) {
        return Promise.resolve(new Blob(['ab'], { type }));
    }
}

const signal = () => new AbortController().signal;

describe('thumbnails of a settlement', () => {
    // the worker of the pictures outlives a test, so the stubs do too
    beforeAll(() => {
        stubTerrainWorker(vi.stubGlobal);
        vi.stubGlobal('OffscreenCanvas', FakeOffscreenCanvas);
    });

    afterAll(() => void vi.unstubAllGlobals());

    beforeEach(() => {
        resetSettlementSwatchCache();
        resetSettlementPreviewCache();
    });

    it('are drawn in a worker, once for all who ask, and kept', async () => {
        const [a, b] = [loadSettlementSwatches('color', 'painted', signal()), loadSettlementSwatches('color', 'painted', signal())];

        await FakeTerrainWorker.last.answer();

        const map = await a;

        expect([...map!.keys()]).toEqual(SETTLEMENT_SWATCH_IDS);
        expect(map!.get('dock')).toBe('data:image/png;base64,YWI=');
        expect(await b).toBe(map);
        expect(await loadSettlementSwatches('color', 'painted', signal())).toBe(map);
        expect(FakeTerrainWorker.last.posted.map(({ kind }) => kind)).toEqual(['swatches']);
    });

    it('the style cards come from the same worker', async () => {
        const cards = loadSettlementPreviews();

        await FakeTerrainWorker.last.answer();

        expect([...(await cards).entries()]).toEqual(['color:painted', 'color:schematic', 'ink:schematic'].map((key) => [key, 'data:image/webp;base64,YWI=']));
        expect((await loadSettlementPreviews()).size).toBe(3);
        expect(FakeTerrainWorker.last.posted.filter(({ kind }) => kind === 'cards')).toHaveLength(1);
    });

    it('nobody waits for the page to draw them after an abort', async () => {
        const report = vi.spyOn(console, 'error').mockImplementation(() => undefined);

        const stop = new AbortController();

        const swatches = loadSettlementSwatches('ink', 'schematic', stop.signal);

        stop.abort();
        await FakeTerrainWorker.last.answer({ ok: false, error: 'no 2d context' });

        expect(await swatches).toBeNull();
        expect(report).toHaveBeenCalledOnce();
    });
});
