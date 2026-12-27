import { carryParticipants } from './carry';
import { fireZoneTrigger } from './fire';
import { shiftZone } from './schedule';

import { API_ERRORS, type ApiErrorKey,
    type ErrorParams, } from '@/lib/constants/api-errors';
import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    isActive,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import {
    blockOf,
    spendOwnAction,
} from '@/lib/utils/battle/economy/access';
import { costOfControl } from '@/lib/utils/battle/economy/costs';
import { refusalFields } from '@/lib/utils/battle/economy/refusal';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import {
    cellDistance,
    gridOf,
    inBounds,
} from '@/lib/utils/battle/grid/geometry';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    GridPoint,
    SpellZoneRuntime,
} from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export interface MoveZoneInput {
    map: BattleMapConfig;
    participants: BattleParticipant[];
    zoneId: string;
    actorId: string;
    /** the DM's free correction, see `isCorrection` */
    correction: boolean;
    onTurn: boolean;
    to: GridPoint;
    round: number;
    rng: Rng;
    rules: Ruleset;
}

export type MoveZoneResult =
    | {
          ok: true;
          map: BattleMapConfig;
          participants: BattleParticipant[];
          messages: LogLine[];
      }
    | { ok: false; error: ApiErrorKey; params?: ErrorParams };

const fail = (error: ApiErrorKey): MoveZoneResult => ({ ok: false, error });

export function moveZone(input: MoveZoneInput): MoveZoneResult {
    const { map, zoneId, actorId, correction, to, round, rng, rules } = input;

    const zone = map.spellZones?.[zoneId];

    if (!zone) return fail(API_ERRORS.ZONE_MOVE_NO_ZONE);

    const by = zone.move?.by;

    if (by === 'drift' && zone.move?.steer) return steerZone(input, zone);

    if (!zone.move || !by || by === 'drift' || !zone.centre || !zone.offsets)
        return fail(API_ERRORS.ZONE_MOVE_NOT_MOVABLE);

    if (!correction && (actorId !== zone.casterId || !input.onTurn))
        return fail(API_ERRORS.FORBIDDEN);

    const actor = findParticipant(input.participants, actorId);

    if (!actor) return fail(API_ERRORS.BATTLE_PARTICIPANT_NOT_IN_BATTLE);

    if (!correction && !isActive(actor)) return fail(API_ERRORS.ZONE_MOVE_NO_ACTION);

    const cost = by === 'free' ? null : costOfControl(by);

    if (!correction) {
        if (!cost && zone.movedRound === round)
            return fail(API_ERRORS.ZONE_MOVE_NO_ACTION);

        const block = cost && blockOf(actor, cost, rules);

        if (cost && block)
            return {
                ok: false,
                ...refusalFields(
                    block,
                    API_ERRORS.ZONE_MOVE_NO_ACTION,
                    cost,
                    rules
                ),
            };
    }

    if (!inBounds(map, to)) return fail(API_ERRORS.ZONE_MOVE_OFF_MAP);

    const feet =
        cellDistance(zone.centre, to, gridOf(map)) * cellFeetOf(rules);

    if (feet > zone.move.feet) return fail(API_ERRORS.ZONE_MOVE_TOO_FAR);

    const spent =
        correction || !cost ? actor : spendOwnAction(actor, cost, rules);

    let ps = replaceParticipant(input.participants, spent);

    if (zone.move.carry && zone.centre)
        ps = carryParticipants(map, ps, zoneId, zone.centre, to);

    const shifted = shiftZone(map, zoneId, to, ps);

    let next = shifted.map;

    if (!correction && by === 'free')
        next = markZoneMoved(next, zoneId, round);

    const messages: LogLine[] = [
        textRef('battleLog.spellFx.zoneMoved', {
            caster: actor.basicInfo.name,
            spell: zone.spellName,
        }),
    ];

    const fire = (ids: string[], kind: 'onEnter' | 'onExit') => {
        for (const id of ids) {
            const live = next.spellZones?.[zoneId];

            if (!live) return;

            const fired = fireZoneTrigger(
                ps,
                zoneId,
                live.triggers[kind],
                kind,
                id,
                { map: next, round, rng, rules }
            );

            ps = fired.participants;
            next = fired.map ?? next;
            messages.push(...fired.messages);
        }
    };

    fire(shifted.uncovered, 'onExit');
    fire(shifted.covered, 'onEnter');

    return { ok: true, map: next, participants: ps, messages };
}

// Steering only stores the heading; the zone itself drifts at the start of the caster's turn.
function steerZone(input: MoveZoneInput, zone: SpellZoneRuntime): MoveZoneResult {
    const { map, zoneId, actorId, correction, to, round } = input;

    if (!correction && (actorId !== zone.casterId || !input.onTurn))
        return fail(API_ERRORS.FORBIDDEN);

    if (!correction && zone.movedRound === round)
        return fail(API_ERRORS.ZONE_MOVE_NO_ACTION);

    if (!zone.centre) return fail(API_ERRORS.ZONE_MOVE_NOT_MOVABLE);

    if (!inBounds(map, to)) return fail(API_ERRORS.ZONE_MOVE_OFF_MAP);

    const dx = Math.sign(to.x - zone.centre.x);

    const dy = Math.sign(to.y - zone.centre.y);

    if (dx === 0 && dy === 0) return fail(API_ERRORS.ZONE_MOVE_NOT_MOVABLE);

    const steered = correction ? map : markZoneMoved(map, zoneId, round);

    const live = steered.spellZones?.[zoneId];

    return {
        ok: true,
        map: live
            ? {
                  ...steered,
                  spellZones: {
                      ...steered.spellZones,
                      [zoneId]: { ...live, steerDir: { dx, dy } },
                  },
              }
            : steered,
        participants: input.participants,
        messages: [
            textRef('battleLog.spellFx.zoneSteered', { spell: zone.spellName }),
        ],
    };
}

function markZoneMoved(
    map: BattleMapConfig,
    zoneId: string,
    round: number
): BattleMapConfig {
    const zone = map.spellZones?.[zoneId];

    return zone
        ? {
              ...map,
              spellZones: {
                  ...map.spellZones,
                  [zoneId]: { ...zone, movedRound: round },
              },
          }
        : map;
}
