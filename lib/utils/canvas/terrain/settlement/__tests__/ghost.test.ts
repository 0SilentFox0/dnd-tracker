import { describe, expect, it } from 'vitest';

import { mockCtx, mockFactory } from './mock-ctx';

import { DEFAULT_SETTLEMENT_TOOL_STATE } from '@/lib/hooks/terrain-location';
import { drawSettlementGhost, type SettlementGhost } from '@/lib/utils/canvas/terrain/settlement/ghost';
import { type PaintCtx, STY } from '@/lib/utils/canvas/terrain/settlement/style';
import { alpha, bare } from '@/lib/utils/terrain/settlement/edit/__tests__/fixtures';
import { makeBundle } from '@/lib/utils/terrain/settlement/edit/bundle';

const tex = { biome: {}, pat: {}, avg: { terracotta: [1, 1, 1], slate: [1, 1, 1], shingle: [1, 1, 1], thatch: [1, 1, 1], lead: [1, 1, 1], moss: [1, 1, 1], stone: [1, 1, 1] }, roofSrc: {} } as unknown as PaintCtx['tex'];

function run(look: 'painted' | 'schematic', reason: SettlementGhost['reason'] = null) {
    const rec = mockCtx(800, 600);

    const s = bare(alpha());

    const bundle = makeBundle(s, 'hs', 300, 300, DEFAULT_SETTLEMENT_TOOL_STATE, { seed: 1 });

    drawSettlementGhost({ c: rec.ctx, st: 'c', S: STY.c, tex, createCanvas: mockFactory().createCanvas }, { bundle, reason, at: { x: 300, y: 300 } }, look);

    return rec;
}

describe('settlement ghost', () => {
    it('painted ghost paints the walls translucent and outlines the base in green or red', () => {
        const ok = run('painted');

        expect(ok.sets.some((x) => x.prop === 'globalAlpha' && x.value === 0.65)).toBe(true);
        expect(ok.sets.some((x) => x.prop === 'strokeStyle' && x.value === 'rgba(80,230,120,.85)')).toBe(true);
        expect(run('painted', 'occupied').sets.some((x) => x.prop === 'strokeStyle' && x.value === 'rgba(255,70,60,.95)')).toBe(true);
    });

    it('differs from the schematic ghost', () => {
        expect(run('painted').hash()).not.toBe(run('schematic').hash());
    });
});
