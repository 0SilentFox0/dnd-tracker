// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AnimatedFloorCanvas } from '../AnimatedFloorCanvas';

const renderer = vi.hoisted(() => ({
    resize: vi.fn(),
    setLayers: vi.fn(),
    frame: vi.fn(),
    dispose: vi.fn(),
}));

vi.mock('../animated-floor-renderer', () => ({ createAnimatedFloorRenderer: () => renderer }));
vi.mock('@/lib/hooks/common', () => ({
    useCoarsePointer: () => false,
    useWebglContext: () => ({ lost: false, generation: 0 }),
}));

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

const material = { code: 1, key: 'lava-1', texture: '/t.webp', animation: { speed: 0.03, pulse: 0.1 } };

describe('AnimatedFloorCanvas', () => {
    it('uses the baked terrain anim mask image when a group carries maskUrl', () => {
        const maskImage = { tag: 'mask' };

        const assets = new Map<string, unknown>([
            ['/t.webp', { tag: 'texture' }],
            ['/anim.png', maskImage],
        ]);

        const paint = { color: [0.1, 0.2, 0.3], wash: 0.5, repeat: 0.1, ripple: 1 };

        render(
            <AnimatedFloorCanvas
                map={{ cols: 4, rows: 4, gridType: 'square' }}
                groups={[{ code: 1, material, cells: [], maskUrl: '/anim.png', paint }] as never}
                assets={assets as never}
                mode="still"
                css={{ width: 100, height: 100 }}
                onLive={vi.fn()}
            />
        );

        const layers = renderer.setLayers.mock.calls[0][0];

        expect(layers).toHaveLength(1);
        expect(layers[0]).toMatchObject({ mask: maskImage, paint });
    });
});
