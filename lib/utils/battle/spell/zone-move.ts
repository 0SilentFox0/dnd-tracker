import { fireZoneTrigger } from './zone-fire';
import { shiftZone } from './zone-schedule';

import { API_ERRORS, type ApiErrorKey } from '@/lib/constants/api-errors';
import { textRef } from '@/lib/i18n/text-ref';
import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { cellDistance, gridOf, inBounds } from '@/lib/utils/battle/grid/geometry';
import {
    applyBonusActionUsed,
    applyMainActionUsed,
} from '@/lib/utils/battle/participant';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

export interface MoveZoneInput {
    map: BattleMapConfig;
    participants: BattleParticipant[];
    zoneId: string;
    actorId: string;
    isDM: boolean;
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
    | { ok: false; error: ApiErrorKey };

export interface MovableZone {
    id: string;
    name: string;
    feet: number;
}

export function movableZonesOf(
    map: BattleMapConfig | null | undefined,
    casterId: string,
    by: 'action' | 'bonusAction'
): MovableZone[] {
    return Object.entries(map?.spellZones ?? {})
        .filter(([, z]) => z.casterId === casterId && z.move?.by === by)
        .map(([id, z]) => ({ id, name: z.spellName, feet: z.move?.feet ?? 0 }));
}

const fail = (error: ApiErrorKey): MoveZoneResult => ({ ok: false, error });

export function moveZone(input: MoveZoneInput): MoveZoneResult {
    const { map, zoneId, actorId, isDM, to, round, rng, rules } = input;

    const zone = map.spellZones?.[zoneId];

    if (!zone) return fail(API_ERRORS.ZONE_MOVE_NO_ZONE);

    const by = zone.move?.by;

    if (!zone.move || !by || by === 'drift')
        return fail(API_ERRORS.ZONE_MOVE_NOT_MOVABLE);

    if (!isDM && actorId !== zone.casterId) return fail(API_ERRORS.FORBIDDEN);

    if (!isDM && !input.onTurn) return fail(API_ERRORS.FORBIDDEN);

    const actor = findParticipant(input.participants, actorId);

    if (!actor) return fail(API_ERRORS.BATTLE_PARTICIPANT_NOT_IN_BATTLE);

    const used =
        by === 'action'
            ? actor.actionFlags.hasUsedAction
            : actor.actionFlags.hasUsedBonusAction;

    if (used) return fail(API_ERRORS.ZONE_MOVE_NO_ACTION);

    if (!inBounds(map, to)) return fail(API_ERRORS.ZONE_MOVE_OFF_MAP);

    const feet =
        cellDistance(zone.centre ?? to, to, gridOf(map)) * cellFeetOf(rules);

    if (feet > zone.move.feet) return fail(API_ERRORS.ZONE_MOVE_TOO_FAR);

    const spent = by === 'action' ? applyMainActionUsed(actor) : applyBonusActionUsed(actor);

    let ps = replaceParticipant(input.participants, spent);

    const shifted = shiftZone(map, zoneId, to, ps);

    let next = shifted.map;

    const messages: LogLine[] = [
        textRef('battleLog.spellFx.zoneMoved', {
            caster: actor.basicInfo.name,
            spell: zone.spellName,
        }),
    ];

    const fire = (
        ids: string[],
        kind: 'onEnter' | 'onExit'
    ) => {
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
