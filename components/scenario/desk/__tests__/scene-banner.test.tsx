// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SceneBanner } from '../SceneBanner';

import {
    DEFAULT_BANNER_POSITION,
    DEFAULT_SCENE_BANNER,
} from '@/lib/utils/scenario/cover';

const deck = vi.hoisted(() => ({ data: undefined as unknown }));

vi.mock('@/lib/hooks/show', () => ({ useDeck: () => deck }));

vi.mock('next-intl', () => ({
    useTranslations: () => (key: string, v?: { title: string }) =>
        v ? `${key}:${v.title}` : key,
}));

vi.mock('next/image', () => ({
    default: ({ fill, priority, unoptimized, alt, ...rest }: Record<string, unknown>) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img alt={alt as string} {...(rest as object)} data-fill={String(fill)} data-priority={String(priority)} />
    ),
}));

afterEach(() => {
    cleanup();
    deck.data = undefined;
});

const props = { campaignId: 'c1', badge: 'Chapter 1', title: 'Heist' };

describe('SceneBanner', () => {
    it('default cover: bundled banner, decorative, default position', () => {
        const { container } = render(
            <SceneBanner {...props} cover={{ kind: 'default' }} />
        );

        const img = container.querySelector('img') as HTMLImageElement;

        expect(img.getAttribute('src')).toContain(DEFAULT_SCENE_BANNER);
        expect(img.getAttribute('alt')).toBe('');
        expect(img.style.objectPosition).toBe(DEFAULT_BANNER_POSITION);
        expect(screen.getByText('Chapter 1')).toBeTruthy();
        expect(screen.getByText('Heist')).toBeTruthy();
    });

    it('slide cover: the slide image, decorative; default while the deck loads', () => {
        const cover = { kind: 'slide', deckId: 'd', slideId: 's' } as const;

        const { container, rerender } = render(
            <SceneBanner {...props} cover={cover} />
        );

        expect(container.querySelector('img')?.getAttribute('src')).toContain(
            DEFAULT_SCENE_BANNER
        );

        deck.data = { slides: [{ id: 's', imageUrl: '/slide.webp', focus: { x: 0.2, y: 0.8 } }] };
        rerender(<SceneBanner {...props} cover={cover} />);

        const img = container.querySelector('img') as HTMLImageElement;

        expect(img.getAttribute('src')).toContain('slide.webp');
        expect(img.getAttribute('alt')).toBe('');
        expect(img.style.objectPosition).toBe('20% 80%');
    });

    it('url cover: alt carries the title; tools render', () => {
        const { container } = render(
            <SceneBanner
                {...props}
                cover={{ kind: 'url', url: '/mine.webp' }}
                tools={<button type="button">Aa</button>}
            />
        );

        expect(container.querySelector('img')?.getAttribute('alt')).toBe(
            'alt:Heist'
        );
        expect(screen.getByText('Aa')).toBeTruthy();
    });
});
