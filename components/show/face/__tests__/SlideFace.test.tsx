// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SlideFace, type SlideFaceLive } from '../SlideFace';

import { createEphemeralInkStore } from '@/lib/hooks/show/live/ephemeral-ink-store';

vi.mock('next/image', () => ({
    default: (p: {
        src: string;
        alt: string;
        sizes: string;
        className?: string;
        style?: React.CSSProperties;
        onLoad?: (e: { currentTarget: unknown }) => void;
    }) => (
        <img
            src={p.src}
            alt={p.alt}
            data-sizes={p.sizes}
            className={p.className}
            style={p.style}
            onLoad={() =>
                p.onLoad?.({
                    currentTarget: { naturalWidth: 1600, naturalHeight: 900 },
                })
            }
        />
    ),
}));

const reducedMotion = vi.hoisted(() => ({ value: false }));

vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<typeof import('@/lib/hooks/common')>()),
    useReducedMotion: () => reducedMotion.value,
    useElementSize: () => ({
        ref: { current: null },
        size: { width: 1000, height: 1000 },
    }),
}));

afterEach(() => {
    cleanup();
    reducedMotion.value = false;
});

const image = {
    id: 's1',
    imageUrl: '/a.png',
    title: 'Tavern',
    caption: 'Warm light',
};

const text = {
    id: 's2',
    kind: 'text' as const,
    title: 'Chapter',
    text: 'Body text',
};

describe('SlideFace', () => {
    it('renders an image slide with alt and caption', () => {
        render(<SlideFace slide={image} variant="stage" />);
        expect(screen.getByRole('img').getAttribute('alt')).toBe('Tavern');
        expect(screen.getByRole('heading').textContent).toBe('Tavern');
        expect(screen.getByText('Warm light')).toBeTruthy();
    });

    it('renders a text slide without an image', () => {
        render(<SlideFace slide={text} variant="stage" />);
        expect(screen.queryByRole('img')).toBeNull();
        expect(screen.getByText('Chapter')).toBeTruthy();
        expect(screen.getByText('Body text')).toBeTruthy();
    });

    it('omits the caption when caption=false', () => {
        render(<SlideFace slide={image} variant="stage" caption={false} />);
        expect(screen.queryByText('Warm light')).toBeNull();
    });

    it('differs between stage and canvas', () => {
        const { unmount } = render(<SlideFace slide={image} variant="stage" />);

        const stage = screen.getByRole('img').getAttribute('data-sizes');

        expect(document.querySelector('.animate-in')).not.toBeNull();
        unmount();
        render(<SlideFace slide={image} variant="canvas" />);
        expect(screen.getByRole('img').getAttribute('data-sizes')).not.toBe(
            stage
        );
        expect(document.querySelector('.animate-in')).toBeNull();
    });

    it('text measure is set on the font-sized elements, not the wrapper', () => {
        const { container } = render(<SlideFace slide={text} variant="stage" />);

        const measured = [...container.querySelectorAll('*')].filter((el) =>
            el.classList.contains('max-w-[60ch]')
        );

        expect(measured).toHaveLength(0);
        expect(container.querySelector('.show-text-body')).toBeTruthy();
    });
});

describe('SlideFace stage ink', () => {
    it('uses palette-independent stage ink for caption and text slide', () => {
        const { container, rerender } = render(<SlideFace slide={image} variant="stage" />);

        expect(screen.getByRole('heading').className).toContain('--stage-ink');
        expect(screen.getByText('Warm light').className).toContain('--stage-ink-muted');
        rerender(<SlideFace slide={text} variant="stage" />);
        expect(screen.getByText('Chapter').className).toContain('--stage-ink');

        const textRoot = screen.getByText('Chapter').closest('.absolute');

        expect(textRoot?.className).not.toContain('bg-hud-');
        expect(textRoot?.className).toContain('bg-[var(--palette-art-shadow)]');
        expect(container.innerHTML).not.toMatch(/hud-ink|hud-bone/);
    });
});

