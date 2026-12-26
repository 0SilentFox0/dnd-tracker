import { describe, expect, it } from 'vitest';

import {
    isRestricted,
    playerShowView,
    scrubSlide,
    stageMode,
    toClientShow,
} from '../player-view';

import type { BattleAudioState } from '@/types/media/audio';
import type { ShowState, Slide } from '@/types/media/show';

const base: ShowState = {
    deckId: null,
    deckTitle: null,
    slide: null,
    nextImageUrl: null,
    audio: null,
    seq: 1,
};

const slide = { id: 'slide-0001', imageUrl: 'https://a/1.webp' };

describe('stageMode', () => {
    it('picks the mode by priority', () => {
        expect(stageMode(null)).toBe('waiting');
        expect(stageMode(base)).toBe('waiting');
        expect(stageMode({ ...base, slide })).toBe('slide');
        expect(stageMode({ ...base, slide, world: { mapId: 'm' } })).toBe(
            'world'
        );
        expect(stageMode({ ...base, world: { mapId: 'm' } })).toBe('world');
        expect(
            stageMode({ ...base, slide, world: { mapId: 'm' }, curtain: true })
        ).toBe('cover');
    });

    it('puzzle slide gives puzzle mode unless curtain or world', () => {
        const puzzleSlide = {
            ...slide,
            kind: 'puzzle' as const,
            puzzle: {
                cut: 'classic' as const,
                count: 6,
                seed: 1,
                imageWidth: 100,
                imageHeight: 100,
            },
        };

        expect(stageMode({ ...base, slide: puzzleSlide })).toBe('puzzle');
        expect(stageMode({ ...base, slide: puzzleSlide, curtain: true })).toBe(
            'cover'
        );
        expect(
            stageMode({ ...base, slide: puzzleSlide, world: { mapId: 'm' } })
        ).toBe('world');
    });
});

