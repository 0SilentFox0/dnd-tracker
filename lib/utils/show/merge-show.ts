import { applyLiveDelta } from '@/lib/utils/show/layers/live';
import type { ShowEvent, ShowState } from '@/types/media/show';

export function mergeShow(
    cached: ShowState | null,
    incoming: ShowState | null | undefined
): ShowState | null {
    if (!incoming) return cached;

    return !cached || incoming.seq > cached.seq ? incoming : cached;
}

export type ShowEventMerge =
    | { kind: 'apply'; show: ShowState }
    | { kind: 'refetch' }
    | { kind: 'skip' };

export function mergeShowEvent(
    cached: ShowState | null,
    event: ShowEvent
): ShowEventMerge {
    if (event.show) {
        const merged = mergeShow(cached, event.show);

        if (!merged || merged === cached) return { kind: 'skip' };

        // events carry no next picture; a cache that has one is a DM's
        const next = cached?.nextImageUrl;

        if (!next) return { kind: 'apply', show: merged };

        return merged.slide?.id === cached.slide?.id
            ? { kind: 'apply', show: { ...merged, nextImageUrl: next } }
            : { kind: 'refetch' };
    }

    if (event.delta && typeof event.baseSeq === 'number') {
        if (cached && event.seq <= cached.seq) return { kind: 'skip' };

        return cached?.slide && cached.seq === event.baseSeq
            ? {
                  kind: 'apply',
                  show: applyLiveDelta(cached, event.delta, event.seq),
              }
            : { kind: 'refetch' };
    }

    return event.seq > (cached?.seq ?? -1) ? { kind: 'refetch' } : { kind: 'skip' };
}
