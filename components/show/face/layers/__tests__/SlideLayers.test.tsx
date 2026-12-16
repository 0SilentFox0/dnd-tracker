// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SlideLayers } from '../SlideLayers';

import type { SlideLayer } from '@/types/show-layers';

vi.mock('next/image', () => ({
    default: (p: { src: string }) => <img src={p.src} alt="" />,
}));

afterEach(cleanup);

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

const motion = { appear: false };

describe('SlideLayers', () => {
    it('renders image layers below the drawing svg regardless of array order', () => {
        const { container } = render(
            <SlideLayers layers={[drawing, image]} aspect={1} motion={motion} />
        );

        const kids = Array.from(container.children);

        expect(kids[0].getAttribute('data-layer-id')).toBe('i1');
        expect(kids[1].tagName.toLowerCase()).toBe('svg');
    });

    it('renders nothing for effect layers', () => {
        const effect: SlideLayer = {
            id: 'e1',
            type: 'effect',
            start: 'auto',
            kind: 'fog',
            intensity: 1,
        };

        const { container } = render(
            <SlideLayers layers={[effect]} aspect={1} motion={motion} />
        );

        expect(container.innerHTML).toBe('');
    });
});
