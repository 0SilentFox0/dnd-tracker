import { asShownCounter,counterDeadline } from '../counter/pending';
import type {
    HiddenReaction,
    ReactionOffer,
    ReactionTriggerInfo,
    ShownReaction,
} from './types';

import type { MutationResult } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import type { PendingChoice } from '@/lib/utils/battle/store/types';
import type { BattleParticipant } from '@/types/battle';

export interface ReactionPending {
    shown: ShownReaction;
    hidden: HiddenReaction;
}

export const asShownReaction = (raw: unknown): ShownReaction | null => {
    const shown = raw as Partial<ShownReaction> | null | undefined;

    return shown && typeof shown === 'object' && shown.kind === 'reaction'
        ? (shown as ShownReaction)
        : null;
};

export const reactionPendingOf = (
    p: PendingChoice | null | undefined
): ReactionPending | null =>
    p && asShownReaction(p.shown) ? (p as ReactionPending) : null;

export function openReactionWindow(
    ctx: {
        participants: BattleParticipant[];
        pending: BattleParticipant[];
        userId: string;
        isDM: boolean;
    },
    args: {
        actorId: string;
        trigger: ReactionTriggerInfo;
        offers: ReactionOffer[];
        hidden: Omit<HiddenReaction, 'userId' | 'isDM'>;
        now: number;
    }
): MutationResult {
    const { spellAttack: _spellAttack, ...trigger } = args.trigger;

    return {
        participants: ctx.participants,
        pending: ctx.pending,
        events: [],
        scene: {
            pendingChoice: {
                shown: {
                    kind: 'reaction',
                    windowId: crypto.randomUUID(),
                    actorId: args.actorId,
                    deadline: counterDeadline(args.now),
                    trigger,
                    offers: args.offers,
                } satisfies ShownReaction,
                hidden: {
                    ...args.hidden,
                    userId: ctx.userId,
                    isDM: ctx.isDM,
                } satisfies HiddenReaction,
            },
        },
        response: { pendingChoice: true },
    };
}

/** Players never see DM-controlled reactors; with nothing left for them the roll numbers go too */
export function redactReactionForPlayers(shown: ShownReaction): ShownReaction {
    const offers = shown.offers.filter((o) => !o.dm);

    const dmDeciding = shown.offers.some(
        (o) => o.dm && o.answer === undefined
    );

    const { total: _t, defense: _d, damage: _g, ...bare } = shown.trigger;

    return {
        ...shown,
        trigger: offers.length === 0 ? bare : shown.trigger,
        offers,
        ...(dmDeciding && { dmDeciding: true }),
    };
}

/** Counter or reaction window: what the shared nudge needs */
export function asTimedWindow(
    raw: unknown
): { windowId: string; deadline: string; actorId: string } | null {
    const w = asShownCounter(raw) ?? asShownReaction(raw);

    return w
        ? { windowId: w.windowId, deadline: w.deadline, actorId: w.actorId }
        : null;
}
