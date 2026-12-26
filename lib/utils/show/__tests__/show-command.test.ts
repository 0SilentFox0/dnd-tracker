import { describe, expect, it } from 'vitest';

import {
    applyShowCommand,
    refreshShowSlide,
    type ShowDeck,
    showNeedsLibrary,
    targetSlideTrack,
    withoutBattle,
} from '../show-command';

import { API_ERRORS } from '@/lib/constants/api-errors';
import type { AudioLibraryEntry } from '@/lib/utils/audio/audio-command';
import type { BattleAudioState } from '@/types/media/audio';
import type { ShowState, Slide } from '@/types/media/show';

const img = (n: number) =>
    `https://s.supabase.co/storage/v1/object/public/scene-slides/c1/${n}.webp`;

const s = (n: number, trackId?: string): Slide => ({
    id: `slide-000${n}`,
    imageUrl: img(n),
    title: `Слайд ${n}`,
    ...(trackId && { trackId }),
});

const deck: ShowDeck = {
    id: 'd1',
    title: 'Таверна',
    slides: [s(1), s(2, 't2'), s(3)],
};

const library: AudioLibraryEntry[] = [
    {
        id: 't1',
        track: {
            title: 'Бій',
            kind: 'file',
            url: 'https://a/1.mp3',
            youtubeId: null,
            durationSec: 100,
        },
    },
    {
        id: 't2',
        track: {
            title: 'Таверна',
            kind: 'file',
            url: 'https://a/2.mp3',
            youtubeId: null,
            durationSec: 100,
        },
    },
];

const ctx = { now: 5_000, deck, library };

const audio = (over: Partial<BattleAudioState> = {}): BattleAudioState => ({
    trackId: 't1',
    track: library[0].track,
    playing: true,
    offsetSec: 0,
    startedAt: 1_000,
    seq: 7,
    ...over,
});

const showing = (
    slideIdx: number,
    over: Partial<ShowState> = {}
): ShowState => ({
    deckId: 'd1',
    deckTitle: 'Таверна',
    slide: deck.slides[slideIdx],
    nextImageUrl: deck.slides[slideIdx + 1]?.imageUrl ?? null,
    audio: null,
    seq: 4,
    ...over,
});

const ok = (r: ReturnType<typeof applyShowCommand>) => {
    if (!r.ok) throw new Error(r.message);

    return r.value;
};

