'use client';

import { COUNTER_WINDOW_MS } from '@/lib/constants/battle';
import {
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneStatus,
} from '@/lib/hooks/battle/scene/context/useBattleScene';
import { useNow } from '@/lib/hooks/common';
import { asShownReaction } from '@/lib/utils/battle/reaction/pending';
import type {
    ReactionOffer,
    ShownReaction,
} from '@/lib/utils/battle/reaction/types';
import { clamp } from '@/lib/utils/common/clamp';

const TICK_MS = 250;

export interface ReactionOfferView {
    offer: ReactionOffer;
    name: string;
    canReact: boolean;
    /** the DM answering on behalf of a player-controlled reactor */
    passForPlayer: boolean;
}

export function reactionOfferViews(
    shown: ShownReaction | null,
    viewer: { userId?: string | null; isDM: boolean; readOnly?: boolean },
    controlledBy: (id: string) => string | undefined,
    nameOf: (id: string) => string
): ReactionOfferView[] {
    if (!shown || viewer.readOnly) return [];

    return shown.offers
        .filter((o) => o.answer === undefined)
        .flatMap((offer): ReactionOfferView[] => {
            const mine =
                !!viewer.userId &&
                controlledBy(offer.reactorId) === viewer.userId;

            if (!viewer.isDM && !mine) return [];

            return [
                {
                    offer,
                    name: nameOf(offer.reactorId),
                    canReact: offer.dm ? viewer.isDM : mine,
                    passForPlayer: viewer.isDM && !offer.dm && !mine,
                },
            ];
        });
}

export function useReactionWindow(): {
    window: ShownReaction | null;
    isDM: boolean;
    attacker: string;
    target: string;
    secondsLeft: number;
    offers: ReactionOfferView[];
    isPending: boolean;
    react(offer: ReactionOffer, optionId: string, slotLevel?: number): void;
    pass(offer: ReactionOffer): void;
    closeAll(): void;
} {
    const { battle, viewer } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const { pending } = useBattleSceneStatus();

    const shown = asShownReaction(battle.pendingChoice);

    const now = useNow(TICK_MS, !!shown);

    const infoOf = (id: string) =>
        battle.initiativeOrder.find((p) => p.basicInfo.id === id)?.basicInfo;

    const nameOf = (id: string) => infoOf(id)?.name ?? '';

    const send = (
        body:
            | {
                  action: 'reaction';
                  reactorId: string;
                  optionId: string;
                  slotLevel?: number;
              }
            | { action: 'pass'; reactorId: string }
            | { action: 'closeAll' }
    ) => {
        if (shown)
            actions.counterWindow.mutate({ ...body, windowId: shown.windowId });
    };

    return {
        window: shown,
        isDM: viewer.isDM,
        attacker: shown ? nameOf(shown.trigger.attackerId) : '',
        target: shown ? nameOf(shown.trigger.targetId) : '',
        secondsLeft: shown
            ? Math.ceil(
                  clamp(
                      Date.parse(shown.deadline) - now,
                      0,
                      COUNTER_WINDOW_MS
                  ) / 1000
              )
            : 0,
        offers: reactionOfferViews(
            shown,
            viewer,
            (id) => infoOf(id)?.controlledBy ?? undefined,
            nameOf
        ),
        isPending: pending.has('counterWindow'),
        react: (offer, optionId, slotLevel) =>
            send({
                action: 'reaction',
                reactorId: offer.reactorId,
                optionId,
                ...(slotLevel !== undefined && { slotLevel }),
            }),
        pass: (offer) => send({ action: 'pass', reactorId: offer.reactorId }),
        closeAll: () => send({ action: 'closeAll' }),
    };
}
