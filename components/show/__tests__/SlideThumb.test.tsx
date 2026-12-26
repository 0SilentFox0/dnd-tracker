// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SlideThumb } from '../SlideThumb';

vi.mock('@/components/common/entity/images/OptimizedImage', () => ({
    OptimizedImage: ({
        src,
        className,
        onNaturalSize,
    }: {
        src: string;
        className?: string;
        onNaturalSize?(s: { width: number; height: number }): void;
    }) => (
        <img
            src={src}
            alt=""
            className={className}
            onLoad={() => onNaturalSize?.({ width: 1600, height: 900 })}
        />
    ),
}));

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

describe('SlideThumb', () => {
    it('renders the image for an image slide', () => {
        const { container } = render(
            <SlideThumb slide={{ imageUrl: 'https://x/a.webp' }} width={64} height={36} />
        );

        expect(container.querySelector('img')).toBeTruthy();
    });

    it('renders a text tile with the title or the first words', () => {
        const { rerender } = render(
            <SlideThumb slide={{ title: 'Rules', text: 'abc' }} width={64} height={36} label />
        );

        expect(screen.getByTestId('text-slide-thumb')).toBeTruthy();
        expect(screen.getByText('Rules')).toBeTruthy();

        rerender(
            <SlideThumb slide={{ text: 'one two three' }} width={64} height={36} label />
        );

        expect(screen.getByText('one two three')).toBeTruthy();
    });

    const layered = {
        imageUrl: 'https://x/a.webp',
        layers: [
            { id: 'f', type: 'effect', start: 'manual', kind: 'rain', intensity: 2 },
            {
                id: 'r',
                type: 'reveal',
                start: 'auto',
                zone: { shape: 'rect', box: { x: 0, y: 0, w: 0.5, h: 0.5 } },
                cover: 'dark',
            },
        ],
    } as const;

    it('renders no wrapper without the layers prop', () => {
        const { container } = render(
            <SlideThumb slide={{ ...layered, layers: [...layered.layers] }} width={64} height={36} />
        );

        expect(container.querySelector('span.relative')).toBeNull();
        expect(container.querySelector('[data-image-frame]')).toBeNull();
    });

    it('draws only the opening state statically after the image loads', () => {
        const { container } = render(
            <SlideThumb
                slide={{ ...layered, layers: [...layered.layers] }}
                width={64}
                height={36}
                layers={{ fit: 'contain' }}
            />
        );

        expect(container.querySelector('[data-image-frame]')).toBeNull();

        act(() => {
            fireEvent.load(container.querySelector('img') as HTMLElement);
        });

        const frame = container.querySelector('[data-image-frame]');

        expect(frame?.querySelector('[data-layer-id="r"]')).not.toBeNull();
        expect(container.querySelector('[data-layer-id="f"]')).toBeNull();
        expect(frame?.querySelector('canvas')).toBeNull();
        expect(container.querySelector('canvas')).toBeNull();
    });

    it('positions the image by the slide focus so layers line up', () => {
        const { container } = render(
            <SlideThumb
                slide={{ ...layered, layers: [...layered.layers], focus: { x: 0.2, y: 0.8 } }}
                width={64}
                height={36}
                layers={{ fit: 'cover' }}
            />
        );

        expect(
            (container.querySelector('span.relative') as HTMLElement).style.getPropertyValue(
                '--thumb-focus'
            )
        ).toBe('20% 80%');
    });

    it.each([
        ['cover', 'object-cover'],
        ['contain', 'object-contain'],
    ] as const)('uses a static %s class on the image', (fit, cls) => {
        const { container } = render(
            <SlideThumb
                slide={{ ...layered, layers: [...layered.layers] }}
                width={64}
                height={36}
                layers={{ fit }}
            />
        );

        expect(container.querySelector('img')?.className).toContain(cls);
    });

    it('applies fit and focus to a slide without layers too', () => {
        const { container } = render(
            <SlideThumb
                slide={{ imageUrl: 'https://x/a.webp', focus: { x: 0, y: 0 } }}
                width={64}
                height={36}
                layers={{ fit: 'cover' }}
            />
        );

        expect(container.querySelector('img')?.className).toContain('object-cover');
        expect(container.querySelector('span.relative')).not.toBeNull();
    });

    it('drops the measured size when the image url changes', () => {
        const slide = { ...layered, layers: [...layered.layers] };

        const { container, rerender } = render(
            <SlideThumb slide={slide} width={64} height={36} layers={{ fit: 'contain' }} />
        );

        act(() => {
            fireEvent.load(container.querySelector('img') as HTMLElement);
        });

        expect(container.querySelector('[data-image-frame]')).not.toBeNull();

        rerender(
            <SlideThumb
                slide={{ ...slide, imageUrl: 'https://x/b.webp' }}
                width={64}
                height={36}
                layers={{ fit: 'contain' }}
            />
        );

        expect(container.querySelector('[data-image-frame]')).toBeNull();
    });
});