describe('applyShowCommand', () => {
    it('open без slideId — перший слайд, наступна картинка, seq з 1', () => {
        expect(
            ok(applyShowCommand(null, { action: 'open', deckId: 'd1' }, ctx))
        ).toEqual({
            deckId: 'd1',
            deckTitle: 'Таверна',
            slide: s(1),
            nextImageUrl: img(2),
            audio: null,
            trail: [{ slide: s(1) }],
            seq: 1,
        });
    });

    it('open конкретного слайда з треком — play цього треку', () => {
        const next = ok(
            applyShowCommand(
                showing(0),
                { action: 'open', deckId: 'd1', slideId: 'slide-0002' },
                ctx
            )
        );

        expect(next.slide).toEqual(s(2, 't2'));
        expect(next.audio).toMatchObject({
            trackId: 't2',
            playing: true,
            startedAt: 5_000,
            seq: 1,
        });
        expect(next.seq).toBe(5);
    });

    it("трек слайда вже грає або на паузі — аудіо без змін (той самий об'єкт)", () => {
        const playing = audio({ trackId: 't2', track: library[1].track });

        expect(
            ok(
                applyShowCommand(
                    showing(0, { audio: playing }),
                    { action: 'next' },
                    ctx
                )
            ).audio
        ).toBe(playing);

        const paused = audio({
            trackId: 't2',
            track: library[1].track,
            playing: false,
        });

        expect(
            ok(
                applyShowCommand(
                    showing(0, { audio: paused }),
                    { action: 'next' },
                    ctx
                )
            ).audio
        ).toBe(paused);
    });

    it('трек слайда видалено з бібліотеки — слайд відкривається, музика як була', () => {
        const current = audio();

        const next = ok(
            applyShowCommand(
                showing(0, { audio: current }),
                { action: 'next' },
                { ...ctx, library: [library[0]] }
            )
        );

        expect(next.slide?.id).toBe('slide-0002');
        expect(next.audio).toBe(current);
    });

    it('слайд без треку — музика не чіпається', () => {
        const current = audio();

        expect(
            ok(
                applyShowCommand(
                    showing(1, { audio: current }),
                    { action: 'next' },
                    ctx
                )
            ).audio
        ).toBe(current);
    });

    it('next/prev на краю — той самий стан без підвищення seq', () => {
        const last = showing(2);

        expect(ok(applyShowCommand(last, { action: 'next' }, ctx))).toBe(last);

        const first = showing(0);

        expect(ok(applyShowCommand(first, { action: 'prev' }, ctx))).toBe(
            first
        );
    });

    it('останній слайд — nextImageUrl null', () => {
        expect(
            ok(applyShowCommand(showing(1), { action: 'next' }, ctx))
                .nextImageUrl
        ).toBeNull();
    });

    it('поточний слайд видалено з набору — next/prev ідуть на перший', () => {
        const gone = showing(0, {
            slide: { id: 'slide-gone', imageUrl: img(9) },
        });

        expect(
            ok(applyShowCommand(gone, { action: 'next' }, ctx)).slide?.id
        ).toBe('slide-0001');
        expect(
            ok(applyShowCommand(gone, { action: 'prev' }, ctx)).slide?.id
        ).toBe('slide-0001');
    });

    it('помилки: немає набору, порожній набір, невідомий слайд, next без показу', () => {
        expect(
            applyShowCommand(
                null,
                { action: 'open', deckId: 'd1' },
                { ...ctx, deck: null }
            )
        ).toEqual({ ok: false, message: API_ERRORS.DECK_NOT_FOUND });
        expect(
            applyShowCommand(
                null,
                { action: 'open', deckId: 'd1' },
                { ...ctx, deck: { ...deck, slides: [] } }
            )
        ).toEqual({ ok: false, message: API_ERRORS.SHOW_DECK_EMPTY });
        expect(
            applyShowCommand(
                null,
                { action: 'open', deckId: 'd1', slideId: 'slide-nope' },
                ctx
            )
        ).toEqual({ ok: false, message: API_ERRORS.SLIDE_NOT_FOUND });
        expect(applyShowCommand(null, { action: 'next' }, ctx)).toEqual({
            ok: false,
            message: API_ERRORS.SHOW_NOT_RUNNING,
        });
        expect(
            applyShowCommand(
                showing(0),
                { action: 'next' },
                { ...ctx, deck: null }
            )
        ).toEqual({ ok: false, message: API_ERRORS.DECK_NOT_FOUND });
    });

    it('end: очищає показ, зупиняє музику, seq і audio.seq ростуть; повторний open після end має більший seq', () => {
        const ended = ok(
            applyShowCommand(
                showing(1, { audio: audio() }),
                { action: 'end' },
                ctx
            )
        );

        expect(ended).toEqual({
            deckId: null,
            deckTitle: null,
            slide: null,
            nextImageUrl: null,
            audio: {
                trackId: null,
                track: null,
                playing: false,
                offsetSec: 0,
                startedAt: 5_000,
                seq: 8,
            },
            seq: 5,
        });

        const reopened = ok(
            applyShowCommand(
                ended,
                { action: 'open', deckId: 'd1', slideId: 'slide-0002' },
                ctx
            )
        );

        expect(reopened.seq).toBe(6);
        expect(reopened.audio?.seq).toBe(9);
    });

    it('end без музики — audio лишається null', () => {
        expect(
            ok(applyShowCommand(showing(0), { action: 'end' }, ctx)).audio
        ).toBeNull();
    });

    it('audio: команда плеєра працює і без відкритого набору; помилка плеєра — помилка', () => {
        const next = ok(
            applyShowCommand(
                null,
                { action: 'audio', command: { action: 'play', trackId: 't1' } },
                ctx
            )
        );

        expect(next).toMatchObject({
            deckId: null,
            slide: null,
            seq: 1,
            audio: { trackId: 't1', playing: true },
        });
        expect(
            applyShowCommand(
                null,
                { action: 'audio', command: { action: 'pause' } },
                ctx
            )
        ).toEqual({ ok: false, message: API_ERRORS.BATTLE_AUDIO_NO_TRACK });
    });
});

