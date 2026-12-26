import { describe, expect, it } from 'vitest';

import {
    applyLiveCommand,
    applyLiveDelta,
    isLiveCommand,
    liveDeltaOf,
    liveKept,
    liveLayerRows,
} from '../live';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { LIVE_STROKES_MAX } from '@/lib/constants/media/show';
import type { ShowState, Slide } from '@/types/media/show';
import type { LiveStroke, SlideLayer } from '@/types/media/show-layers';

const manual: SlideLayer = {
    id: 'layer-man01',
    type: 'image',
    start: 'manual',
    name: 'Traitor',
    appear: 'fade',
    box: { x: 0, y: 0, w: 0.2, h: 0.2 },
    src: {
        kind: 'content',
        url: 'https://a/o.webp',
        ref: { type: 'unit', id: 'u1' },
    },
};

const auto: SlideLayer = {
    id: 'layer-aut01',
    type: 'effect',
    start: 'auto',
    kind: 'rain',
    intensity: 2,
};

const slide: Slide = {
    id: 'slide-0001',
    imageUrl: 'https://a/1.webp',
    layers: [manual, auto],
};

const show = (over: Partial<ShowState> = {}): ShowState => ({
    deckId: 'd1',
    deckTitle: 'T',
    slide,
    nextImageUrl: null,
    audio: null,
    seq: 4,
    ...over,
});

const stroke = (id: string): LiveStroke => ({
    id,
    color: 'gold',
    width: 'm',
    pts: [0.1, 0.1, 0.2, 0.2],
});

const ok = (r: ReturnType<typeof applyLiveCommand>) => {
    if (!r.ok) throw new Error(r.message);

    return r.value;
};

describe('applyLiveCommand layer', () => {
    it('flips a manual layer on and off', () => {
        const on = ok(
            applyLiveCommand(show(), { action: 'layer', layerId: manual.id, on: true })
        );

        expect(on.live?.flipped).toEqual([manual.id]);
        expect(on.seq).toBe(5);

        const off = ok(
            applyLiveCommand(on, { action: 'layer', layerId: manual.id, on: false })
        );

        expect(off.live).toBeUndefined();
        expect(off.seq).toBe(6);
    });

    it('flips an auto layer off', () => {
        const off = ok(
            applyLiveCommand(show(), { action: 'layer', layerId: auto.id, on: false })
        );

        expect(off.live?.flipped).toEqual([auto.id]);
    });

    it('returns prev for an unchanged state', () => {
        const prev = show();

        expect(
            ok(applyLiveCommand(prev, { action: 'layer', layerId: auto.id, on: true }))
        ).toBe(prev);
    });

    it('fails for an unknown layer or no show', () => {
        expect(
            applyLiveCommand(show(), { action: 'layer', layerId: 'nope', on: true })
        ).toEqual({ ok: false, message: API_ERRORS.SLIDE_LAYER_NOT_FOUND });
        expect(
            applyLiveCommand(null, { action: 'layer', layerId: auto.id, on: true })
        ).toEqual({ ok: false, message: API_ERRORS.SHOW_NOT_RUNNING });
    });
});

describe('applyLiveCommand ink', () => {
    const ink = (s: LiveStroke, slideId = slide.id) =>
        ({ action: 'ink', slideId, stroke: s }) as const;

    it('appends, replaces by id and evicts the oldest', () => {
        let state = show();

        for (let i = 0; i < LIVE_STROKES_MAX + 1; i++)
            state = ok(applyLiveCommand(state, ink(stroke(`stroke-${100 + i}`))));

        expect(state.live?.ink).toHaveLength(LIVE_STROKES_MAX);
        expect(state.live?.ink[0].id).toBe('stroke-101');

        const replaced = ok(
            applyLiveCommand(state, ink({ ...stroke('stroke-101'), color: 'ember' }))
        );

        expect(replaced.live?.ink).toHaveLength(LIVE_STROKES_MAX);
        expect(replaced.live?.ink[0].color).toBe('ember');
    });

    it('ignores a wrong slide id or a text slide', () => {
        const prev = show();

        expect(ok(applyLiveCommand(prev, ink(stroke('stroke-001'), 'slide-9999')))).toBe(prev);

        const text = show({ slide: { id: 'slide-0001', kind: 'text', text: 'x' } });

        expect(ok(applyLiveCommand(text, ink(stroke('stroke-001'))))).toBe(text);
    });

    it('inkClear is a no-op without ink and keeps flipped otherwise', () => {
        const prev = show();

        expect(ok(applyLiveCommand(prev, { action: 'inkClear' }))).toBe(prev);

        const drawn = show({ live: { ink: [stroke('stroke-001')], flipped: [manual.id] } });

        const cleared = ok(applyLiveCommand(drawn, { action: 'inkClear' }));

        expect(cleared.live).toEqual({ ink: [], flipped: [manual.id] });
        expect(cleared.seq).toBe(5);
        expect(
            ok(applyLiveCommand(show({ live: { ink: [stroke('stroke-001')] } }), { action: 'inkClear' })).live
        ).toBeUndefined();
    });
});

