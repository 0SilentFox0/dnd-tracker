'use client';

import { useCallback, useEffect, useRef } from 'react';

import type { ShowEphemeralView } from './useShowEphemeral';
import type { ShowLiveActions } from './useShowLive';

import {
    EPHEMERAL_POINTS_MAX,
    INK_CHUNK_MS,
    INK_SIMPLIFY_EPS,
    LASER_COLOR,
    LIVE_STROKE_POINTS_MAX,
} from '@/lib/constants/media/show';
import { clamp } from '@/lib/utils/common/clamp';
import { newStrokeId } from '@/lib/utils/show/layers/ids';
import { round4, simplifyStroke } from '@/lib/utils/show/layers/simplify';
import type { InkColor } from '@/types/media/show-layers';

export type InkMode = 'laser' | 'marker';

interface Options {
    mode: InkMode | null;
    color: InkColor;
    slideId: string | null;
    send: Pick<ShowLiveActions, 'chunk' | 'ink'>;
    local: ShowEphemeralView['local'];
}

interface Active {
    id: string;
    slideId: string;
    mode: InkMode;
    color: InkColor;
    all: number[];
    pending: number[];
    i: number;
    timer: ReturnType<typeof setInterval>;
}

const MIN_STEP = 0.002;

function decimate(pts: number[], max: number): number[] {
    const n = pts.length / 2;

    if (n <= max) return pts;

    const out: number[] = [];

    for (let k = 0; k < max; k++) {
        const j = Math.round((k * (n - 1)) / (max - 1));

        out.push(pts[2 * j], pts[2 * j + 1]);
    }

    return out;
}

export function useLiveInk(o: Options): {
    begin(p: [number, number]): void;
    move(p: [number, number]): void;
    end(): void;
} {
    const opts = useRef(o);

    useEffect(() => {
        opts.current = o;
    });

    const active = useRef<Active | null>(null);

    const flush = useCallback(() => {
        const a = active.current;

        if (!a || a.pending.length === 0) return;

        const prevLast = a.all.length - a.pending.length - 2;

        const raw =
            a.i > 0 && prevLast >= 0
                ? [a.all[prevLast], a.all[prevLast + 1], ...a.pending]
                : a.pending;

        a.pending = [];

        const { local, send } = opts.current;

        const chunk = {
            type: 'ink' as const,
            slideId: a.slideId,
            strokeId: a.id,
            i: a.i++,
            mode: a.mode,
            color: a.color,
            width: 'm' as const,
            pts: decimate(raw, EPHEMERAL_POINTS_MAX).map(round4),
        };

        local(chunk);
        send.chunk(chunk);
    }, []);

    const stop = useCallback(() => {
        if (active.current) clearInterval(active.current.timer);

        active.current = null;
    }, []);

    const begin = useCallback(
        ([x, y]: [number, number]) => {
            const { mode, color, slideId } = opts.current;

            if (!mode || !slideId || active.current) return;

            const p = [clamp(x, 0, 1), clamp(y, 0, 1)];

            active.current = {
                id: newStrokeId(),
                slideId,
                mode,
                color: mode === 'laser' ? LASER_COLOR : color,
                all: [...p],
                pending: [...p],
                i: 0,
                timer: setInterval(flush, INK_CHUNK_MS),
            };
        },
        [flush]
    );

    const move = useCallback(([x, y]: [number, number]) => {
        const a = active.current;

        if (!a) return;

        const px = clamp(x, 0, 1);

        const py = clamp(y, 0, 1);

        const n = a.all.length;

        if (Math.hypot(px - a.all[n - 2], py - a.all[n - 1]) < MIN_STEP) return;

        a.all.push(px, py);
        a.pending.push(px, py);
    }, []);

    const end = useCallback(() => {
        const a = active.current;

        if (!a) return;

        flush();
        stop();

        if (a.mode === 'marker' && a.all.length >= 4)
            opts.current.send.ink({
                id: a.id,
                color: a.color,
                width: 'm',
                pts: simplifyStroke(
                    a.all,
                    INK_SIMPLIFY_EPS,
                    LIVE_STROKE_POINTS_MAX
                ),
            });
    }, [flush, stop]);

    useEffect(() => stop, [stop, o.slideId, o.mode]);

    return { begin, move, end };
}
