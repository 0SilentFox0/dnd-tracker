'use client';

import { useMemo } from 'react';

import {
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneStatus,
} from '@/lib/hooks/battle/scene/context/useBattleScene';
import { useUnseenPlace } from '@/lib/hooks/battle/scene/useUnseenPlace';
import type { CoreActionBody } from '@/lib/hooks/battles';
import { isAttackable } from '@/lib/utils/abilities/engine/core/participants';
import {
    actionsOf,
    coreActionsOn,
    reactionBlockerOf,
} from '@/lib/utils/battle/actions/access';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

export interface CoreActionChoice {
    key: string;
    targetId?: string;
    mode?: 'prone' | 'push';
}

function bodyFor(
    participantId: string,
    { key, targetId = '', mode = 'prone' }: CoreActionChoice
): CoreActionBody {
    switch (key) {
        case 'shove':
            return { action: key, participantId, targetId, mode };

        case 'breakFree':
        case 'stanch':
            return { action: key, participantId, ...(targetId && { targetId }) };

        case 'help':
        case 'grapple':
        case 'freeAlly':
            return { action: key, participantId, targetId };

        default:
            return { action: key, participantId } as CoreActionBody;
    }
}

export const canReadiedAttack = (
    rules: Ruleset | null | undefined,
    p: BattleParticipant
) =>
    coreActionsOn(rules) &&
    !!p.battleData.readied &&
    reactionBlockerOf(rules, p) === null;

export function useSendCoreAction(onDone?: () => void) {
    const { actions } = useBattleSceneActions();

    const { pending } = useBattleSceneStatus();

    const send = async (body: CoreActionBody) => {
        try {
            await actions.coreAction.mutateAsync(body);
        } catch {
            return false;
        }

        onDone?.();

        return true;
    };

    return { send, isPending: pending.has('coreAction') };
}

export function useReadiedAttack(
    participant: BattleParticipant,
    onDone?: () => void
) {
    const { battle } = useBattleSceneData();

    const { send, isPending } = useSendCoreAction(onDone);

    const unseenPlace = useUnseenPlace(participant);

    return {
        available: canReadiedAttack(battle.rules, participant),
        targets: battle.initiativeOrder.filter(
            (p) =>
                isHostile(battle.map, participant, p) &&
                isAttackable(p) &&
                !p.battleData.reserved &&
                !unseenPlace(p)
        ),
        attack: (targetId: string) =>
            send({
                action: 'readiedAttack',
                participantId: participant.basicInfo.id,
                targetId,
            }),
        isPending,
    };
}

export function useCoreActions(
    participant: BattleParticipant,
    onDone?: () => void
) {
    const { battle } = useBattleSceneData();

    const { initiativeOrder, map } = battle;

    const unseenPlace = useUnseenPlace(participant);

    const seen = useMemo(
        () => initiativeOrder.filter((p) => !unseenPlace(p)),
        [initiativeOrder, unseenPlace]
    );

    const { send, isPending } = useSendCoreAction(onDone);

    const readied = useReadiedAttack(participant, onDone);

    const actions = actionsOf(battle.rules);

    const items = useMemo(
        () =>
            Object.entries(actions.catalog).map(([key, def]) => ({
                key,
                def,
                cost: actions.cost(key, participant, initiativeOrder),
                ...actions.available(
                    key,
                    participant,
                    seen,
                    map,
                    battle.rules
                ),
            })),
        [actions, participant, initiativeOrder, seen, map, battle.rules]
    );

    return {
        enabled: coreActionsOn(battle.rules),
        items,
        targetsFor: (key: string) =>
            actions.targets(key, participant, seen, map),
        run: (choice: CoreActionChoice) =>
            send(bodyFor(participant.basicInfo.id, choice)),
        isPending,
        readied,
    };
}
