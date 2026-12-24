import type { WfrpPendingAilment } from '../spell-state';
import { AILMENTS_MAX } from '../spell-state';
import { FESTERING_RENEW_DAYS } from './constants';
import { type Ailment } from './types';

const DISEASE_DAYS = 7;

/** Inflicts add a fresh ailment (up to the cap); a cure removes the oldest of its kind */
export function settlePendingAilments(
    list: readonly Ailment[],
    queue: readonly WfrpPendingAilment[],
    newId: () => string
): Ailment[] {
    let next = [...list];

    for (const q of queue)
        if (q.op === 'cure') {
            const i = next.findIndex((a) => a.kind === q.kind);

            if (i >= 0) next = next.filter((_, j) => j !== i);
        } else if (next.length < AILMENTS_MAX)
            next.push({
                id: newId(),
                kind: q.kind,
                daysLeft:
                    q.kind === 'festering'
                        ? FESTERING_RENEW_DAYS
                        : DISEASE_DAYS,
                label: q.label ?? '',
            });

    return next;
}