describe('refreshShowSlide', () => {
    const at = { before: deck.slides, now: 5_000 };

    it('змінився підпис поточного слайда — новий знімок і seq+1', () => {
        const edited: ShowDeck = {
            ...deck,
            slides: [{ ...s(1), caption: 'Новий' }, s(2, 't2'), s(3)],
        };

        expect(refreshShowSlide(showing(0), edited, at)).toEqual({
            ...showing(0),
            slide: { ...s(1), caption: 'Новий' },
            trail: [{ slide: { ...s(1), caption: 'Новий' } }],
            seq: 5,
        });
    });

    it('змінився наступний слайд — новий nextImageUrl', () => {
        const edited: ShowDeck = { ...deck, slides: [s(1), s(3)] };

        expect(refreshShowSlide(showing(0), edited, at)?.nextImageUrl).toBe(
            img(3)
        );
    });

    it('any layer change republishes, notes-only changes do not', () => {
        const mk = (layers: Slide['layers']): ShowDeck => ({
            ...deck,
            slides: [{ ...s(1), layers }, s(2, 't2'), s(3)],
        });

        const manual: Slide['layers'] = [
            { id: 'layer-m001', type: 'drawing', start: 'manual', shapes: [] },
        ];

        const auto: Slide['layers'] = [
            { id: 'layer-a001', type: 'drawing', start: 'auto', shapes: [] },
        ];

        expect(refreshShowSlide(showing(0), mk(manual), at)).not.toBeNull();
        expect(refreshShowSlide(showing(0), mk(auto), at)).not.toBeNull();

        const withNotes: ShowDeck = {
            ...deck,
            slides: [{ ...s(1), notes: 'n' }, s(2, 't2'), s(3)],
        };

        expect(refreshShowSlide(showing(0), withNotes, at)).toBeNull();
    });

    it('нічого не змінилося або інший набір — null', () => {
        expect(refreshShowSlide(showing(0), deck, at)).toBeNull();
        expect(
            refreshShowSlide(showing(0), { ...deck, id: 'd2' }, at)
        ).toBeNull();
    });

    it('поточний слайд видалено — сусід на тому ж місці без автотреку, музика та сама', () => {
        const playing = audio();

        expect(
            refreshShowSlide(
                showing(0, { audio: playing }),
                { ...deck, slides: [s(2, 't2'), s(3)] },
                at
            )
        ).toEqual({
            ...showing(0, { audio: playing }),
            slide: s(2, 't2'),
            nextImageUrl: img(3),
            trail: [{ slide: s(2, 't2') }],
            seq: 5,
        });
        expect(
            refreshShowSlide(
                showing(2),
                { ...deck, slides: [s(1), s(2, 't2')] },
                at
            )
        ).toMatchObject({ slide: s(2, 't2'), nextImageUrl: null, seq: 5 });
    });

    it('набір спорожнів — показ завершено, як командою end', () => {
        const prev = showing(1, { audio: audio() });

        const ended = ok(
            applyShowCommand(
                prev,
                { action: 'end' },
                { ...ctx, deck: null, library: [] }
            )
        );

        expect(refreshShowSlide(prev, { ...deck, slides: [] }, at)).toEqual(
            ended
        );
        expect(ended).toMatchObject({
            deckId: null,
            slide: null,
            nextImageUrl: null,
            audio: { playing: false },
            seq: 5,
        });
    });
});

describe('targetSlideTrack / showNeedsLibrary', () => {
    it('open і next/prev дають трек слайда-цілі', () => {
        expect(
            targetSlideTrack(null, { action: 'open', deckId: 'd1' }, deck)
        ).toBeUndefined();
        expect(
            targetSlideTrack(
                null,
                { action: 'open', deckId: 'd1', slideId: 'slide-0002' },
                deck
            )
        ).toBe('t2');
        expect(targetSlideTrack(showing(0), { action: 'next' }, deck)).toBe(
            't2'
        );
        expect(targetSlideTrack(showing(2), { action: 'prev' }, deck)).toBe(
            't2'
        );
        expect(
            targetSlideTrack(showing(2), { action: 'next' }, deck)
        ).toBeUndefined();
        expect(
            targetSlideTrack(showing(0), { action: 'end' }, deck)
        ).toBeUndefined();
        expect(
            targetSlideTrack(showing(0), { action: 'next' }, null)
        ).toBeUndefined();
    });

    it('бібліотека потрібна лише для нового треку або команди аудіо з вибором', () => {
        expect(showNeedsLibrary(showing(1), { action: 'next' }, deck)).toBe(
            false
        );
        expect(showNeedsLibrary(showing(0), { action: 'next' }, deck)).toBe(
            true
        );
        expect(
            showNeedsLibrary(
                showing(0, { audio: audio({ trackId: 't2' }) }),
                { action: 'next' },
                deck
            )
        ).toBe(false);
        expect(
            showNeedsLibrary(
                showing(0),
                { action: 'audio', command: { action: 'pause' } },
                deck
            )
        ).toBe(false);
        expect(
            showNeedsLibrary(
                showing(0),
                { action: 'audio', command: { action: 'play', trackId: 't1' } },
                deck
            )
        ).toBe(true);
    });
});

describe('команда battle', () => {
    const battle = (status: string) => ({ id: 'b1', name: 'Засідка', status });

    it('активний бій: battle у стані, музика зупинена, seq+1, слайд лишається', () => {
        const next = ok(
            applyShowCommand(
                showing(1, { audio: audio() }),
                { action: 'battle', battleId: 'b1' },
                { ...ctx, battle: battle('active') }
            )
        );

        expect(next.battle).toEqual({ id: 'b1', name: 'Засідка' });
        expect(next.slide).toEqual(s(2, 't2'));
        expect(next.audio).toMatchObject({ trackId: null, playing: false });
        expect(next.seq).toBe(5);
    });

    it('без запущеного показу — стан без слайда з battle', () => {
        const next = ok(
            applyShowCommand(
                null,
                { action: 'battle', battleId: 'b1' },
                { ...ctx, battle: battle('active') }
            )
        );

        expect(next).toMatchObject({
            deckId: null,
            slide: null,
            battle: { id: 'b1', name: 'Засідка' },
            seq: 1,
        });
    });

    it('бій не active — помилка', () => {
        for (const status of ['prepared', 'completed']) {
            expect(
                applyShowCommand(
                    null,
                    { action: 'battle', battleId: 'b1' },
                    { ...ctx, battle: battle(status) }
                )
            ).toEqual({
                ok: false,
                message: API_ERRORS.SHOW_BATTLE_NOT_ACTIVE,
            });
        }
    });

    it('open / next / prev / end скидають battle', () => {
        const called = showing(0, { battle: { id: 'b1', name: 'Засідка' } });

        expect(
            ok(applyShowCommand(called, { action: 'next' }, ctx))
        ).not.toHaveProperty('battle');
        expect(
            ok(
                applyShowCommand(
                    showing(1, { battle: { id: 'b1', name: 'Засідка' } }),
                    { action: 'prev' },
                    ctx
                )
            )
        ).not.toHaveProperty('battle');
        expect(
            ok(
                applyShowCommand(
                    called,
                    { action: 'open', deckId: 'd1', slideId: 'slide-0003' },
                    ctx
                )
            )
        ).not.toHaveProperty('battle');
        expect(
            ok(applyShowCommand(called, { action: 'end' }, ctx))
        ).not.toHaveProperty('battle');
    });

    it('audio-команда не скидає battle', () => {
        const called = showing(0, { battle: { id: 'b1', name: 'Засідка' } });

        expect(
            ok(
                applyShowCommand(
                    called,
                    {
                        action: 'audio',
                        command: { action: 'play', trackId: 't1' },
                    },
                    ctx
                )
            ).battle
        ).toEqual({ id: 'b1', name: 'Засідка' });
    });
});

