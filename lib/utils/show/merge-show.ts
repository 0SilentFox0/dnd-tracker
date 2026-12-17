import { applyLiveDelta } from '@/lib/utils/show/layers/live';
import type { ShowEvent, ShowState } from '@/types/show';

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

        return merged && merged !== cached
            ? { kind: 'apply', show: merged }
            : { kind: 'skip' };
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
