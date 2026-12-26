// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { OverlayImage } from '../OverlayImage';

import type { SlideLayer } from '@/types/media/show-layers';

vi.mock('next/image', () => ({
    default: (p: { src: string; sizes?: string }) => (
        <img src={p.src} data-sizes={p.sizes} alt="" />
    ),
}));

afterEach(cleanup);

const layer = (
    appear: 'zoom' | 'none'
): Extract<SlideLayer, { type: 'image' }> => ({
    id: 'o1',
    type: 'image',
    start: 'auto',
    src: { kind: 'upload', url: '/x.png' },
    box: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 },
    appear,
});

describe('OverlayImage', () => {
    it('positions by percentage box', () => {
        const { container } = render(
            <OverlayImage layer={layer('zoom')} appear={false} />
        );

        const el = container.querySelector<HTMLElement>('[data-layer-id]')!;

        expect(el.style.left).toBe('10%');
        expect(el.style.top).toBe('20%');
        expect(el.style.width).toBe('30%');
        expect(el.style.height).toBe('40%');
        expect(el.className).not.toContain('motion-layer');
    });

    it('derives sizes from the box width', () => {
        const { container } = render(
            <OverlayImage layer={layer('none')} appear={false} />
        );

        expect(container.querySelector('img')?.dataset.sizes).toBe('30vw');
    });

    it('applies the appear class only when appear is on', () => {
        const a = render(<OverlayImage layer={layer('zoom')} appear />);

        expect(a.container.querySelector('.motion-layer-zoom')).not.toBeNull();
        a.unmount();

        const b = render(<OverlayImage layer={layer('none')} appear />);

        expect(b.container.querySelector('[class*="motion-layer"]')).toBeNull();
    });

    it('exiting swaps the appear class for the exit fade', () => {
        const { container } = render(
            <OverlayImage layer={layer('zoom')} appear exiting />
        );

        expect(container.querySelector('.motion-layer-exit')).not.toBeNull();
        expect(container.querySelector('.motion-layer-zoom')).toBeNull();
    });
});
