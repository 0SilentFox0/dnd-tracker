import { describe, expect, it, vi } from 'vitest';

import { mockCtx } from '@/lib/utils/canvas/terrain/settlement/__tests__/mock-ctx';
import {
    renderSettlementPreviews,
    resetSettlementPreviewCache,
    settlementPreviewKey,
    settlementPreviewScene,
    STYLE_CARD,
} from '@/lib/utils/canvas/terrain/settlement/preview/style-preview';
import type { SettlementTextures } from '@/lib/utils/canvas/terrain/settlement/textures';

const tex: SettlementTextures = {
    biome: {},
    pat: {},
    avg: { terracotta: [1, 1, 1], slate: [1, 1, 1], shingle: [1, 1, 1], thatch: [1, 1, 1], lead: [1, 1, 1], moss: [1, 1, 1], stone: [1, 1, 1] },
    roofSrc: {},
};

const make = vi.fn((w: number, h: number) => ({ width: w, height: h, getContext: () => mockCtx(w, h).ctx, toDataURL: () => 'data:image/webp;base64,AA' }) as unknown as HTMLCanvasElement);

describe('settlement style preview', () => {
    it('has a deterministic scene with houses, trees and a road', () => {
        const a = settlementPreviewScene();

        expect(a.houses.length).toBeGreaterThanOrEqual(3);
        expect(a.trees.length).toBeGreaterThan(0);
        expect(a.roads.length).toBeGreaterThan(0);
        expect(settlementPreviewScene()).toEqual(a);
    });

    it('collapses ink to a single look', () => {
        expect(settlementPreviewKey('ink', 'painted')).toBe(settlementPreviewKey('ink', 'schematic'));
        expect(settlementPreviewKey('color', 'painted')).not.toBe(settlementPreviewKey('color', 'schematic'));
    });

    it('renders each distinct card once at the preview size', () => {
        resetSettlementPreviewCache();

        const map = renderSettlementPreviews(tex, make);

        expect([...map.keys()].sort()).toEqual(['color:painted', 'color:schematic', 'ink:schematic']);
        expect(make).toHaveBeenCalledWith(STYLE_CARD.px.w, STYLE_CARD.px.h);

        const calls = make.mock.calls.length;

        renderSettlementPreviews(tex, make);

        expect(make.mock.calls.length).toBe(calls);
    });
});