describe('playerShowView', () => {
    const sl = (n: number, over: Partial<Slide> = {}): Slide => ({
        id: `slide-000${n}`,
        imageUrl: `https://a/${n}.webp`,
        caption: `c${n}`,
        ...over,
    });

    const pub = sl(1);

    const secret = sl(2, { audience: ['h1', 'h2'], trackId: 't2' });

    const secret2 = sl(3, { audience: ['h3'] });

    const state = (
        current: Slide,
        trail: Slide[],
        over: Partial<ShowState> = {}
    ): ShowState => ({
        ...base,
        deckId: 'd',
        slide: current,
        nextImageUrl: 'https://a/next.webp',
        trail: trail.map((x) => ({ slide: x })),
        ...over,
    });

    it('keeps a public slide and strips trail', () => {
        const view = playerShowView(state(pub, [pub]), []);

        expect(view.slide).toEqual(pub);
        expect(view.trail).toBeUndefined();
    });

    it('never tells a player which picture comes next', () => {
        expect(playerShowView(state(pub, [pub]), []).nextImageUrl).toBeNull();
        expect(
            playerShowView(state(secret, [pub, secret]), ['h1']).nextImageUrl
        ).toBeNull();
    });

    it('shows a restricted slide to a listed hero without the audience field', () => {
        const view = playerShowView(state(secret, [pub, secret]), ['x', 'h2']);

        expect(view.slide).toEqual({
            id: secret.id,
            imageUrl: secret.imageUrl,
            caption: 'c2',
            trackId: 't2',
        });
    });

    it('falls back to the last slide the heroes can see', () => {
        const view = playerShowView(state(secret2, [pub, secret, secret2]), [
            'h1',
        ]);

        expect(view.slide).toEqual({
            id: secret.id,
            imageUrl: secret.imageUrl,
            caption: 'c2',
            trackId: 't2',
        });
        expect(view.nextImageUrl).toBeNull();
        expect(JSON.stringify(view)).not.toContain('a/3.webp');
    });

    it('falls back to the public slide when nothing matches', () => {
        const view = playerShowView(state(secret, [pub, secret]), ['nobody']);

        expect(view.slide?.id).toBe(pub.id);
        expect(JSON.stringify(view)).not.toContain('a/2.webp');
    });

    it('returns no slide when the trail has nothing visible', () => {
        expect(playerShowView(state(secret, [secret]), []).slide).toBeNull();
        expect(playerShowView(state(secret, []), []).slide).toBeNull();
    });

    it('ships no slide at all from behind the curtain, but keeps the cover', () => {
        const cover = { deckId: 'd', slide: sl(5) };

        const view = playerShowView(
            state(sl(4, { kind: 'puzzle' }), [pub], {
                curtain: true,
                cover,
                puzzle: { pieces: {}, solved: false },
                live: { flipped: [], ink: [] },
            }),
            []
        );

        expect(view).toMatchObject({
            curtain: true,
            cover,
            slide: null,
            nextImageUrl: null,
        });
        expect(view.puzzle).toBeUndefined();
        expect(view.live).toBeUndefined();
        expect(JSON.stringify(view)).not.toContain('a/4.webp');
    });

    it('keeps the world under the curtain flag', () => {
        expect(
            playerShowView(
                state(secret, [secret], { world: { mapId: 'm' } }),
                []
            ).world
        ).toEqual({ mapId: 'm' });
    });

    it('keeps the puzzle of a public puzzle slide', () => {
        const puzzle = { pieces: {}, solved: false };

        expect(
            playerShowView(state(sl(4, { kind: 'puzzle' }), [], { puzzle }), [])
                .puzzle
        ).toBe(puzzle);
    });

    it('drops the puzzle state on fallback', () => {
        expect(
            playerShowView(
                state(secret, [pub, secret], {
                    puzzle: { pieces: {}, solved: false },
                }),
                []
            ).puzzle
        ).toBeUndefined();
    });

    describe('music', () => {
        const track = (trackId: string) =>
            ({
                trackId,
                track: {
                    title: 't',
                    kind: 'file',
                    url: 'https://a/x.mp3',
                    youtubeId: null,
                    durationSec: 10,
                },
                playing: true,
                offsetSec: 0,
                startedAt: 1,
                seq: 1,
            }) as unknown as BattleAudioState;

        it('is silent when the playing track was started by a hidden slide', () => {
            expect(
                playerShowView(
                    state(secret, [pub, secret], { audio: track('t2') }),
                    []
                ).audio
            ).toBeNull();
        });

        it('keeps the track of a public slide', () => {
            const a = track('t1');

            expect(
                playerShowView(
                    state(secret2, [sl(1, { trackId: 't1' }), secret2], {
                        audio: a,
                    }),
                    []
                ).audio
            ).toBe(a);
        });

        it('hears the hidden-slide track when the hero is in the audience', () => {
            const a = track('t2');

            expect(
                playerShowView(state(secret, [pub, secret], { audio: a }), [
                    'h1',
                ]).audio
            ).toBe(a);
        });
    });
});

describe('isRestricted / toClientShow', () => {
    const restricted = { id: 'slide-0002', imageUrl: 'u', audience: ['h1'] };

    it('is restricted only while the current slide is limited', () => {
        expect(isRestricted(null)).toBe(false);
        expect(
            isRestricted({
                ...base,
                slide: restricted,
                trail: [{ slide: restricted }],
            })
        ).toBe(true);
        expect(isRestricted({ ...base, slide, trail: [{ slide }] })).toBe(
            false
        );
        expect(
            isRestricted({ ...base, slide, trail: [{ slide: restricted }] })
        ).toBe(false);
    });

    it('strips trail for clients', () => {
        expect(toClientShow({ ...base, trail: [{ slide }] })).toEqual(base);
    });
});

describe('text slides', () => {
    const text = { id: 'slide-0002', kind: 'text', text: 'Hi' } as Slide;

    it('stageMode is text', () => {
        expect(stageMode({ ...base, slide: text })).toBe('text');
    });

    it('a restricted text slide falls back without leaking audience', () => {
        const restricted = { ...text, audience: ['h1'] };

        const view = playerShowView(
            { ...base, slide: restricted, trail: [{ slide: text }] },
            ['h2']
        );

        expect(view.slide).toEqual(text);
    });
});

