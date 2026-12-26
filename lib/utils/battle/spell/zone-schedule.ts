import { anchorTurnEnd } from './anchored-zone';
import { carryParticipants } from './zone-carry';
import { fireZoneTrigger } from './zone-fire';
import { zonesAt } from './zone-triggers';

import {
    findParticipant,
    isActive,
} from '@/lib/utils/abilities/engine/core/participants';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { cellKey, inBounds } from '@/lib/utils/battle/grid/geometry';
import { replaceTerrain } from '@/lib/utils/battle/grid/terrain';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    GridPoint,
    SpellZoneRuntime,
} from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

interface ScheduleInput {
    map: BattleMapConfig | null | undefined;
    participants: BattleParticipant[];
    round: number;
    rng: Rng;
    rules: Ruleset;
}

interface ScheduleResult {
    participants: BattleParticipant[];
    map: BattleMapConfig | null | undefined;
    messages: LogLine[];
}

export interface ShiftResult {
    map: BattleMapConfig;
    covered: string[];
    uncovered: string[];
}

export function shiftZone(
    map: BattleMapConfig,
    zoneId: string,
    to: GridPoint,
    participants: BattleParticipant[] = []
): ShiftResult {
    const zone = map.spellZones?.[zoneId];

    const unchanged = { map, covered: [], uncovered: [] };

    if (!zone?.offsets) return unchanged;

    const oldKeys = Object.entries(map.terrain ?? {})
        .filter(([, c]) => c.zoneId === zoneId)
        .map(([k]) => k);

    const template = map.terrain?.[oldKeys[0]];

    if (!template) return unchanged;

    const terrain = { ...map.terrain };

    for (const k of oldKeys) delete terrain[k];

    const blocked = new Set(map.blocked ?? []);

    let painted = 0;

    // The zone only claims empty cells, so walls, DM terrain and other zones survive.
    for (const o of zone.offsets) {
        const c = { x: to.x + o.x, y: to.y + o.y };

        const k = cellKey(c);

        if (inBounds(map, c) && !blocked.has(k) && !terrain[k]) {
            terrain[k] = { ...template };
            painted++;
        }
    }

    if (painted === 0) return unchanged;

    const shifted = replaceTerrain(
        {
            ...map,
            spellZones: {
                ...map.spellZones,
                [zoneId]: { ...zone, centre: to },
            },
        },
        terrain
    );

    const inside = (m: BattleMapConfig, p: BattleParticipant) =>
        zonesAt(m, p).has(zoneId);

    const live = participants.filter(isActive);

    return {
        map: shifted,
        covered: live
            .filter((p) => inside(shifted, p) && !inside(map, p))
            .map((p) => p.basicInfo.id),
        uncovered: live
            .filter((p) => !inside(shifted, p) && inside(map, p))
            .map((p) => p.basicInfo.id),
    };
}

function driftTarget(
    zone: SpellZoneRuntime,
    caster: BattleParticipant,
    rules: Ruleset
): GridPoint | null {
    const at = caster.battleData.position;

    if (zone.move?.by !== 'drift' || !zone.centre || !at) return null;

    const steps = Math.floor(zone.move.feet / cellFeetOf(rules));

    const dx = zone.steerDir?.dx ?? Math.sign(zone.centre.x - at.x);

    const dy = zone.steerDir?.dy ?? Math.sign(zone.centre.y - at.y);

    if (steps <= 0 || (dx === 0 && dy === 0)) return null;

    return { x: zone.centre.x + dx * steps, y: zone.centre.y + dy * steps };
}

export function zoneTurnEnd(
    input: ScheduleInput & { actorId: string }
): ScheduleResult {
    const { actorId, ...ctx } = input;

    let { participants: ps, map } = input;

    const messages: LogLine[] = [];

    const actor = findParticipant(ps, actorId);

    if (!actor) return { participants: ps, map, messages };

    for (const zoneId of zonesAt(map, actor)) {
        const trigger = map?.spellZones?.[zoneId]?.onTurnEnd;

        if (!trigger) continue;

        const fired = fireZoneTrigger(
            ps,
            zoneId,
            trigger,
            'onTurnEnd',
            actorId,
            { ...ctx, map }
        );

        ps = fired.participants;
        map = fired.map ?? map;
        messages.push(...fired.messages);
    }

    if (map) {
        const anchored = anchorTurnEnd(ps, actorId, { ...ctx, map });

        ps = anchored.participants;
        messages.push(...anchored.messages);
    }

    return { participants: ps, map, messages };
}

export function zoneCasterTurnStart(
    input: ScheduleInput & { casterId: string }
): ScheduleResult {
    const { casterId, round, ...rest } = input;

    let { participants: ps, map } = input;

    const messages: LogLine[] = [];

    if (!map?.spellZones) return { participants: ps, map, messages };

    const ctxOf = (m: BattleMapConfig) => ({ ...rest, round, map: m });

    const fireAt = (
        zoneId: string,
        ids: string[],
        kind: 'onRound' | 'onEnter' | 'onExit',
        pick: (z: SpellZoneRuntime) => SpellZoneRuntime['onTurnEnd']
    ) => {
        for (const id of ids) {
            const zone = map?.spellZones?.[zoneId];

            if (!map || !zone) return;

            const trigger = pick(zone);

            const fired = fireZoneTrigger(
                ps,
                zoneId,
                trigger,
                kind,
                id,
                ctxOf(map)
            );

            ps = fired.participants;
            map = fired.map ?? map;
            messages.push(...fired.messages);
        }
    };

    const casterZones = (m: BattleMapConfig) =>
        Object.entries(m.spellZones ?? {})
            .filter(([, z]) => z.casterId === casterId)
            .map(([id]) => id);

    for (const zoneId of casterZones(map)) {
        const zone = map?.spellZones?.[zoneId];

        if (!map || !zone) continue;

        const n = zone.castRound === undefined ? 0 : round - zone.castRound + 1;

        for (const entry of zone.onRound?.filter((e) => e.round === n) ?? []) {
            const inside = ps
                .filter((p) => zonesAt(map, p).has(zoneId))
                .map((p) => p.basicInfo.id);

            fireAt(zoneId, inside, 'onRound', () => entry);
        }
    }

    for (const zoneId of casterZones(map)) {
        const zone = map?.spellZones?.[zoneId];

        const caster = findParticipant(ps, casterId);

        const to =
            zone && caster ? driftTarget(zone, caster, rest.rules) : null;

        if (!map || !zone || !to) continue;

        if (zone.move?.carry && zone.centre)
            ps = carryParticipants(map, ps, zoneId, zone.centre, to);

        const shifted = shiftZone(map, zoneId, to, ps);

        map = shifted.map;
        fireAt(zoneId, shifted.uncovered, 'onExit', (z) => z.triggers.onExit);

        const carried = new Set(
            zone.move?.carry
                ? ps
                      .filter((p) =>
                          p.battleData.activeEffects.some(
                              (e) => e.carriedByZone === zoneId
                          )
                      )
                      .map((p) => p.basicInfo.id)
                : []
        );

        fireAt(
            zoneId,
            shifted.covered.filter((id) => !carried.has(id)),
            'onEnter',
            (z) => z.triggers.onEnter
        );
    }

    return { participants: ps, map, messages };
}
