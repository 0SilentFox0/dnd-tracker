import { type QueueEntry, turnQueue } from './queue';

import { BattleStatus, ParticipantSide } from '@/lib/constants/battle';
import { controlledByDm } from '@/lib/utils/battle/participant/control/control-ownership';
import { reserveOf } from '@/lib/utils/battle/participant/presence/reserve';
import { checkVictoryConditions } from '@/lib/utils/battle/turn/victory/victory';
import { canSeeEnemyHp } from '@/lib/utils/battle/view/redaction/visibility';
import type { BattleScene } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';

export const NO_ORDER: BattleParticipant[] = [];

export function deriveScene(
    battle: BattleScene,
    userId: string | null,
    dmControlledId: string | null,
    opts: { playerView?: boolean } = {}
) {
    const readOnly = opts.playerView === true;

    const isDM = battle.isDM === true && !readOnly;

    const order = battle.initiativeOrder ?? [];

    const reserveAll = reserveOf(battle.pendingSummons ?? []);

    const awaiting =
        battle.status === BattleStatus.ACTIVE
            ? checkVictoryConditions(order, reserveAll, battle.rules, {
                  hold: battle.planHold,
              }).awaiting
            : null;

    const queue = turnQueue(
        order,
        battle.currentTurnIndex,
        battle.currentRound
    );

    const { current, isMyTurn, myParticipants, hero } = deriveTurn(
        battle,
        readOnly ? null : userId,
        isDM,
        readOnly ? null : dmControlledId,
        awaiting !== null,
        queue
    );

    return {
        viewer: {
            userId: readOnly ? null : userId,
            isDM,
            readOnly,
            canSeeEnemyHp: !battle.redacted && canSeeEnemyHp(hero, order),
            dmUserIds: battle.dmUserIds,
        },
        turn: { current, isMyTurn, queue },
        roster: {
            allies: order.filter(
                (p) => p.basicInfo.side === ParticipantSide.ALLY
            ),
            enemies: order.filter(
                (p) => p.basicInfo.side === ParticipantSide.ENEMY
            ),
            reserve: isDM ? reserveAll : NO_ORDER,
            myParticipants,
            hero,
        },
        awaiting,
    };
}

export function deriveTurn(
    battle: BattleScene,
    userId: string | null,
    isDM: boolean,
    dmControlledId: string | null,
    awaiting = false,
    queue?: QueueEntry[]
) {
    const order = battle.initiativeOrder ?? [];

    const current = order[battle.currentTurnIndex] ?? null;

    const myParticipants = order.filter(
        (p) => p.basicInfo.controlledBy === userId
    );

    const controls = (p: BattleParticipant) =>
        p.basicInfo.controlledBy === userId ||
        (isDM &&
            (p.basicInfo.id === dmControlledId ||
                controlledByDm(p, battle.dmUserIds ?? null) ||
                p.basicInfo.side === ParticipantSide.ENEMY));

    const isMyTurn =
        battle.status === BattleStatus.ACTIVE &&
        !awaiting &&
        !!current &&
        !!userId &&
        controls(current);

    const dmHero =
        isDM && dmControlledId
            ? (order.find((p) => p.basicInfo.id === dmControlledId) ?? null)
            : null;

    const mine = new Set(myParticipants.map((p) => p.basicInfo.id));

    const nextMine = (
        queue ??
        turnQueue(order, battle.currentTurnIndex, battle.currentRound ?? 1)
    ).find(
        (e): e is Extract<QueueEntry, { participant: BattleParticipant }> =>
            e.kind !== 'round' &&
            !e.down &&
            mine.has(e.participant.basicInfo.id)
    )?.participant;

    const hero =
        (isMyTurn ? current : null) ??
        dmHero ??
        nextMine ??
        myParticipants[0] ??
        (isDM ? current : null);

    return { current, isMyTurn, myParticipants, hero };
}