describe('scrub of notes and hidden', () => {
    const noted = { ...slide, notes: 'secret', hidden: true as const };

    it('toClientShow drops them from slide and cover.slide', () => {
        const out = toClientShow({
            ...base,
            slide: noted,
            cover: { deckId: 'd', slide: noted },
        });

        expect(JSON.stringify(out)).not.toMatch(/secret|hidden/);
        expect(out.slide?.imageUrl).toBe(slide.imageUrl);
    });

    it('playerShowView trail fallback drops them', () => {
        const out = playerShowView(
            {
                ...base,
                slide: { id: 'slide-0002', audience: ['h1'] },
                trail: [{ slide: noted }],
            },
            ['h2']
        );

        expect(out.slide?.id).toBe('slide-0001');
        expect(JSON.stringify(out)).not.toMatch(/secret|hidden/);
    });
});

describe('layers in the public view', () => {
    const layered: Slide = {
        id: 'slide-0001',
        imageUrl: 'https://a/1.webp',
        layers: [
            { id: 'layer-auto1', type: 'drawing', start: 'auto', name: 'Visible', shapes: [] },
            {
                id: 'layer-manual',
                type: 'image',
                start: 'manual',
                name: 'Traitor',
                appear: 'none',
                box: { x: 0, y: 0, w: 0.2, h: 0.2 },
                src: { kind: 'content', url: 'https://a/secret-overlay.webp', ref: { type: 'unit', id: 'u9' } },
            },
        ],
    };

    it('scrubSlide keeps auto layers and cuts manual ones', () => {
        const out = scrubSlide(layered);

        expect(out.layers?.map((l) => l.id)).toEqual(['layer-auto1']);
        expect(JSON.stringify(out)).not.toMatch(/Visible|secret-overlay|Traitor/);
    });
});

describe('live state in the client view', () => {
    const manual = {
        id: 'layer-man01',
        type: 'image' as const,
        start: 'manual' as const,
        appear: 'none' as const,
        box: { x: 0, y: 0, w: 0.2, h: 0.2 },
        src: { kind: 'upload' as const, url: 'https://a/secret.webp' },
    };

    const stroke = { id: 'stroke-001', color: 'gold' as const, width: 'm' as const, pts: [0.1, 0.1, 0.2, 0.2] };

    const state = (live?: ShowState['live'], audience?: string[]): ShowState => ({
        ...base,
        slide: { ...slide, layers: [manual], ...(audience && { audience }) },
        trail: [{ slide: { id: 'slide-0000', imageUrl: 'https://a/0.webp' } }],
        ...(live && { live }),
    });

    it('toClientShow applies flipped and never leaks it', () => {
        const hidden = JSON.stringify(toClientShow(state({ ink: [], flipped: [] })));

        expect(hidden).not.toContain('secret.webp');

        const shown = toClientShow(state({ ink: [stroke], flipped: ['layer-man01'] }));

        expect(JSON.stringify(shown)).toContain('secret.webp');
        expect(JSON.stringify(shown)).not.toContain('flipped');
        expect(shown.live).toEqual({ ink: [stroke] });
    });

    it('omits an empty live', () => {
        expect(toClientShow(state({ ink: [], flipped: ['layer-man01'] })).live).toBeUndefined();
    });

    it('playerShowView keeps the flipped layer and drops live on a trail fallback', () => {
        const live = { ink: [stroke], flipped: ['layer-man01'] };

        const seen = playerShowView(state(live, ['h1']), ['h1']);

        expect(JSON.stringify(seen)).toContain('secret.webp');
        expect(JSON.stringify(seen)).not.toContain('flipped');

        const fallback = playerShowView(state(live, ['h1']), ['h2']);

        expect(fallback.live).toBeUndefined();
        expect(JSON.stringify(fallback)).not.toContain('secret.webp');
    });
});
