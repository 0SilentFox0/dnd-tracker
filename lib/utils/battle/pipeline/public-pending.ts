import {
    asShownCounter,
    redactCounterForPlayers,
} from '@/lib/utils/battle/counter/pending';
import {
    asShownReaction,
    redactReactionForPlayers,
} from '@/lib/utils/battle/reaction/pending';
import type { PendingChoice } from '@/lib/utils/battle/store/types';

export const publicPending = (p: PendingChoice | null | undefined): unknown =>
    p?.shown ?? null;

export function redactPendingForPlayers(shown: unknown): unknown {
    const counter = asShownCounter(shown);

    if (counter) return redactCounterForPlayers(counter);

    const reaction = asShownReaction(shown);

    return reaction ? redactReactionForPlayers(reaction) : shown;
}
