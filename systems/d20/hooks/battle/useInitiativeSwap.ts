'use client';

import {
    isSystemActionPending,
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneStatus,
} from '@/lib/hooks/systems-kit';
import { findFlags } from '@/lib/utils/battle/kit';
import { controlledByDm } from '@/lib/utils/battle/participant/control-ownership';
import {
    initiativeSwapOp,
    initiativeSwapRespondOp,
} from '@/systems/d20/api/battle';
import {
    type SwapInput,
    swapRefusal,
    swapSituation,
} from '@/systems/d20/rules/initiative/swap';
import { swapRequestsOf } from '@/systems/d20/rules/initiative/swap-state';
import type { BattleParticipant } from '@/types/battle';

function useSwapTable() {
    const { battle, viewer } = useBattleSceneData();

    const input = (actorId: string, allyId: string): SwapInput => ({
        participants: battle.initiativeOrder,
        actorId,
        allyId,
        round: battle.currentRound,
        turnIndex: battle.currentTurnIndex,
    });

    const controls = (p: BattleParticipant | undefined) =>
        viewer.isDM || (!!p && p.basicInfo.controlledBy === viewer.userId);

    return {
        order: battle.initiativeOrder,
        requests: swapRequestsOf(battle.system),
        input,
        controls,
        viewer,
    };
}

export function useInitiativeSwap(hero: BattleParticipant) {
    const { order, requests, input, controls } = useSwapTable();

    const { actions } = useBattleSceneActions();

    const status = useBattleSceneStatus();

    const heroId = hero.basicInfo.id;

    const allies = order.filter(
        (p) => swapRefusal(input(heroId, p.basicInfo.id)) === null
    );

    const request = requests.find(
        (r) =>
            r.actorId === heroId &&
            swapSituation(input(r.actorId, r.allyId)) === null
    );

    const owned =
        controls(hero) && findFlags(order, heroId, 'initiativeSwap').length > 0;

    return {
        visible: owned && (allies.length > 0 || !!request),
        allies,
        waitingFor: request
            ? order.find((p) => p.basicInfo.id === request.allyId)
            : undefined,
        ask: (allyId: string) =>
            actions.system.mutate(
                initiativeSwapOp({ actorId: heroId, allyId })
            ),
        isSubmitting: isSystemActionPending(
            status,
            'initiative-swap'
        ),
    };
}

export function useInitiativeSwapPrompt() {
    const { order, requests, input, viewer } = useSwapTable();

    const { actions } = useBattleSceneActions();

    const status = useBattleSceneStatus();

    const byId = (id: string) => order.find((p) => p.basicInfo.id === id);

    const answers = (p: BattleParticipant | undefined) =>
        !!p &&
        (p.basicInfo.controlledBy === viewer.userId ||
            (viewer.isDM && controlledByDm(p, viewer.dmUserIds ?? null)));

    const incoming = requests.find(
        (r) =>
            answers(byId(r.allyId)) &&
            swapSituation(input(r.actorId, r.allyId)) === null
    );

    const respond = (accept: boolean) =>
        incoming &&
        actions.system.mutate(initiativeSwapRespondOp({ ...incoming, accept }));

    return {
        open: !!incoming,
        actorName: incoming ? (byId(incoming.actorId)?.basicInfo.name ?? '') : '',
        accept: () => respond(true),
        decline: () => respond(false),
        isSubmitting: isSystemActionPending(
            status,
            'initiative-swap-respond'
        ),
    };
}
