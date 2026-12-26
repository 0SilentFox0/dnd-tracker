// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

const paintBase = vi.fn();

const paintTop = vi.fn();

vi.mock('@/lib/utils/canvas/terrain/settlement/paint-base', () => ({ paintBase: (...a: unknown[]) => paintBase(...a) }));
vi.mock('@/lib/utils/canvas/terrain/settlement/paint-top', () => ({ paintTop: (...a: unknown[]) => paintTop(...a) }));

import { mockFactory } from '@/lib/utils/canvas/terrain/settlement/__tests__/mock-ctx';
import { renderSettlementPreviewCpu } from '@/lib/utils/canvas/terrain/settlement/preview/preview-cpu';
import { emptyLocationScene } from '@/lib/utils/terrain/settlement/scene';

describe('renderSettlementPreviewCpu', () => {
    it('paints both layers at preview scale over a water fill', () => {
        const f = mockFactory();

        vi.spyOn(document, 'createElement').mockImplementation(() => f.createCanvas(512, 366));

        renderSettlementPreviewCpu(emptyLocationScene({ w: 512, h: 366 }, 3));

        expect(paintBase).toHaveBeenCalledTimes(1);
        expect(paintTop.mock.calls[0][3]).toBeCloseTo(512 / 1400, 5);
        expect(f.made.some((m) => m.sets.some((s) => s.prop === 'fillStyle' && s.value === '#6fa3b4'))).toBe(true);
    });
});
