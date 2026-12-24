import type { QueueEntry } from './queue';

import { clamp } from '@/lib/utils/common/clamp';

export interface QueueLayout {
    compact: boolean;
    vertical: boolean;
    wrap: boolean;
}

const WRAP_ITEM = { min: 16, max: 38 };

/** The portrait size at which the longest round fits one row of a wrapped queue */
export function wrapItemSize(
    queue: readonly QueueEntry[],
    trackWidth: number
): number {
    if (trackWidth <= 0) return WRAP_ITEM.max;

    let slots = 1;

    let row = 0;

    let hasCurrent = false;

    const close = () => {
        slots = Math.max(slots, row + (hasCurrent ? 1 : 0));
        row = 0;
        hasCurrent = false;
    };

    for (const e of queue) {
        if (e.kind === 'round') close();
        else {
            row += 1;
            hasCurrent ||= e.current;
        }
    }

    close();

    const fit = (trackWidth - 16 - (slots - 1) * 4) / slots - 8;

    return clamp(Math.floor(fit), WRAP_ITEM.min, WRAP_ITEM.max);
}

export function queueItemSize(
    { compact, vertical, wrap }: QueueLayout,
    wrapSize: number,
    current: boolean
): number {
    if (compact && vertical) return current ? 46 : 40;

    if (compact) return current ? 24 : 19;

    if (wrap) return current ? wrapSize + 6 : wrapSize;

    return current ? 48 : 38;
}
