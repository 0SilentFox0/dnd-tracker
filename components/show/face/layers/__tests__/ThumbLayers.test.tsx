// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThumbLayers } from '../ThumbLayers';

import type { Slide } from '@/types/media/show';

vi.stubGlobal(
    'ResizeObserver',
    class {
        observe() {}
        disconnect() {}
    }
);

vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    width: 160,
    height: 90,
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: 160,
    bottom: 90,
    toJSON: () => ({}),
});

afterEach(cleanup);

const slide: Slide = {
    id: 's',
    imageUrl: 'u',
    layers: [{ id: 'f', type: 'effect', start: 'auto', kind: 'fog', intensity: 2 }],
};

describe('ThumbLayers', () => {
    it('renders nothing inside until the natural size is known', () => {
        const { container } = render(
            <ThumbLayers layers={slide.layers ?? []} fit="contain" natural={null} />
        );

        expect(container.querySelector('[data-image-frame]')).toBeNull();
    });

    it('scopes the ink variables so thumbnails outside a stage resolve them', () => {
        const { container } = render(
            <ThumbLayers
                layers={slide.layers ?? []}
                fit="contain"
                natural={{ width: 1600, height: 900 }}
            />
        );

        expect(container.firstElementChild?.classList.contains('show-ink-scope')).toBe(true);
    });

    it('draws fog as a static tone and never a canvas', () => {
        const { container } = render(
            <ThumbLayers
                layers={slide.layers ?? []}
                fit="contain"
                natural={{ width: 1600, height: 900 }}
            />
        );

        expect(container.querySelector('.show-fx-tone--fog')).not.toBeNull();
        expect(container.querySelector('canvas')).toBeNull();
    });
});
