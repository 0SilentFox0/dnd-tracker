// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { RevealMasks } from '../RevealMasks';

import { zoneClipPath } from '@/lib/utils/show/layers/zones';
import type { Zone } from '@/types/show-layers';

afterEach(cleanup);

const zones: Zone[] = [
    { shape: 'rect', box: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 } },
    { shape: 'ellipse', box: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 } },
    { shape: 'poly', pts: [0, 0, 1, 0, 0.5, 1] },
];

const layer = (zone: Zone, cover: 'dark' | 'fog', id = 'r') => ({
    id,
    type: 'reveal' as const,
    start: 'auto' as const,
    cover,
    zone,
});

describe('RevealMasks', () => {
    it.each(zones)('clips the $shape zone', (zone) => {
        const { container } = render(
            <RevealMasks layers={[layer(zone, 'dark')]} editing={false} />
        );

        const el = container.firstElementChild as HTMLElement;

        expect(el.style.clipPath).toBe(zoneClipPath(zone));
    });

    it('applies the cover class', () => {
        const { container } = render(
            <RevealMasks
                layers={[layer(zones[0], 'dark', 'a'), layer(zones[0], 'fog', 'b')]}
                editing={false}
            />
        );

        expect(container.querySelector('.show-reveal--dark')).not.toBeNull();
        expect(container.querySelector('.show-reveal--fog')).not.toBeNull();
    });

    it('editing dims the masks', () => {
        const { container, rerender } = render(
            <RevealMasks layers={[layer(zones[0], 'dark')]} editing />
        );

        expect(container.firstElementChild?.className).toContain('opacity-70');
        rerender(<RevealMasks layers={[layer(zones[0], 'dark')]} editing={false} />);
        expect(container.firstElementChild?.className).not.toContain('opacity-70');
    });

    it('exiting ids get the reveal exit class', () => {
        const { container } = render(
            <RevealMasks
                layers={[layer(zones[0], 'dark', 'a'), layer(zones[0], 'dark', 'b')]}
                editing={false}
                exiting={new Set(['b'])}
            />
        );

        expect(container.querySelectorAll('.motion-reveal-exit')).toHaveLength(1);
        expect(
            container.querySelector('[data-layer-id="b"]')?.className
        ).toContain('motion-reveal-exit');
    });
});
