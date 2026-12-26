// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RevealMasks } from '../RevealMasks';

import { zoneClipPath } from '@/lib/utils/show/layers/zones';
import type { Zone } from '@/types/media/show-layers';

const measured = vi.hoisted(() => ({ width: 0, height: 0 }));

vi.mock('@/lib/hooks/common', () => ({
    useElementSize: () => ({ ref: { current: null }, size: { ...measured } }),
}));

afterEach(() => {
    cleanup();
    measured.width = 0;
    measured.height = 0;
});

const masks = (container: HTMLElement) =>
    container.querySelectorAll<HTMLElement>('[data-layer-id]');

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
    it.each(zones)('before measurement clips the $shape zone', (zone) => {
        const { container } = render(
            <RevealMasks layers={[layer(zone, 'dark')]} editing={false} />
        );

        expect(masks(container)[0].style.clipPath).toBe(zoneClipPath(zone));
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

        expect(masks(container)[0].className).toContain('opacity-70');
        rerender(<RevealMasks layers={[layer(zones[0], 'dark')]} editing={false} />);
        expect(masks(container)[0].className).not.toContain('opacity-70');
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

    describe('measured', () => {
        const measure = () => {
            measured.width = 800;
            measured.height = 450;
        };

        const svgOf = (container: HTMLElement) =>
            container.querySelector('svg[data-layer-id]') as SVGSVGElement;

        it.each(['dark', 'fog'] as const)('%s renders a feathered svg mask', (cover) => {
            measure();

            const { container } = render(
                <RevealMasks layers={[layer(zones[1], cover)]} editing={false} />
            );

            const svg = svgOf(container);

            expect(svg).not.toBeNull();
            expect(svg.querySelector('mask path')?.getAttribute('d')).toContain('A');
            expect(svg.querySelector('filter feGaussianBlur')).not.toBeNull();
            expect(svg.querySelector('[style*="clip-path"]')).toBeNull();
        });

        it('fog is textured turbulence, dark gets grain', () => {
            measure();

            const { container } = render(
                <RevealMasks
                    layers={[layer(zones[0], 'fog', 'f'), layer(zones[0], 'dark', 'd')]}
                    editing={false}
                />
            );

            const fog = container.querySelector('[data-layer-id="f"]');

            expect(
                fog?.querySelector('feTurbulence')?.getAttribute('type')
            ).toBe('fractalNoise');
            expect(
                container.querySelector('[data-layer-id="d"] feTurbulence')
            ).not.toBeNull();
        });

        it('drifts only in live fx', () => {
            measure();

            const fog = [layer(zones[0], 'fog')];

            const { container, rerender } = render(
                <RevealMasks layers={fog} editing={false} fx="static" />
            );

            expect(container.querySelector('.show-reveal-drift')).toBeNull();
            rerender(<RevealMasks layers={fog} editing={false} fx="frame" />);
            expect(container.querySelector('.show-reveal-drift')).toBeNull();
            rerender(<RevealMasks layers={fog} editing={false} fx="live" />);
            expect(container.querySelector('.show-reveal-drift')).not.toBeNull();
        });

        it('live fog drift is pre-rasterized: no inline filters, only the noise layer moves', () => {
            measure();

            const { container } = render(
                <RevealMasks layers={[layer(zones[1], 'fog', 'f')]} editing={false} fx="live" />
            );

            const host = container.querySelector('[data-layer-id="f"]') as HTMLElement;

            expect(host.tagName).toBe('DIV');
            expect(host.className).toContain('absolute inset-0');
            expect(host.querySelector('svg, feTurbulence, feGaussianBlur')).toBeNull();

            expect(host.querySelector(':scope > .show-reveal-drift')).not.toBeNull();
        });

        it('svg root fills the frame like the old clip box', () => {
            measure();

            const { container } = render(
                <div data-frame>
                    <RevealMasks layers={[layer(zones[0], 'dark')]} editing />
                </div>
            );

            const svg = svgOf(container);

            expect(svg.getAttribute('class')).toContain('absolute inset-0');
            expect(svg.getAttribute('class')).toContain('opacity-70');
            expect(svg.getAttribute('viewBox')).toBe('0 0 800 450');

            const wrapper = svg.parentElement as HTMLElement;

            expect(wrapper.className).toContain('absolute inset-0');
            expect(wrapper.parentElement?.hasAttribute('data-frame')).toBe(true);
        });

        it('mask and filter ids are unique per layer', () => {
            measure();

            const { container } = render(
                <RevealMasks
                    layers={[layer(zones[0], 'dark', 'a'), layer(zones[0], 'dark', 'b')]}
                    editing={false}
                />
            );

            const ids = [...container.querySelectorAll('mask')].map((m) => m.id);

            expect(new Set(ids).size).toBe(2);
        });
    });
});
