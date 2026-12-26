// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SlideLayers } from '../SlideLayers';

import type { SlideLayer } from '@/types/media/show-layers';

vi.mock('next/image', () => ({
    default: (p: { src: string }) => <img src={p.src} alt="" />,
}));

afterEach(cleanup);

const fog: SlideLayer = {
    id: 'f1',
    type: 'effect',
    start: 'auto',
    kind: 'fog',
    intensity: 1,
    zone: { shape: 'rect', box: { x: 0, y: 0, w: 0.5, h: 0.5 } },
};

const rain: SlideLayer = {
    id: 'f2',
    type: 'effect',
    start: 'auto',
    kind: 'rain',
    intensity: 2,
};

const drawing: SlideLayer = {
    id: 'd1',
    type: 'drawing',
    start: 'auto',
    shapes: [
        { id: 's1', kind: 'line', pts: [0, 0, 1, 1], color: 'gold', width: 's' },
    ],
};

const image: SlideLayer = {
    id: 'i1',
    type: 'image',
    start: 'auto',
    src: { kind: 'upload', url: '/x.png' },
    box: { x: 0, y: 0, w: 0.5, h: 0.5 },
    appear: 'none',
};

const motion = {
    appear: false,
    fx: 'frame' as const,
    density: 1,
    editing: false,
};

describe('SlideLayers', () => {
    it('renders image layers below the drawing svg regardless of array order', () => {
        const { container } = render(
            <SlideLayers layers={[drawing, image]} aspect={1} motion={motion} />
        );

        const kids = Array.from(container.children);

        expect(kids[0].getAttribute('data-layer-id')).toBe('i1');
        expect(kids[1].tagName.toLowerCase()).toBe('svg');
    });

    it('renders no canvas without particle layers', () => {
        const dark: SlideLayer = {
            id: 'e1',
            type: 'effect',
            start: 'auto',
            kind: 'darkness',
            intensity: 1,
        };

        const { container } = render(
            <SlideLayers layers={[dark]} aspect={1} motion={motion} />
        );

        expect(container.querySelector('canvas')).toBeNull();
    });

    it('frame mode mounts one canvas for particle layers', () => {
        const { container } = render(
            <SlideLayers layers={[fog, rain]} aspect={1} motion={motion} />
        );

        expect(container.querySelectorAll('canvas[data-slide-fx]')).toHaveLength(1);
    });

    it('static mode renders css tones with a clip-path and no canvas', () => {
        const { container } = render(
            <SlideLayers
                layers={[fog, rain]}
                aspect={1}
                motion={{ ...motion, fx: 'static' }}
            />
        );

        expect(container.querySelector('canvas')).toBeNull();

        const tone = container.querySelector<HTMLElement>('.show-fx-tone--fog');

        expect(tone?.style.clipPath).toContain('inset(');
        expect(container.querySelectorAll('[class*="show-fx-tone"]')).toHaveLength(1);
    });

    it('orders darkness, overlay, canvas, drawing, masks', () => {
        const dark: SlideLayer = {
            id: 'k1',
            type: 'effect',
            start: 'auto',
            kind: 'darkness',
            intensity: 2,
        };

        const reveal: SlideLayer = {
            id: 'r1',
            type: 'reveal',
            start: 'auto',
            cover: 'dark',
            zone: { shape: 'rect', box: { x: 0, y: 0, w: 0.5, h: 0.5 } },
        };

        const { container } = render(
            <SlideLayers
                layers={[reveal, drawing, fog, image, dark]}
                aspect={1}
                motion={motion}
            />
        );

        const order = Array.from(container.children).map(
            (c) =>
                c.getAttribute('data-layer-id') ??
                (c.hasAttribute('data-reveal-masks')
                    ? c.firstElementChild?.getAttribute('data-layer-id')
                    : c.tagName.toLowerCase())
        );

        expect(order).toEqual(['k1', 'i1', 'canvas', 'svg', 'r1']);
    });

    it('exiting ids reach images and reveals; without exiting the markup has no exit class', () => {
        const reveal: SlideLayer = {
            id: 'r1',
            type: 'reveal',
            start: 'auto',
            cover: 'dark',
            zone: { shape: 'rect', box: { x: 0, y: 0, w: 0.5, h: 0.5 } },
        };

        const plain = render(
            <SlideLayers layers={[image, reveal]} aspect={1} motion={motion} />
        );

        expect(plain.container.querySelector('[class*="-exit"]')).toBeNull();
        plain.unmount();

        const { container } = render(
            <SlideLayers
                layers={[image, reveal]}
                aspect={1}
                motion={{ ...motion, exiting: new Set(['i1', 'r1']) }}
            />
        );

        expect(container.querySelector('.motion-layer-exit')).not.toBeNull();
        expect(container.querySelector('.motion-reveal-exit')).not.toBeNull();
    });
});
