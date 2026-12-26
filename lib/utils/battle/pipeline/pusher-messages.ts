import { redactDeltaForPlayers } from './battle-response';
import type { DeltaFog } from './fog-filter';
import { PUSHER_DELTA_LIMIT_BYTES } from './limits';
import { sharedFrame } from './personal-view';

import { BattleStatus } from '@/lib/constants/battle';
import {
    battleChannelName,
    battleDmChannelName,
    userChannelName,
} from '@/lib/pusher/channels';
import { isPlayed } from '@/lib/utils/battle/participant/control/control-ownership';
import { reserveOf } from '@/lib/utils/battle/participant/presence/reserve';
import { crossesPrepared } from '@/lib/utils/battle/pipeline/prepared-view';
import type { BattleSceneState } from '@/lib/utils/battle/store';
import { checkVictoryConditions } from '@/lib/utils/battle/turn/victory/victory';
import { PLAYER_VIEWER } from '@/lib/utils/battle/view/redaction/visibility';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleRefetchSignal, ClientBattleDelta } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';

export interface PusherMessage {
    channel: string;
    event: string;
    payload: unknown;
}

const refetchSignal = (delta: ClientBattleDelta): BattleRefetchSignal => ({
    battleId: delta.battleId,
    version: delta.version,
    refetch: true,
    ...(delta.redacted && { redacted: true as const }),
});

function fitOrRefetch(
    delta: ClientBattleDelta
): ClientBattleDelta | BattleRefetchSignal {
    const fits =
        Buffer.byteLength(JSON.stringify(delta), 'utf8') <=
        PUSHER_DELTA_LIMIT_BYTES;

    return fits ? delta : refetchSignal(delta);
}

export function buildPusherMessages(args: {
    before: BattleSceneState;
    after: BattleSceneState;
    participants: BattleParticipant[];
    rules: Ruleset;
    pending?: BattleParticipant[];
    wasAwaiting?: boolean;
    hold?: boolean;
    delta: ClientBattleDelta;
    fog?: DeltaFog;
}): PusherMessage[] {
    const {
        before,
        after,
        participants,
        rules,
        pending = [],
        wasAwaiting = false,
        hold = false,
        delta,
        fog,
    } = args;

    const channel = battleChannelName(after.id);

    const { delta: redactedDelta, changed } = redactDeltaForPlayers(
        delta,
        participants,
        rules,
        PLAYER_VIEWER,
        fog
    );

    const crossed = crossesPrepared(before, after);

    const shared =
        fog && !crossed
            ? sharedFrame(redactedDelta, fog, participants, rules)
            : redactedDelta;

    const projected = changed || crossed || shared !== redactedDelta;

    const publicDelta: ClientBattleDelta = projected
        ? {
              ...(shared === 'refetch' ? redactedDelta : shared),
              redacted: true,
          }
        : delta;

    const messages: PusherMessage[] = [
        {
            channel,
            event: 'battle-delta',
            payload: crossed || shared === 'refetch'
                ? refetchSignal(publicDelta)
                : fitOrRefetch(publicDelta),
        },
    ];

    if (projected)
        messages.push({
            channel: battleDmChannelName(after.id),
            event: 'battle-delta',
            payload: fitOrRefetch(delta),
        });

    const turnMoved =
        before.round !== after.round ||
        before.turnIndex !== after.turnIndex ||
        before.status !== after.status ||
        wasAwaiting;

    const active = participants[after.turnIndex];

    const awaiting =
        checkVictoryConditions(participants, reserveOf(pending), rules, {
            hold,
        }).awaiting !== null;

    if (
        after.status === BattleStatus.ACTIVE &&
        !awaiting &&
        turnMoved &&
        active &&
        isPlayed(active, fog?.after.dmUserIds ?? null)
    ) {
        messages.push({
            channel: userChannelName(active.basicInfo.controlledBy),
            event: 'turn-started',
            payload: {
                battleId: after.id,
                participantId: active.basicInfo.id,
                participantName: active.basicInfo.name,
            },
        });
    }

    return messages;
}
