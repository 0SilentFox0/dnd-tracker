import { API_ERRORS, type ApiErrorKey } from '@/lib/constants/api-errors';
import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    isActive,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { canPay } from '@/lib/utils/battle/economy/access';
import { liveSensorsOf } from '@/lib/utils/battle/fog/sensors';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import {
    cellDistance,
    gridOf,
    inBounds,
} from '@/lib/utils/battle/grid/geometry';
import {
    applyBonusActionUsed,
    applyMainActionUsed,
} from '@/lib/utils/battle/participant';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export interface MoveSensorInput {
    map: BattleMapConfig;
    participants: BattleParticipant[];
    sensorId: string;
    actorId: string;
    correction: boolean;
    onTurn: boolean;
    to: GridPoint;
    rules: Ruleset;
}

export type MoveSensorResult =
    | {
          ok: true;
          map: BattleMapConfig;
          participants: BattleParticipant[];
          messages: LogLine[];
      }
    | { ok: false; error: ApiErrorKey };

const fail = (error: ApiErrorKey): MoveSensorResult => ({ ok: false, error });

export function moveSensor(input: MoveSensorInput): MoveSensorResult {
    const { map, sensorId, actorId, correction, to, rules } = input;

    const sensor = map.sensors?.[sensorId];

    if (!sensor) return fail(API_ERRORS.ZONE_MOVE_NO_ZONE);

    const { move } = sensor;

    if (!sensor.eye || !move) return fail(API_ERRORS.ZONE_MOVE_NOT_MOVABLE);

    if (!correction && (actorId !== sensor.casterId || !input.onTurn))
        return fail(API_ERRORS.FORBIDDEN);

    const actor = findParticipant(input.participants, actorId);

    if (!actor) return fail(API_ERRORS.BATTLE_PARTICIPANT_NOT_IN_BATTLE);

    const live = liveSensorsOf(map, input.participants).find(
        (s) => s.id === sensorId
    );

    if (!live) return fail(API_ERRORS.ZONE_MOVE_NOT_MOVABLE);

    if (!inBounds(map, to)) return fail(API_ERRORS.ZONE_MOVE_OFF_MAP);

    if (cellDistance(live.centre, to, gridOf(map)) * cellFeetOf(rules) > move.feet)
        return fail(API_ERRORS.ZONE_MOVE_TOO_FAR);

    let participants = input.participants;

    if (!correction) {
        if (!isActive(actor)) return fail(API_ERRORS.ZONE_MOVE_NO_ACTION);

        const kind = move.by === 'action' ? 'main' : 'minor';

        if (!canPay(actor, { kind, use: 'control' }, rules))
            return fail(API_ERRORS.ZONE_MOVE_NO_ACTION);

        participants = replaceParticipant(
            participants,
            move.by === 'action'
                ? applyMainActionUsed(actor, rules, 'control')
                : applyBonusActionUsed(actor, rules, 'control')
        );
    }

    return {
        ok: true,
        map: {
            ...map,
            sensors: { ...map.sensors, [sensorId]: { ...sensor, anchor: { cell: to } } },
        },
        participants,
        messages: [
            textRef('battleLog.spellFx.sensorMoved', {
                caster: actor.basicInfo.name,
                spell: sensor.spellName,
            }),
        ],
    };
}
