'use client';

import {
    type Dispatch,
    type SetStateAction,
    useMemo,
    useState,
} from 'react';

import { useDeck } from '../useDecks';
import { type EphemeralInkStore, useEphemeralInk } from './ephemeral-ink-store';
import { type InkMode, useLiveInk } from './useLiveInk';
import { useShowEphemeral } from './useShowEphemeral';
import { useShowLive } from './useShowLive';

import { useSuppressSingleKeys } from '@/lib/hooks/common';
import { liveLayerRows } from '@/lib/utils/show/layers/live';
import { stageMode, visibleSlide } from '@/lib/utils/show/player-view';
import type { ShowState } from '@/types/show';
import type {
    EffectIntensity,
    InkColor,
    LiveStroke,
    ShowEphemeral,
    SlideLayer,
} from '@/types/show-layers';

const STRIKE_DEFAULT_INTENSITY: EffectIntensity = 2;

export interface LayerPanelModel {
    rows: { layer: SlideLayer; on: boolean; n: number; hotkey?: string }[];
    toggle(layerId: string, on: boolean): void;
    strike(layerId: string): void;
}

export interface LiveInkBarModel {
    mode: InkMode | null;
    color: InkColor;
    hasInk: boolean;
    available: boolean;
    setMode(m: InkMode | null): void;
    setColor(c: InkColor): void;
    clear(): void;
}

export interface ShowLiveDesk {
    stage:
        | {
              stored: readonly LiveStroke[];
              ink: EphemeralInkStore;
              strike: { n: number; intensity: EffectIntensity } | null;
          }
        | undefined;
    ink: EphemeralInkStore;
    surface: ReturnType<typeof useLiveInk> | null;
    bar: LiveInkBarModel | undefined;
    panel: LayerPanelModel | undefined;
    keys: Record<string, () => void>;
    onEphemeral(e: ShowEphemeral): void;
}

const NO_STORED: readonly LiveStroke[] = [];

const NO_KEYS: Record<string, () => void> = {};

/** What the stage draws over the slide: stored and passing ink, the last strike. */
function useStageInk(show: ShowState | null, store: EphemeralInkStore) {
    const stored = show?.live?.ink;

    const markerInk = useEphemeralInk(store, (s) =>
        s.strokes.some((x) => x.mode === 'marker')
    );

    const inkDrawn = useEphemeralInk(store, (s) => s.strokes.length > 0);

    const strike = useEphemeralInk(store, (s) => s.strike);

    const strikeN = strike?.n;

    const target = show?.slide?.layers?.find((l) => l.id === strike?.layerId);

    const intensity =
        strikeN && target?.type === 'effect' && target.kind === 'lightning'
            ? target.intensity
            : STRIKE_DEFAULT_INTENSITY;

    const drawn = !!stored?.length || inkDrawn;

    const stage = useMemo(
        () =>
            drawn || strikeN
                ? {
                      stored: stored ?? NO_STORED,
                      ink: store,
                      strike: strikeN ? { n: strikeN, intensity } : null,
                  }
                : undefined,
        [drawn, stored, store, strikeN, intensity]
    );

    return { stage, hasInk: !!stored?.length || markerInk };
}

function useDeskKeys({
    dm,
    available,
    hasInk,
    rows,
    live,
    setMode,
}: {
    dm: boolean;
    available: boolean;
    hasInk: boolean;
    rows: LayerPanelModel['rows'];
    live: Pick<ReturnType<typeof useShowLive>, 'clear' | 'toggle'>;
    setMode: Dispatch<SetStateAction<InkMode | null>>;
}) {
    return useMemo(() => {
        if (!dm) return NO_KEYS;

        const switchMode = (mode: InkMode) => () => {
            if (available) setMode((m) => (m === mode ? null : mode));
        };

        const out: Record<string, () => void> = {
            KeyL: switchMode('laser'),
            KeyM: switchMode('marker'),
            KeyX: () => {
                if (hasInk) live.clear();
            },
        };

        rows.slice(0, 9).forEach((r, i) => {
            out[`Digit${i + 1}`] = () => live.toggle(r.layer.id, !r.on);
        });

        return out;
    }, [dm, available, rows, hasInk, live, setMode]);
}

export function useShowLiveDesk(o: {
    campaignId: string;
    show: ShowState | null;
    dm: boolean;
    // Real DM in player view: keeps the deck query subscribed so leaving P does not refetch it.
    readDeck?: boolean;
    notify(message: string): void;
}): ShowLiveDesk {
    const { campaignId, show, dm, notify } = o;

    useSuppressSingleKeys(dm);

    const deckId = show?.deckId ?? null;

    const slideId = visibleSlide(show)?.id ?? null;

    const { data: deck } = useDeck(
        campaignId,
        (o.readDeck ?? dm) ? deckId : null
    );

    const ephemeral = useShowEphemeral(slideId, show?.live?.ink);

    const live = useShowLive(campaignId, { slideId, deckId }, notify);

    const [mode, setMode] = useState<InkMode | null>(null);

    const [color, setColor] = useState<InkColor>('gold');

    const available =
        dm &&
        stageMode(show) === 'slide' &&
        !!show?.slide?.imageUrl &&
        !show.curtain;

    const restricted = !!show?.slide?.audience;

    const relay = useMemo(
        () => ({
            ...live,
            chunk: restricted ? () => undefined : live.chunk,
            strike: restricted ? () => undefined : live.strike,
        }),
        [live, restricted]
    );

    const surface = useLiveInk({
        mode,
        color,
        slideId,
        send: relay,
        local: ephemeral.local,
    });

    const { store } = ephemeral;

    const { stage, hasInk } = useStageInk(show, store);

    const deckSlide = deck?.slides.find((s) => s.id === show?.slide?.id);

    const rows = useMemo(
        () =>
            dm
                ? liveLayerRows(deckSlide, show?.slide ?? null).map((r, i) => ({
                      ...r,
                      hotkey: i < 9 ? String(i + 1) : undefined,
                  }))
                : [],
        [dm, deckSlide, show?.slide]
    );

    const keys = useDeskKeys({ dm, available, hasInk, rows, live, setMode });

    return {
        stage,
        ink: store,
        surface: available && mode ? surface : null,
        bar: dm
            ? {
                  mode,
                  color,
                  hasInk,
                  available,
                  setMode,
                  setColor,
                  clear: live.clear,
              }
            : undefined,
        panel: dm ? { rows, toggle: live.toggle, strike: relay.strike } : undefined,
        keys,
        onEphemeral: ephemeral.receive,
    };
}
