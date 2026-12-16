// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ShowStage } from '../stage/ShowStage';

vi.mock('@/lib/hooks/world', () => ({
    useShowWorld: () => ({
        status: 'ready',
        props: { detail: { map: { id: 'm1' } }, heroes: [] },
        mapId: 'm1',
    }),
    useWorldDive: (p: unknown) => ({ shown: p, phase: 'idle', origin: null }),
}));

vi.mock('@/components/world/map/WorldMapView', () => ({
    WorldMapView: () => <div />,
}));

vi.mock('next/image', () => ({
    default: (p: { src: string; alt: string }) => (
        <img src={p.src} alt={p.alt} />
    ),
}));

afterEach(cleanup);

const show = (over = {}) => ({
    deckId: 'd1',
    deckTitle: 'Таверна',
    slide: {
        id: 'slide-0001',
        imageUrl: 'https://x.supabase.co/a.webp',
        title: 'Корчма «Гриф»',
        caption: 'Минуло три дні',
    },
    nextImageUrl: 'https://x.supabase.co/b.webp',
    audio: null,
    seq: 1,
    ...over,
});

describe('ShowStage', () => {
    it('картинка, титр і попереднє завантаження наступної', () => {
        const { container } = render(
            <ShowStage campaignId="c1" show={show()} />
        );

        expect(screen.getByText('Корчма «Гриф»')).toBeTruthy();
        expect(screen.getByText('Минуло три дні')).toBeTruthy();
        expect(
            container
                .querySelector('[data-slide-preload] img')
                ?.getAttribute('src')
        ).toBe('https://x.supabase.co/b.webp');
    });

    it('показ не йде — очікування', () => {
        render(
            <ShowStage
                campaignId="c1"
                show={show({ deckId: null, slide: null, nextImageUrl: null })}
            />
        );

        expect(screen.getByText('show.waiting.notStarted')).toBeTruthy();
    });

    it('заглушка ввімкнена — картинка заглушки замість слайда, наступна все одно вантажиться', () => {
        const cover = {
            deckId: 'd2',
            slide: {
                id: 'slide-0009',
                imageUrl: 'https://x.supabase.co/cover.webp',
                title: 'Перерва',
            },
        };

        const { container } = render(
            <ShowStage campaignId="c1" show={show({ curtain: true, cover })} />
        );

        expect(screen.getByText('Перерва')).toBeTruthy();
        expect(screen.queryByText('Корчма «Гриф»')).toBeNull();
        expect(
            container.querySelector('[data-slide-preload] img')
        ).toBeTruthy();
    });

    it('показ не йде, але заглушку задано — її картинка', () => {
        render(
            <ShowStage
                campaignId="c1"
                show={show({
                    deckId: null,
                    slide: null,
                    nextImageUrl: null,
                    cover: {
                        deckId: 'd2',
                        slide: {
                            id: 'slide-0009',
                            imageUrl: 'https://x.supabase.co/cover.webp',
                            title: 'Скоро',
                        },
                    },
                })}
            />
        );

        expect(screen.getByText('Скоро')).toBeTruthy();
        expect(screen.queryByText('show.waiting.notStarted')).toBeNull();
    });

    it('заглушка без картинки — стандартний екран перерви', () => {
        render(<ShowStage campaignId="c1" show={show({ curtain: true })} />);

        expect(screen.getByText('show.waiting.paused')).toBeTruthy();
    });
});

const worldShow = () => show({ world: { mapId: 'm1' } });

describe('ShowStage readOnly', () => {
    it('DM бачить підпис карти світу, у режимі гравця — ні', () => {
        const { container, rerender } = render(
            <ShowStage campaignId="c1" isDM show={worldShow()} />
        );

        expect(container.textContent).toContain('world.show.dmNotice');

        rerender(
            <ShowStage campaignId="c1" isDM readOnly show={worldShow()} />
        );

        expect(container.textContent).not.toContain('world.show.dmNotice');
    });
});

describe('ShowStage: text slide', () => {
    it('renders title, paragraphs and a table without an image or caption', () => {
        const { container } = render(
            <ShowStage
                campaignId="c1"
                show={show({
                    slide: {
                        id: 'slide-text1',
                        kind: 'text',
                        title: 'Rules',
                        caption: 'ignored',
                        text: 'First paragraph\n\n| A | B |\n|---|---|\n| 1 | 2 |',
                    },
                    nextImageUrl: null,
                })}
            />
        );

        expect(screen.getByText('Rules')).toBeTruthy();
        expect(screen.getByText('First paragraph')).toBeTruthy();
        expect(container.querySelector('table')).toBeTruthy();
        expect(container.querySelector('img')).toBeNull();
        expect(screen.queryByText('ignored')).toBeNull();
    });

    it('a slide change mid-fade keeps the outgoing layer animating', () => {
        const a = show();

        const { container, rerender } = render(
            <ShowStage campaignId="c1" show={a} />
        );

        rerender(
            <ShowStage
                campaignId="c1"
                show={show({
                    slide: { ...a.slide, id: 'slide-0002', imageUrl: 'https://x.supabase.co/b.webp' },
                })}
            />
        );

        const layers = container.querySelectorAll('.show-stage > div[style*="animation-duration"]');

        expect(layers.length).toBe(2);
        layers.forEach((l) => expect(l.className).toContain('motion-slide-in'));
    });
});