describe('SlideFace look', () => {
    it('cover applies object-cover and focus position', () => {
        render(
            <SlideFace
                slide={{ ...image, fit: 'cover', focus: { x: 0.2, y: 0.8 } }}
                variant="stage"
            />
        );

        const img = screen.getByRole('img');

        expect(img.className).toContain('object-cover');
        expect(img.style.objectPosition).toBe('20% 80%');
    });

    it('default is object-contain with no object-position', () => {
        render(<SlideFace slide={image} variant="stage" />);

        const img = screen.getByRole('img');

        expect(img.className).toContain('object-contain');
        expect(img.style.objectPosition).toBe('');
    });

    it('Ken Burns wraps the image, and is dropped under reduced motion', () => {
        const { container, unmount } = render(
            <SlideFace slide={{ ...image, kenBurns: 'in' }} variant="canvas" />
        );

        expect(container.querySelector('.motion-kb-in')).not.toBeNull();
        unmount();
        reducedMotion.value = true;

        const again = render(
            <SlideFace slide={{ ...image, kenBurns: 'in' }} variant="canvas" />
        );

        expect(again.container.querySelector('[class*="motion-kb-"]')).toBeNull();
    });

    it('a text slide with legacy Ken Burns has no wrapper', () => {
        const { container } = render(
            <SlideFace slide={{ ...text, kenBurns: 'in' }} variant="stage" />
        );

        expect(container.querySelector('[class*="motion-kb-"]')).toBeNull();
    });

    it('caption style drives position, alignment and scrim', () => {
        const { container, unmount } = render(
            <SlideFace
                slide={{
                    ...image,
                    captionStyle: { pos: 'top', align: 'end', scrim: false },
                }}
                variant="stage"
            />
        );

        const cap = container.querySelector('.show-caption');

        expect(cap?.className).toContain('top-0');
        expect(cap?.className).toContain('text-right');
        expect(cap?.className).toContain('show-caption--plain');
        unmount();

        const def = render(<SlideFace slide={image} variant="stage" />);

        const dcap = def.container.querySelector('.show-caption');

        expect(dcap?.className).toContain('bottom-0');
        expect(dcap?.className).toContain('text-center');
    });
});

describe('SlideFace layers', () => {
    const layered = {
        ...image,
        layers: [
            {
                id: 'o1',
                type: 'image' as const,
                start: 'auto' as const,
                src: { kind: 'upload' as const, url: '/o.png' },
                box: { x: 0, y: 0, w: 0.5, h: 0.5 },
                appear: 'zoom' as const,
            },
        ],
    };

    it('renders no frame before the image has loaded', () => {
        const { container } = render(
            <SlideFace slide={layered} variant="stage" />
        );

        expect(container.querySelector('[data-image-frame]')).toBeNull();
    });

    it('places the frame at the contained image rect after load', () => {
        const { container } = render(
            <SlideFace slide={layered} variant="stage" />
        );

        fireEvent.load(container.querySelector('img')!);

        const frame = container.querySelector<HTMLElement>('[data-image-frame]');

        expect(frame?.style.top).toBe('218.75px');
        expect(frame?.querySelector('[data-layer-id="o1"]')).not.toBeNull();
        expect(frame?.querySelector('.motion-layer-zoom')).not.toBeNull();
    });

    it('drops appear classes under reduced motion', () => {
        reducedMotion.value = true;

        const { container } = render(
            <SlideFace slide={layered} variant="stage" />
        );

        fireEvent.load(container.querySelector('img')!);
        expect(container.querySelector('[data-layer-id="o1"]')).not.toBeNull();
        expect(container.querySelector('[class*="motion-layer-"]')).toBeNull();
    });

    it('skips edit-hidden layers and renders the surface inside the frame', () => {
        const { container } = render(
            <SlideFace
                slide={layered}
                variant="canvas"
                edit={{
                    hidden: new Set(['o1']),
                    preview: null,
                    animate: false,
                    surface: <i data-testid="surface" />,
                }}
            />
        );

        fireEvent.load(container.querySelector('img')!);
        expect(container.querySelector('[data-layer-id="o1"]')).toBeNull();
        expect(
            container.querySelector('[data-image-frame] [data-testid="surface"]')
        ).not.toBeNull();
    });
});