describe('виклик battle на межі набору', () => {
    const called = { id: 'b1', name: 'Засідка' };

    it('next на останньому і prev на першому слайді скидають battle (seq+1)', () => {
        const last = ok(
            applyShowCommand(
                showing(2, { battle: called }),
                { action: 'next' },
                ctx
            )
        );

        expect(last).not.toHaveProperty('battle');
        expect(last).toMatchObject({ seq: 5, slide: deck.slides[2] });

        const first = ok(
            applyShowCommand(
                showing(0, { battle: called }),
                { action: 'prev' },
                ctx
            )
        );

        expect(first).not.toHaveProperty('battle');
        expect(first.seq).toBe(5);
    });

    it('без battle на межі стан не змінюється', () => {
        const prev = showing(2);

        expect(ok(applyShowCommand(prev, { action: 'next' }, ctx))).toBe(prev);
    });
});

describe('withoutBattle', () => {
    const called = { id: 'b1', name: 'Засідка' };

    it('знімає виклик цього бою, seq+1, решту лишає', () => {
        const next = withoutBattle(showing(1, { battle: called }), 'b1');

        expect(next).not.toHaveProperty('battle');
        expect(next).toMatchObject({
            deckId: 'd1',
            seq: 5,
            slide: deck.slides[1],
        });
    });

    it('null, якщо показу немає, виклику немає або він про інший бій', () => {
        expect(withoutBattle(null, 'b1')).toBeNull();
        expect(withoutBattle(showing(0), 'b1')).toBeNull();
        expect(withoutBattle(showing(0, { battle: called }), 'b2')).toBeNull();
    });
});

describe('заглушка (curtain / cover)', () => {
    const cover = {
        deckId: 'd1',
        slide: { id: 'slide-0002', imageUrl: img(2), title: 'Слайд 2' },
    };

    it('setCover — знімок слайда без треку, показ не змінюється', () => {
        const next = ok(
            applyShowCommand(
                showing(0),
                { action: 'setCover', deckId: 'd1', slideId: 'slide-0002' },
                ctx
            )
        );

        expect(next.cover).toEqual(cover);
        expect(next.slide).toEqual(s(1));
        expect(next.seq).toBe(5);
    });

    it('setCover зберігає kind текстового слайда', () => {
        const textDeck: ShowDeck = {
            ...deck,
            slides: [{ id: 'slide-0009', kind: 'text', text: 'Hi' } as never],
        };

        const next = ok(
            applyShowCommand(
                null,
                { action: 'setCover', deckId: 'd1', slideId: 'slide-0009' },
                { ...ctx, deck: textDeck }
            )
        );

        expect(next.cover?.slide).toMatchObject({ kind: 'text', text: 'Hi' });
    });

    it('setCover без показу створює стан; невідомий слайд — помилка', () => {
        expect(
            ok(
                applyShowCommand(
                    null,
                    { action: 'setCover', deckId: 'd1', slideId: 'slide-0001' },
                    ctx
                )
            )
        ).toMatchObject({ deckId: null, cover: { deckId: 'd1' }, seq: 1 });
        expect(
            applyShowCommand(
                null,
                { action: 'setCover', deckId: 'd1', slideId: 'slide-9999' },
                ctx
            ).ok
        ).toBe(false);
    });

    it('clearCover прибирає заглушку; без неї — той самий стан', () => {
        const prev = showing(0);

        expect(
            ok(
                applyShowCommand(
                    showing(0, { cover }),
                    { action: 'clearCover' },
                    ctx
                )
            )
        ).not.toHaveProperty('cover');
        expect(ok(applyShowCommand(prev, { action: 'clearCover' }, ctx))).toBe(
            prev
        );
    });

    it('curtain on/off лишає слайд і музику', () => {
        const playing = audio();

        const on = ok(
            applyShowCommand(
                showing(1, { audio: playing }),
                { action: 'curtain', on: true },
                ctx
            )
        );

        expect(on).toMatchObject({
            curtain: true,
            slide: deck.slides[1],
            seq: 5,
        });
        expect(on.audio).toBe(playing);

        const off = ok(
            applyShowCommand(on, { action: 'curtain', on: false }, ctx)
        );

        expect(off).not.toHaveProperty('curtain');
        expect(off.slide).toEqual(deck.slides[1]);
    });

    it('без on — перемикання; без показу вмикається з порожнього стану', () => {
        expect(
            ok(
                applyShowCommand(
                    showing(0, { curtain: true }),
                    { action: 'curtain' },
                    ctx
                )
            )
        ).not.toHaveProperty('curtain');
        expect(
            ok(applyShowCommand(null, { action: 'curtain' }, ctx))
        ).toMatchObject({ curtain: true, deckId: null, seq: 1 });
    });

    it('повтор того самого стану нічого не змінює', () => {
        const prev = showing(0, { curtain: true });

        expect(
            ok(applyShowCommand(prev, { action: 'curtain', on: true }, ctx))
        ).toBe(prev);
    });

    it('перемикання слайда знімає заглушку, але зберігає cover; на межі набору теж', () => {
        const next = ok(
            applyShowCommand(
                showing(0, { curtain: true, cover }),
                { action: 'next' },
                ctx
            )
        );

        expect(next).not.toHaveProperty('curtain');
        expect(next.cover).toEqual(cover);

        const edge = ok(
            applyShowCommand(
                showing(2, { curtain: true, cover }),
                { action: 'next' },
                ctx
            )
        );

        expect(edge).not.toHaveProperty('curtain');
        expect(edge.seq).toBe(5);
    });

    it('end зберігає cover і знімає curtain', () => {
        const ended = ok(
            applyShowCommand(
                showing(0, { curtain: true, cover }),
                { action: 'end' },
                ctx
            )
        );

        expect(ended).toMatchObject({ deckId: null, slide: null, cover });
        expect(ended).not.toHaveProperty('curtain');
    });
});

