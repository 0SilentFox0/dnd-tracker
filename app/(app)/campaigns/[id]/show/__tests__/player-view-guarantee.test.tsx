// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ShowPageClient } from '../page-client';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithConfirm as render } from '@/lib/i18n/test/render-uk';
import { playerShowView, toClientShow } from '@/lib/utils/show/player-view';
import { applyShowCommand } from '@/lib/utils/show/show-command';
import show from '@/messages/uk/show.json';

enableRealIntl();

vi.stubGlobal('fetch', () => new Promise(() => undefined));

const state = vi.hoisted(() => ({ show: null as unknown }));

vi.mock('@/lib/hooks/show', async (orig) => ({
    ...(await orig<object>()),
    usePusherShowSync: () => undefined,
    useShowState: () => ({ show: state.show }),
    useShowControl: () => ({ send: vi.fn(), pending: false }),
    useShowKeys: () => undefined,
    useShowAudioHost: () => ({}),
}));

vi.mock('@/components/audio/AudioDock', () => ({ AudioDock: () => <div /> }));
vi.mock('@/components/dice/DiceRoller', () => ({
    DiceRoller: () => <div />,
}));
vi.mock('@/components/show/stage/ShowBattleCall', () => ({
    ShowBattleCall: () => <span>battle</span>,
}));
vi.mock('@/lib/api/world', () => ({
    getWorldView: vi.fn(),
    getWorldMap: vi.fn(),
    listWorldMaps: vi.fn().mockResolvedValue([]),
}));

vi.mock('next/image', () => ({
    default: (p: { src: string; alt: string }) => (
        <img src={p.src} alt={p.alt} />
    ),
}));

const DM_KEYS = ['transport', 'deckStrip', 'sceneSelect'] as const;

const leaves = (node: unknown): string[] =>
    typeof node === 'string'
        ? [node]
        : node && typeof node === 'object'
          ? Object.values(node).flatMap(leaves)
          : [];

const dmTexts = [
    ...DM_KEYS.flatMap((k) => leaves(show[k])),
    show.puzzle.releaseAll,
    show.puzzle.reset,
    ...leaves(show.puzzle.resetConfirm),
].filter((v) => v.length >= 4 && !v.includes('{'));

const ALLOWED = [/^Вигляд гравця/, /^(На весь екран|Вийти з повноекранного)/];

const mount = () =>
    render(
        <QueryClientProvider
            client={
                new QueryClient({
                    defaultOptions: { queries: { retry: false } },
                })
            }
        >
            <ShowPageClient campaignId="c1" isDM userId="u1" />
        </QueryClientProvider>
    );

beforeEach(() => {
    window.sessionStorage.clear();
    state.show = {
        deckId: 'd1',
        deckTitle: 'Таверна',
        slide: {
            id: 'slide-0001',
            imageUrl: 'https://x.supabase.co/a.webp',
            title: 'Корчма',
        },
        nextImageUrl: null,
        audio: null,
        seq: 1,
    };
});

afterEach(cleanup);

describe('show page player view: no DM text, no controls', () => {
    it('DM view has DM text (control), player view has none and only allow-listed buttons', () => {
        const { container } = mount();

        const before = container.innerHTML;

        expect(
            dmTexts.filter((t) => before.includes(t)).length
        ).toBeGreaterThan(0);

        fireEvent.click(
            screen.getByRole('button', { name: 'Вигляд гравця: вимк.' })
        );

        const html = container.innerHTML;

        expect(dmTexts.filter((t) => html.includes(t))).toEqual([]);

        expect(container.querySelector('[data-show-console]')).toBeNull();

        const names = screen
            .getAllByRole('button')
            .map((b) => b.getAttribute('aria-label') ?? b.textContent ?? '');

        expect(names.filter((n) => !ALLOWED.some((re) => re.test(n)))).toEqual(
            []
        );
    });
});

describe('player payloads never carry DM-only slide fields', () => {
    const secret = {
        id: 'slide-0001',
        imageUrl: 'https://x.supabase.co/a.webp',
        notes: 'NOTES-SECRET',
        hidden: true as const,
    };

    const full = {
        deckId: 'd1',
        deckTitle: 'T',
        slide: secret,
        nextImageUrl: null,
        audio: null,
        cover: { deckId: 'd1', slide: secret },
        trail: [{ slide: secret }],
        seq: 1,
    };

    it.each([
        ['toClientShow', JSON.stringify(toClientShow(full))],
        ['playerShowView', JSON.stringify(playerShowView(full, ['h1']))],
    ])('%s output has no notes or hidden', (_n, json) => {
        expect(json).not.toContain('"notes"');
        expect(json).not.toContain('"hidden"');
        expect(json).not.toContain('NOTES-SECRET');
    });

    it('open on [s1, hidden s2] never serializes the hidden next image', () => {
        const hiddenUrl = 'https://x.supabase.co/hidden.webp';

        const res = applyShowCommand(
            null,
            { action: 'open', deckId: 'd1' },
            {
                now: 1,
                library: [],
                deck: {
                    id: 'd1',
                    title: 'T',
                    slides: [
                        { id: 'slide-0001', imageUrl: 'https://x.supabase.co/a.webp' },
                        { id: 'slide-0002', imageUrl: hiddenUrl, hidden: true },
                    ],
                },
            }
        );

        if (!res.ok) throw new Error(res.message);

        expect(JSON.stringify(toClientShow(res.value))).not.toContain(hiddenUrl);
        expect(JSON.stringify(playerShowView(res.value, ['h1']))).not.toContain(
            hiddenUrl
        );
    });
});

