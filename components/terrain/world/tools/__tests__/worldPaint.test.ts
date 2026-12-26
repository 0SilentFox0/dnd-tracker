import { describe, expect, it, vi } from 'vitest';

import { createStrokeWriter } from '@/components/terrain/world/tools/worldPaint';
import type { TerrainEditorApi } from '@/lib/hooks/terrain';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';

function run(ground?: TerrainEditorApi['ground']) {
    const write = vi.fn();

    const api = {
        scene: { size: { w: 100, h: 100 } },
        maskSet: createMaskSet(100, 100, 7),
        beginMaskEdit: () => ({ write, commit: vi.fn() }),
        ground,
    } as unknown as TerrainEditorApi;

    const writer = createStrokeWriter({ current: { size: 4 } } as never);

    writer.down(api, { x: 50, y: 40 }, [{ channel: 'land', white: true, alpha: 1 }]);

    return write.mock.calls[0][0] as { y0: number; y1: number };
}

describe('createStrokeWriter', () => {
    it('writes under the cursor when there is no relief lift', () => {
        const area = run();

        expect(area.y0).toBeLessThanOrEqual(40);
        expect(area.y1).toBeLessThan(50);
    });

    it('writes at the ground point returned by api.ground', () => {
        const area = run((p) => ({ x: p.x, y: p.y + 20 }));

        expect(area.y0).toBeGreaterThanOrEqual(55);
        expect(area.y1).toBeGreaterThan(60);
    });
});