describe('applyShowCommand world', () => {
    const world = { action: 'world', mapId: 'm1' } as const;

    it('creates a state with seq 1 from nothing', () => {
        expect(ok(applyShowCommand(null, world, ctx))).toMatchObject({
            world: { mapId: 'm1' },
            seq: 1,
            slide: null,
        });
    });

    it('drops the curtain and keeps deck, slide, cover, audio and battle', () => {
        const cover = { deckId: 'd1', slide: s(1) };

        const battle = { id: 'b1', name: 'Бій' };

        const prev = showing(1, {
            curtain: true,
            cover,
            audio: audio(),
            battle,
        });

        const next = ok(
            applyShowCommand(prev, { ...world, focusMarkerId: 'k1' }, ctx)
        );

        expect(next).toMatchObject({
            deckId: 'd1',
            slide: deck.slides[1],
            cover,
            battle,
            world: { mapId: 'm1', focusMarkerId: 'k1' },
            seq: 5,
        });
        expect(next.audio).toEqual(prev.audio);
        expect(next.curtain).toBeUndefined();
    });

    it('returns prev for the same target', () => {
        const prev = ok(applyShowCommand(null, world, ctx));

        expect(ok(applyShowCommand(prev, world, ctx))).toBe(prev);
    });

    it('worldOff: no-op without world, fails without state, removes world', () => {
        const plain = showing(0);

        expect(ok(applyShowCommand(plain, { action: 'worldOff' }, ctx))).toBe(
            plain
        );
        expect(
            applyShowCommand(null, { action: 'worldOff' }, ctx)
        ).toMatchObject({ ok: false });

        const off = ok(
            applyShowCommand(
                showing(0, { world: { mapId: 'm1' } }),
                { action: 'worldOff' },
                ctx
            )
        );

        expect(off.seq).toBe(5);
        expect(off).not.toHaveProperty('world');
    });

    it('open, next and end drop the world; curtain keeps it', () => {
        const prev = showing(0, { world: { mapId: 'm1' } });

        expect(
            ok(applyShowCommand(prev, { action: 'open', deckId: 'd1' }, ctx))
                .world
        ).toBeUndefined();
        expect(
            ok(applyShowCommand(prev, { action: 'next' }, ctx)).world
        ).toBeUndefined();
        expect(
            ok(
                applyShowCommand(
                    showing(2, { world: { mapId: 'm1' } }),
                    { action: 'next' },
                    ctx
                )
            ).world
        ).toBeUndefined();
        expect(
            ok(applyShowCommand(prev, { action: 'end' }, ctx)).world
        ).toBeUndefined();
        expect(
            ok(applyShowCommand(prev, { action: 'curtain', on: true }, ctx))
                .world
        ).toEqual({ mapId: 'm1' });
    });
});