describe('player payloads never carry switched-off layers', () => {
    const layered = {
        id: 'slide-0001',
        imageUrl: 'https://x.supabase.co/a.webp',
        layers: [
            { id: 'layer-auto1', type: 'drawing' as const, start: 'auto' as const, name: 'Plain', shapes: [] },
            {
                id: 'layer-image',
                type: 'image' as const,
                start: 'auto' as const,
                appear: 'none' as const,
                box: { x: 0, y: 0, w: 0.2, h: 0.2 },
                src: { kind: 'content' as const, url: 'https://x.supabase.co/visible.webp', ref: { type: 'unit' as const, id: 'u1' } },
            },
            {
                id: 'layer-secret',
                type: 'image' as const,
                start: 'manual' as const,
                name: 'Traitor',
                appear: 'fade' as const,
                box: { x: 0.1, y: 0.1, w: 0.3, h: 0.3 },
                src: { kind: 'content' as const, url: 'https://x.supabase.co/secret-overlay.webp', ref: { type: 'unit' as const, id: 'u2' } },
            },
        ],
    };

    const full = {
        deckId: 'd1',
        deckTitle: 'T',
        slide: layered,
        nextImageUrl: null,
        audio: null,
        cover: { deckId: 'd1', slide: layered },
        trail: [{ slide: layered }],
        seq: 1,
    };

    const outputs = [
        ['toClientShow', toClientShow(full)],
        ['playerShowView', playerShowView(full, ['h1'])],
        ['playerShowView (fallback)', playerShowView({ ...full, slide: { ...layered, audience: ['other'] } }, ['h1'])],
    ] as const;

    it.each(outputs)('%s has no manual layer, name or ref', (_n, out) => {
        const json = JSON.stringify(out);

        expect(json).not.toContain('secret-overlay');
        expect(json).not.toContain('Traitor');
        expect(json).not.toContain('layer-secret');
        expect(json).not.toContain('"ref"');
    });

    it('auto layers are still present', () => {
        expect(JSON.stringify(toClientShow(full))).toContain('layer-image');
        expect(JSON.stringify(playerShowView(full, ['h1']))).toContain('layer-auto1');
        expect(JSON.stringify(toClientShow(full).cover)).toContain('visible.webp');
    });
});

describe('player payloads follow live layer toggles', () => {
    const url = 'https://x.supabase.co/secret-overlay.webp';

    const deck = {
        id: 'd1',
        title: 'T',
        slides: [
            {
                id: 'slide-0001',
                imageUrl: 'https://x.supabase.co/a.webp',
                layers: [
                    {
                        id: 'layer-secret',
                        type: 'image' as const,
                        start: 'manual' as const,
                        appear: 'fade' as const,
                        box: { x: 0.1, y: 0.1, w: 0.3, h: 0.3 },
                        src: { kind: 'upload' as const, url },
                    },
                ],
            },
        ],
    };

    const run = (
        prev: Parameters<typeof applyShowCommand>[0],
        cmd: Parameters<typeof applyShowCommand>[1]
    ) => {
        const res = applyShowCommand(prev, cmd, { now: 1, library: [], deck });

        if (!res.ok) throw new Error(res.message);

        return res.value;
    };

    it('hides a manual overlay until layer on and never serializes flipped', () => {
        const opened = run(null, { action: 'open', deckId: 'd1' });

        for (const view of [toClientShow, (s: typeof opened) => playerShowView(s, ['h1'])]) {
            const json = JSON.stringify(view(opened));

            expect(json).not.toContain(url);
            expect(json).not.toContain('layer-secret');
        }

        const shown = run(opened, { action: 'layer', layerId: 'layer-secret', on: true });

        for (const view of [toClientShow, (s: typeof shown) => playerShowView(s, ['h1'])]) {
            const json = JSON.stringify(view(shown));

            expect(json).toContain(url);
            expect(json).not.toContain('flipped');
        }
    });
});
