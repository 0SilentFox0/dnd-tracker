import { API_ERRORS, type ApiErrorKey,
    type ErrorParams, } from '@/lib/constants/api-errors';
import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    isActive,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    blockOf,
    spendOwnAction,
} from '@/lib/utils/battle/economy/access';
import { costOfControl } from '@/lib/utils/battle/economy/costs';
import { refusalFields } from '@/lib/utils/battle/economy/refusal';
import { liveSensorsOf } from '@/lib/utils/battle/fog/sensors';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import {
    cellDistance,
    gridOf,
    inBounds,
} from '@/lib/utils/battle/grid/geometry';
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
    | { ok: false; error: ApiErrorKey; params?: ErrorParams };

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

        const cost = costOfControl(move.by);

        const block = blockOf(actor, cost, rules);

        if (block)
            return {
                ok: false,
                ...refusalFields(
                    block,
                    API_ERRORS.ZONE_MOVE_NO_ACTION,
                    cost,
                    rules
                ),
            };

        participants = replaceParticipant(
            participants,
            spendOwnAction(actor, cost, rules)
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