describe('пазл-слайд', () => {
    const spec = {
        cut: 'classic' as const,
        count: 6,
        seed: 2,
        imageWidth: 600,
        imageHeight: 400,
    };

    const pz: Slide = {
        id: 'slide-0009',
        imageUrl: img(9),
        kind: 'puzzle',
        puzzle: spec,
    };

    const pdeck: ShowDeck = {
        id: 'd1',
        title: 'Таверна',
        slides: [s(1), pz, s(3)],
    };

    const pctx = { ...ctx, deck: pdeck };

    it('open пазл-слайда ініціалізує puzzle, next/prev з нього знімає', () => {
        const opened = ok(
            applyShowCommand(
                null,
                { action: 'open', deckId: 'd1', slideId: 'slide-0009' },
                pctx
            )
        );

        expect(opened.puzzle?.solved).toBe(false);
        expect(Object.keys(opened.puzzle!.pieces).length).toBeGreaterThan(0);
        expect(
            ok(applyShowCommand(opened, { action: 'next' }, pctx)).puzzle
        ).toBeUndefined();
        expect(
            ok(applyShowCommand(opened, { action: 'end' }, pctx)).puzzle
        ).toBeUndefined();
    });

    it('curtain і world не гублять puzzle', () => {
        const opened = ok(
            applyShowCommand(
                null,
                { action: 'open', deckId: 'd1', slideId: 'slide-0009' },
                pctx
            )
        );

        expect(
            ok(applyShowCommand(opened, { action: 'curtain', on: true }, pctx))
                .puzzle
        ).toBe(opened.puzzle);
    });

    it('повторний open того ж пазл-слайда зберігає прогрес, але знімає curtain/world/battle', () => {
        const opened = ok(
            applyShowCommand(
                null,
                { action: 'open', deckId: 'd1', slideId: 'slide-0009' },
                pctx
            )
        );

        const progressed = {
            ...opened,
            curtain: true as const,
            puzzle: { ...opened.puzzle!, solved: true },
        };

        const again = ok(
            applyShowCommand(
                progressed,
                { action: 'open', deckId: 'd1', slideId: 'slide-0009' },
                pctx
            )
        );

        expect(again.puzzle).toBe(progressed.puzzle);
        expect(again.curtain).toBeUndefined();
    });

    it('setCover відкидає kind і puzzle', () => {
        const next = ok(
            applyShowCommand(
                null,
                { action: 'setCover', deckId: 'd1', slideId: 'slide-0009' },
                pctx
            )
        );

        expect(next.cover?.slide).toEqual({
            id: 'slide-0009',
            imageUrl: img(9),
        });
    });

    it('refreshShowSlide: зміна параметрів перевидає puzzle, незмінні — зберігають, не-пазл знімає', () => {
        const opened = ok(
            applyShowCommand(
                null,
                { action: 'open', deckId: 'd1', slideId: 'slide-0009' },
                pctx
            )
        );

        const same = refreshShowSlide(
            { ...opened, puzzle: { ...opened.puzzle!, solved: true } },
            { ...pdeck, title: 'Нова' },
            { before: pdeck.slides, now: 1 }
        );

        expect(same?.puzzle?.solved).toBe(true);

        const changed = refreshShowSlide(
            opened,
            {
                ...pdeck,
                slides: [s(1), { ...pz, puzzle: { ...spec, seed: 99 } }, s(3)],
            },
            { before: pdeck.slides, now: 1 }
        );

        expect(changed?.puzzle).toBeDefined();
        expect(changed?.puzzle).not.toEqual(opened.puzzle);

        const plain = refreshShowSlide(
            opened,
            {
                ...pdeck,
                slides: [s(1), { id: 'slide-0009', imageUrl: img(9) }, s(3)],
            },
            { before: pdeck.slides, now: 1 }
        );

        expect(plain?.puzzle).toBeUndefined();
    });
});