describe('liveDeltaOf and applyLiveDelta', () => {
    it('layers delta exposes the manual overlay without DM-only data', () => {
        const next = ok(
            applyLiveCommand(show(), { action: 'layer', layerId: manual.id, on: true })
        );

        const delta = liveDeltaOf(
            { action: 'layer', layerId: manual.id, on: true },
            next
        );

        expect(delta.type).toBe('layers');

        const json = JSON.stringify(delta);

        expect(json).not.toContain('Traitor');
        expect(json).not.toContain('"content"');
        expect(json).toContain('"upload"');
    });

    it('applies each delta type', () => {
        const base = show({ slide: { ...slide, layers: [auto] } });

        const layered = applyLiveDelta(base, { type: 'layers', layers: [] }, 9);

        expect(layered.slide?.layers).toBeUndefined();
        expect(layered.seq).toBe(9);

        const inked = applyLiveDelta(base, { type: 'ink', stroke: stroke('stroke-001') }, 5);

        expect(inked.live?.ink).toHaveLength(1);

        const again = applyLiveDelta(inked, { type: 'ink', stroke: { ...stroke('stroke-001'), color: 'azure' } }, 6);

        expect(again.live?.ink).toEqual([{ ...stroke('stroke-001'), color: 'azure' }]);

        const cleared = applyLiveDelta(again, { type: 'inkClear' }, 7);

        expect(cleared.live).toBeUndefined();
        expect(cleared.seq).toBe(7);
    });
});

describe('liveKept', () => {
    const prev = show({ live: { ink: [stroke('stroke-001')], flipped: [manual.id, 'gone-layer'] } });

    it('prunes deleted layer ids', () => {
        expect(liveKept(prev, slide)).toEqual({
            live: { ink: [stroke('stroke-001')], flipped: [manual.id] },
        });
    });

    it('drops a flipped id whose start changed', () => {
        const edited = {
            ...slide,
            layers: [{ ...manual, start: 'auto' } as SlideLayer, auto],
        };

        expect(liveKept(prev, edited)).toEqual({
            live: { ink: [stroke('stroke-001')] },
        });
    });

    it('drops live for another slide id', () => {
        expect(liveKept(prev, { ...slide, id: 'slide-0002' })).toEqual({});
    });
});

describe('liveLayerRows', () => {
    const layer = (id: string, rest: object): SlideLayer =>
        ({ id, start: 'auto', ...rest }) as SlideLayer;

    it('orders reveal, drawing, effect, image, darkness and reads on from the public ids', () => {
        const layers = [
            layer('layer-dark1', { type: 'effect', kind: 'darkness', intensity: 1 }),
            layer('layer-img01', { ...manual, id: 'layer-img01' }),
            layer('layer-fx001', { type: 'effect', kind: 'rain', intensity: 1 }),
            layer('layer-dr001', { type: 'drawing', shapes: [] }),
            layer('layer-rv001', {
                type: 'reveal',
                cover: 'dark',
                zone: { shape: 'rect', box: { x: 0, y: 0, w: 0.2, h: 0.2 } },
            }),
        ];

        const rows = liveLayerRows(
            { ...slide, layers },
            { ...slide, layers: [layers[2]] }
        );

        expect(rows.map((r) => r.layer.id)).toEqual([
            'layer-rv001',
            'layer-dr001',
            'layer-fx001',
            'layer-img01',
            'layer-dark1',
        ]);
        expect(rows.map((r) => r.on)).toEqual([false, false, true, false, false]);
        expect(rows.map((r) => r.n)).toEqual([1, 1, 2, 1, 1]);
    });
});

describe('isLiveCommand', () => {
    it('recognises the three live actions', () => {
        expect(isLiveCommand({ action: 'inkClear' })).toBe(true);
        expect(isLiveCommand({ action: 'next' })).toBe(false);
    });
});
