import { API_ERRORS } from '@/lib/constants/api-errors';
import { LIVE_STROKES_MAX } from '@/lib/constants/media/show';
import { publicSlideFace } from '@/lib/utils/show/layers/visibility';
import type { Result } from '@/types/common';
import type { ShowCommand, ShowState, Slide } from '@/types/media/show';
import type {
    LiveStroke,
    ShowLive,
    ShowLiveCommand,
    ShowLiveDelta,
    SlideLayer,
} from '@/types/media/show-layers';

const LIVE_ACTIONS: ReadonlySet<ShowCommand['action']> = new Set([
    'layer',
    'ink',
    'inkClear',
]);

export const isLiveCommand = (cmd: ShowCommand): cmd is ShowLiveCommand =>
    LIVE_ACTIONS.has(cmd.action);

const done = (value: ShowState): Result<ShowState> => ({ ok: true, value });

const liveField = (live: ShowLive): Pick<ShowState, 'live'> | Record<string, never> => {
    const flipped = live.flipped?.length ? live.flipped : undefined;

    return live.ink.length || flipped
        ? { live: { ink: live.ink, ...(flipped && { flipped }) } }
        : {};
};

const withLive = (state: ShowState, live: ShowLive): ShowState => {
    const { live: _live, ...rest } = state;

    return { ...rest, ...liveField(live) };
};

const upsertStroke = (ink: LiveStroke[], stroke: LiveStroke): LiveStroke[] => {
    const at = ink.findIndex((s) => s.id === stroke.id);

    const next =
        at === -1
            ? [...ink, stroke]
            : ink.map((s, i) => (i === at ? stroke : s));

    return next.slice(-LIVE_STROKES_MAX);
};

function applyLayer(
    prev: ShowState,
    slide: Slide,
    layerId: string,
    on: boolean
): Result<ShowState> {
    const layer = slide.layers?.find((l) => l.id === layerId);

    if (!layer) return { ok: false, message: API_ERRORS.SLIDE_LAYER_NOT_FOUND };

    const flipped = prev.live?.flipped ?? [];

    const wantFlipped = (layer.start === 'auto') !== on;

    if (flipped.includes(layerId) === wantFlipped) return done(prev);

    const nextFlipped = wantFlipped
        ? [...flipped, layerId]
        : flipped.filter((id) => id !== layerId);

    return done({
        ...withLive(prev, { ink: prev.live?.ink ?? [], flipped: nextFlipped }),
        seq: prev.seq + 1,
    });
}

export function applyLiveCommand(
    prev: ShowState | null,
    cmd: ShowLiveCommand
): Result<ShowState> {
    const slide = prev?.slide;

    if (!prev || !slide)
        return { ok: false, message: API_ERRORS.SHOW_NOT_RUNNING };

    switch (cmd.action) {
        case 'layer':
            return applyLayer(prev, slide, cmd.layerId, cmd.on);
        case 'ink':
            if (cmd.slideId !== slide.id || !slide.imageUrl) return done(prev);

            return done({
                ...withLive(prev, {
                    ink: upsertStroke(prev.live?.ink ?? [], cmd.stroke),
                    flipped: prev.live?.flipped,
                }),
                seq: prev.seq + 1,
            });
        case 'inkClear':
            if (!prev.live?.ink.length) return done(prev);

            return done({
                ...withLive(prev, { ink: [], flipped: prev.live.flipped }),
                seq: prev.seq + 1,
            });
    }
}

export function liveDeltaOf(
    cmd: ShowLiveCommand,
    next: ShowState
): ShowLiveDelta {
    switch (cmd.action) {
        case 'layer':
            return {
                type: 'layers',
                layers: next.slide
                    ? (publicSlideFace(next.slide, next.live?.flipped).layers ??
                      [])
                    : [],
            };
        case 'ink':
            return { type: 'ink', stroke: cmd.stroke };
        case 'inkClear':
            return { type: 'inkClear' };
    }
}

export function applyLiveDelta(
    show: ShowState,
    delta: ShowLiveDelta,
    seq: number
): ShowState {
    switch (delta.type) {
        case 'layers': {
            if (!show.slide) return { ...show, seq };

            const { layers: _layers, ...slide } = show.slide;

            return {
                ...show,
                slide: delta.layers.length
                    ? { ...slide, layers: delta.layers }
                    : slide,
                seq,
            };
        }
        case 'ink':
            return {
                ...withLive(show, {
                    ink: upsertStroke(show.live?.ink ?? [], delta.stroke),
                    flipped: show.live?.flipped,
                }),
                seq,
            };
        case 'inkClear':
            return {
                ...withLive(show, { ink: [], flipped: show.live?.flipped }),
                seq,
            };
    }
}

export function liveKept(
    prev: ShowState,
    slide: Slide
): Pick<ShowState, 'live'> | Record<string, never> {
    if (!prev.live || prev.slide?.id !== slide.id) return {};

    const startOf = (s: Slide) =>
        new Map(
            s.layers?.map((l) => [l.id, 'start' in l ? l.start : undefined])
        );

    const was = startOf(prev.slide);

    const now = startOf(slide);

    const flipped = prev.live.flipped?.filter(
        (id) => now.has(id) && was.get(id) === now.get(id)
    );

    return liveField({ ink: prev.live.ink, flipped });
}

export const LIVE_LAYER_GROUPS = [
    'zones',
    'drawings',
    'effects',
    'overlays',
    'atmosphere',
] as const;

export type LiveLayerGroup = (typeof LIVE_LAYER_GROUPS)[number];

export const liveLayerGroup = (layer: SlideLayer): LiveLayerGroup => {
    switch (layer.type) {
        case 'reveal':
            return 'zones';
        case 'drawing':
            return 'drawings';
        case 'effect':
            return layer.kind === 'darkness' ? 'atmosphere' : 'effects';
        case 'image':
            return 'overlays';
    }
};

const rowGroup = (layer: SlideLayer) =>
    LIVE_LAYER_GROUPS.indexOf(liveLayerGroup(layer));

export function liveLayerRows(
    deckSlide: Slide | undefined,
    publicSlide: Slide | null
): { layer: SlideLayer; on: boolean; n: number }[] {
    const layers = deckSlide?.layers ?? [];

    const onIds = new Set(publicSlide?.layers?.map((l) => l.id));

    const counts: Record<string, number> = {};

    return layers
        .map((layer) => ({
            layer,
            on: onIds.has(layer.id),
            n: (counts[layer.type] = (counts[layer.type] ?? 0) + 1),
        }))
        .sort((a, b) => rowGroup(a.layer) - rowGroup(b.layer));
}