describe('стежка і аудиторія', () => {
    const restricted = (n: number): Slide => ({ ...s(n), audience: ['h1'] });

    const aDeck: ShowDeck = {
        id: 'd1',
        title: 'Т',
        slides: [s(1), restricted(2), restricted(3), s(4)],
    };

    const actx = { now: 1, deck: aDeck, library: [] };

    const ids = (st: ShowState) => st.trail?.map((e) => e.slide.id);

    it('open resets the trail to the target', () => {
        const st = ok(
            applyShowCommand(
                { ...showing(0), trail: [{ slide: restricted(2) }] },
                { action: 'open', deckId: 'd1', slideId: aDeck.slides[1].id },
                actx
            )
        );

        expect(ids(st)).toEqual(['slide-0002']);
    });

    it('next appends restricted slides and a public slide compacts', () => {
        let st = ok(
            applyShowCommand(null, { action: 'open', deckId: 'd1' }, actx)
        );

        st = ok(applyShowCommand(st, { action: 'next' }, actx));
        st = ok(applyShowCommand(st, { action: 'next' }, actx));

        expect(ids(st)).toEqual(['slide-0001', 'slide-0002', 'slide-0003']);

        st = ok(applyShowCommand(st, { action: 'next' }, actx));

        expect(ids(st)).toEqual(['slide-0004']);
    });

    it('prev moves a revisited slide to the end without duplicates', () => {
        let st = ok(
            applyShowCommand(
                null,
                { action: 'open', deckId: 'd1', slideId: 'slide-0002' },
                actx
            )
        );

        st = ok(applyShowCommand(st, { action: 'next' }, actx));
        st = ok(applyShowCommand(st, { action: 'prev' }, actx));

        expect(ids(st)).toEqual(['slide-0003', 'slide-0002']);
    });

    it('strips puzzle fields from the trail snapshot', () => {
        const pz: Slide = {
            ...s(5),
            kind: 'puzzle',
            puzzle: {
                cut: 'classic',
                count: 4,
                seed: 1,
                imageWidth: 10,
                imageHeight: 10,
            },
        };

        const st = ok(
            applyShowCommand(
                null,
                { action: 'open', deckId: 'd1' },
                { ...actx, deck: { ...aDeck, slides: [pz] } }
            )
        );

        expect(st.trail?.[0].slide.kind).toBeUndefined();
    });

    it('end clears the trail', () => {
        expect(
            ok(
                applyShowCommand(
                    { ...showing(0), trail: [{ slide: s(1) }] },
                    { action: 'end' },
                    actx
                )
            ).trail
        ).toBeUndefined();
    });

    it('hides the image of a restricted next slide', () => {
        expect(
            ok(applyShowCommand(null, { action: 'open', deckId: 'd1' }, actx))
                .nextImageUrl
        ).toBeNull();
        expect(
            ok(
                applyShowCommand(
                    null,
                    { action: 'open', deckId: 'd1', slideId: 'slide-0003' },
                    actx
                )
            ).nextImageUrl
        ).toBe(img(4));
    });

    it('rejects a restricted slide as cover', () => {
        const r = applyShowCommand(
            null,
            { action: 'setCover', deckId: 'd1', slideId: 'slide-0002' },
            actx
        );

        expect(r).toEqual({
            ok: false,
            message: API_ERRORS.SHOW_COVER_RESTRICTED,
        });
    });

    it('refreshShowSlide updates the last trail entry when audience changes', () => {
        const prev = ok(
            applyShowCommand(null, { action: 'open', deckId: 'd1' }, actx)
        );

        const edited: ShowDeck = {
            ...aDeck,
            slides: [
                { ...aDeck.slides[0], audience: ['h9'] },
                ...aDeck.slides.slice(1),
            ],
        };

        const next = refreshShowSlide(prev, edited, {
            before: aDeck.slides,
            now: 1,
        });

        expect(next?.trail?.[0].slide.audience).toEqual(['h9']);
    });

    it('caps the trail length', () => {
        const many: ShowDeck = {
            id: 'd1',
            title: 'Т',
            slides: Array.from({ length: 40 }, (_, i) => ({
                id: `slide-${String(i).padStart(4, '0')}`,
                imageUrl: img(i),
                audience: ['h1'],
            })),
        };

        let st = ok(
            applyShowCommand(
                null,
                { action: 'open', deckId: 'd1' },
                { ...actx, deck: many }
            )
        );

        for (let i = 0; i < 39; i++)
            st = ok(
                applyShowCommand(
                    st,
                    { action: 'next' },
                    { ...actx, deck: many }
                )
            );

        expect(st.trail).toHaveLength(30);
    });
});

