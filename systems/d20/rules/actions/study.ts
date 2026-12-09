import {
    cellFeetOf,
    cellsOf,
    footprintDistance,
    gridOf,
    isOnMap,
    parseCellKey,
    type Ruleset,
} from '@/lib/utils/battle/kit';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, SpellZoneRuntime } from '@/types/battle-grid';

const STUDY_RANGE_FEET = 60;

const DEFAULT_STUDY_DC = 10;

export const studyDcOf = (zone: SpellZoneRuntime) => zone.dc ?? DEFAULT_STUDY_DC;

/** Illusion zones within reach of a Study action that the actor has not yet seen through. */
export function studiableZones(
    map: BattleMapConfig | null | undefined,
    actor: BattleParticipant,
    rules: Ruleset
): Array<[string, SpellZoneRuntime]> {
    if (!map?.spellZones || !map.terrain || !isOnMap(actor)) return [];

    const { terrain } = map;

    const grid = gridOf(map);

    const from = cellsOf(actor, grid);

    const feet = cellFeetOf(rules);

    return Object.entries(map.spellZones).filter(
        ([id, zone]) =>
            zone.illusion &&
            !zone.hidden &&
            !zone.seenThroughBy?.includes(actor.basicInfo.id) &&
            Object.entries(terrain).some(
                ([key, cell]) =>
                    cell.zoneId === id &&
                    footprintDistance(from, [parseCellKey(key)], grid) * feet <=
                        STUDY_RANGE_FEET
            )
    );
}

/** Illusions placed in the actor's own mind (e.g. a phantasm only they perceive) that a Study can dispel. */
export const studyEffects = (actor: BattleParticipant): ActiveEffect[] =>
    actor.battleData.activeEffects.filter(
        (e) => e.dotDamage?.studyDc !== undefined
    );
