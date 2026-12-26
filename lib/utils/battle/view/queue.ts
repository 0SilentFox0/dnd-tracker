import {
    isDormant,
    isEscaped,
} from '@/lib/utils/abilities/engine/core/participants';
import type { ModeView } from '@/lib/utils/battle/modes/types';
import { isDown } from '@/lib/utils/battle/participant/state';
import type { BattleParticipant } from '@/types/battle';

export type QueueEntry =
    | {
          kind: 'turn' | 'extra';
          participant: BattleParticipant;
          current: boolean;
          down: boolean;
      }
    | { kind: 'round'; round: number };

const item = (
    kind: 'turn' | 'extra',
    participant: BattleParticipant,
    current = false
): QueueEntry => ({
    kind,
    participant,
    current,
    down: isDown(participant),
});

const outOfPlay = (p: BattleParticipant) => isDormant(p) || isEscaped(p);

export function turnQueue(
    order: BattleParticipant[],
    turnIndex: number,
    round: number
): QueueEntry[] {
    const current = order[turnIndex];

    const extraActive = current?.battleData.extraTurnActive === true;

    const extras = order
        // the current one has a slot too when earned on the regular turn
        .filter(
            (p) =>
                !(extraActive && p === current) &&
                p.actionFlags.hasExtraTurn &&
                !isDown(p)
        )
        .map((p) => item('extra', p));

    const rest = extraActive
        ? [item('extra', current, true)]
        : order.slice(turnIndex).map((p, i) => item('turn', p, i === 0));

    const live = (e: QueueEntry) =>
        e.kind === 'round' ||
        (!outOfPlay(e.participant) && (e.current || !e.down));

    const all: QueueEntry[] = [
        ...rest,
        ...extras,
        { kind: 'round', round: round + 1 },
        ...order.map((p) => item('turn', p)),
    ];

    return all.filter(live);
}

export function currentRoundQueue(queue: QueueEntry[]): QueueEntry[] {
    const end = queue.findIndex((e) => e.kind === 'round');

    return end < 0 ? queue : queue.slice(0, end);
}

export const filterQueueByView = (
    queue: QueueEntry[],
    view: Pick<ModeView, 'visibleIds'>
): QueueEntry[] =>
    queue.filter(
        (e) =>
            e.kind === 'round' ||
            view.visibleIds.has(e.participant.basicInfo.id)
    );

export function queueKeys(queue: QueueEntry[]): string[] {
    const seen = new Map<string, number>();

    return queue.map((e) => {
        if (e.kind === 'round') return 'round';

        const id = e.participant.basicInfo.id;

        const n = seen.get(id) ?? 0;

        seen.set(id, n + 1);

        return `${id}#${n}`;
    });
}