describe('text slides', () => {
    const textSlide = { id: 'slide-text1', kind: 'text', text: 'Old' } as Slide;

    it('nextImageUrl is null when the next slide is text', () => {
        const withText: ShowDeck = {
            ...deck,
            slides: [s(1), textSlide],
        };

        expect(
            ok(applyShowCommand(null, { action: 'open', deckId: 'd1' }, { ...ctx, deck: withText }))
                .nextImageUrl
        ).toBeNull();
    });

    it('refreshShowSlide notices a changed text', () => {
        const before: ShowDeck = { ...deck, slides: [textSlide] };

        const edited: ShowDeck = {
            ...deck,
            slides: [{ ...textSlide, text: 'New' }],
        };

        const prev = { ...showing(0), slide: textSlide };

        expect(
            refreshShowSlide(prev, edited, { before: before.slides, now: 5_000 })
                ?.slide?.text
        ).toBe('New');
    });

    describe('hidden slides', () => {
        const hid = (n: number): Slide => ({ ...s(n), hidden: true });

        const hdeck: ShowDeck = {
            id: 'd1',
            title: 'T',
            slides: [s(1), hid(2), s(3), hid(4)],
        };

        const hctx = { now: 5_000, deck: hdeck, library };

        const at = (n: number): ShowState => ({
            ...showing(0),
            slide: hdeck.slides[n],
        });

        it('next and prev skip hidden slides', () => {
            const next = ok(applyShowCommand(at(0), { action: 'next' }, hctx));

            expect(next.slide?.id).toBe('slide-0003');

            const prev = ok(applyShowCommand(next, { action: 'prev' }, hctx));

            expect(prev.slide?.id).toBe('slide-0001');
        });

        it('next with only hidden slides ahead does not move', () => {
            const cur = at(2);

            const res = ok(applyShowCommand(cur, { action: 'next' }, hctx));

            expect(res).toBe(cur);
        });

        it('nextImageUrl skips a hidden slide', () => {
            const res = ok(
                applyShowCommand(
                    null,
                    { action: 'open', deckId: 'd1', slideId: 'slide-0001' },
                    hctx
                )
            );

            expect(res.nextImageUrl).toBe(img(3));

            const last = ok(
                applyShowCommand(
                    null,
                    { action: 'open', deckId: 'd1', slideId: 'slide-0003' },
                    hctx
                )
            );

            expect(last.nextImageUrl).toBeNull();
        });

        it('open with a hidden slideId opens it', () => {
            expect(
                ok(
                    applyShowCommand(
                        null,
                        { action: 'open', deckId: 'd1', slideId: 'slide-0002' },
                        hctx
                    )
                ).slide?.id
            ).toBe('slide-0002');
        });

        it('open without slideId starts at the first visible slide', () => {
            const lead: ShowDeck = { ...hdeck, slides: [hid(1), s(2)] };

            expect(
                ok(
                    applyShowCommand(
                        null,
                        { action: 'open', deckId: 'd1' },
                        { ...hctx, deck: lead }
                    )
                ).slide?.id
            ).toBe('slide-0002');
        });

        it('open without slideId on an all-hidden deck opens slide 0', () => {
            const all: ShowDeck = { ...hdeck, slides: [hid(1), hid(2)] };

            const res = ok(
                applyShowCommand(
                    null,
                    { action: 'open', deckId: 'd1' },
                    { ...hctx, deck: all }
                )
            );

            expect(res.slide?.id).toBe('slide-0001');
            expect(res.nextImageUrl).toBeNull();
        });

        it('refreshShowSlide skips notes-only and hidden-only edits (nothing player-visible changed)', () => {
            const prev = { ...at(0), deckTitle: 'T', nextImageUrl: img(3) };

            const edited: ShowDeck = {
                ...hdeck,
                slides: [{ ...s(1), notes: 'secret' }, ...hdeck.slides.slice(1)],
            };

            const ctx = { before: hdeck.slides, now: 5_000 };

            expect(refreshShowSlide(prev, edited, ctx)).toBeNull();

            const hiddenOnly: ShowDeck = {
                ...hdeck,
                slides: [{ ...s(1), hidden: true }, ...hdeck.slides.slice(1)],
            };

            expect(refreshShowSlide(prev, hiddenOnly, ctx)).toBeNull();
        });
    });
});

describe('live state lifecycle', () => {
    const lv = (id: string, start: 'auto' | 'manual'): NonNullable<Slide['layers']>[number] => ({
        id,
        type: 'drawing',
        start,
        shapes: [],
    });

    const stroke = { id: 'stroke-001', color: 'gold' as const, width: 'm' as const, pts: [0.1, 0.1, 0.2, 0.2] };

    const layeredDeck: ShowDeck = {
        ...deck,
        slides: [{ ...s(1), layers: [lv('layer-m001', 'manual'), lv('layer-a001', 'auto')] }, s(2), s(3)],
    };

    const live = (): ShowState => ({
        ...showing(0),
        slide: layeredDeck.slides[0],
        live: { ink: [stroke], flipped: ['layer-m001', 'layer-gone'] },
    });

    const run = (cmd: Parameters<typeof applyShowCommand>[1], d = layeredDeck) =>
        applyShowCommand(live(), cmd, { ...ctx, deck: d });

    it('moving to another slide or reopening the same one drops live', () => {
        const next = run({ action: 'next' });

        expect(next.ok && next.value.live).toBeUndefined();

        const reopen = run({ action: 'open', deckId: 'd1', slideId: 'slide-0001' });

        expect(reopen.ok && reopen.value.live).toBeUndefined();
    });

    it('curtain, world and audio keep live', () => {
        const curtain = run({ action: 'curtain', on: true });

        expect(curtain.ok && curtain.value.live).toEqual(live().live);

        const world = run({ action: 'world', mapId: 'm1' });

        expect(world.ok && world.value.live).toEqual(live().live);

        const play = run({ action: 'audio', command: { action: 'play', trackId: 't1' } });

        expect(play.ok && play.value.live).toEqual(live().live);
    });

    it('end drops live', () => {
        const ended = run({ action: 'end' });

        expect(ended.ok && ended.value.live).toBeUndefined();
    });

    it('refresh keeps live for the same slide and prunes flipped ids', () => {
        const refreshed = refreshShowSlide(live(), { ...layeredDeck, title: 'New' }, {
            before: layeredDeck.slides,
            now: 1,
        });

        expect(refreshed?.live).toEqual({ ink: [stroke], flipped: ['layer-m001'] });
    });

    it('refresh drops live when the shown slide was removed', () => {
        const refreshed = refreshShowSlide(
            live(),
            { ...layeredDeck, slides: [s(2), s(3)] },
            { before: layeredDeck.slides, now: 1 }
        );

        expect(refreshed?.live).toBeUndefined();
    });
});