describe('SlideFace effects', () => {
    const fx = {
        ...image,
        layers: [
            {
                id: 'f1',
                type: 'effect' as const,
                start: 'auto' as const,
                kind: 'fog' as const,
                intensity: 2 as const,
            },
            {
                id: 'l1',
                type: 'effect' as const,
                start: 'auto' as const,
                kind: 'lightning' as const,
                intensity: 3 as const,
            },
        ],
    };

    const loaded = (ui: React.ReactElement) => {
        const r = render(ui);

        fireEvent.load(r.container.querySelector('img')!);

        return r.container;
    };

    it('reduced motion: no canvas and no lightning', () => {
        reducedMotion.value = true;
        vi.useFakeTimers();

        const c = loaded(<SlideFace slide={fx} variant="stage" />);

        expect(c.querySelector('canvas')).toBeNull();
        expect(c.querySelector('.show-fx-tone--fog')).not.toBeNull();
        act(() => {
            vi.advanceTimersByTime(16000);
        });
        vi.useRealTimers();
        expect(c.querySelector('.motion-lightning')).toBeNull();
    });

    it('stage not running: frame canvas, no lightning', () => {
        const c = loaded(<SlideFace slide={fx} variant="stage" running={false} />);

        expect(c.querySelector('canvas[data-slide-fx]')).not.toBeNull();
        expect(c.querySelector('.motion-lightning')).toBeNull();
    });

    it('canvas without animate: no lightning', () => {
        const c = loaded(
            <SlideFace
                slide={fx}
                variant="canvas"
                edit={{
                    hidden: new Set(),
                    preview: null,
                    animate: false,
                    surface: null,
                }}
            />
        );

        expect(c.querySelector('canvas')).not.toBeNull();
        expect(c.querySelector('.motion-lightning')).toBeNull();
    });

    it('stage running: lightning flashes after the schedule fires', () => {
        vi.useFakeTimers();

        const c = loaded(<SlideFace slide={fx} variant="stage" />);

        act(() => {
            vi.advanceTimersByTime(16000);
        });
        expect(c.querySelector('.motion-lightning')).not.toBeNull();
        vi.useRealTimers();
    });
});

describe('SlideFace live', () => {
    const layered = { ...image, layers: [] };

    const live = (over: Partial<SlideFaceLive> = {}): SlideFaceLive => ({
        stored: [],
        ink: createEphemeralInkStore(),
        strike: null,
        ...over,
    });

    const loaded = (ui: React.ReactElement) => {
        const r = render(ui);

        fireEvent.load(r.container.querySelector('img')!);

        return r;
    };

    it('without live there is no live ink', () => {
        const { container } = loaded(
            <SlideFace slide={layered} variant="stage" />
        );

        expect(container.querySelector('[data-live-ink]')).toBeNull();
    });

    it('stored ink draws a polyline inside the frame, surface after it', () => {
        const { container } = loaded(
            <SlideFace
                slide={layered}
                variant="stage"
                live={live({
                    stored: [
                        { id: 'k1', color: 'gold', width: 'm', pts: [0, 0, 1, 1] },
                    ],
                    surface: <i data-testid="live-surface" />,
                })}
            />
        );

        expect(
            container.querySelector('[data-image-frame] [data-live-ink] polyline')
        ).not.toBeNull();
        expect(
            container.querySelector('[data-image-frame] [data-testid="live-surface"]')
        ).not.toBeNull();
    });

    it('strike flashes in live fx mode, keyed by n; none under reduced motion', () => {
        const strike = { n: 1, intensity: 2 as const };

        const a = loaded(
            <SlideFace slide={layered} variant="stage" live={live({ strike })} />
        );

        expect(a.container.querySelectorAll('.show-fx-flash')).toHaveLength(1);
        a.unmount();

        const canvas = loaded(
            <SlideFace slide={layered} variant="canvas" live={live({ strike })} />
        );

        expect(canvas.container.querySelector('.show-fx-flash')).toBeNull();
        canvas.unmount();

        reducedMotion.value = true;

        const b = loaded(
            <SlideFace slide={layered} variant="stage" live={live({ strike })} />
        );

        expect(b.container.querySelector('.show-fx-flash')).toBeNull();
    });
});
