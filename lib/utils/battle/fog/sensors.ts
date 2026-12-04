import { isEscaped } from '@/lib/utils/abilities/engine/core/participants';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { centreCell } from '@/lib/utils/battle/grid/map-scene';
import { isFallen } from '@/lib/utils/battle/grid/occupancy';
import { pruneExpiredTerrain } from '@/lib/utils/battle/grid/terrain';
import { isOffMap } from '@/lib/utils/battle/participant/off-map';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    GridPoint,
    SpellSensor,
} from '@/types/battle-grid';

export interface ResolvedSensor {
    id: string;
    sensor: SpellSensor;
    centre: GridPoint;
    owner: string;
    side: string;
}

type Concentration = NonNullable<SpellSensor['concentrationOf']>;

const isPlaced = (p: BattleParticipant) =>
    !!p.battleData.position &&
    !p.battleData.reserved &&
    !isEscaped(p) &&
    !isFallen(p) &&
    !isOffMap(p);

export function liveSensorsOf(
    map: BattleMapConfig | null | undefined,
    participants: readonly BattleParticipant[]
): ResolvedSensor[] {
    if (!map?.sensors) return [];

    const grid = gridOf(map);

    const byId = new Map(participants.map((p) => [p.basicInfo.id, p]));

    return Object.entries(map.sensors).flatMap(([id, sensor]) => {
        const caster = byId.get(sensor.casterId);

        if (!caster) return [];

        let centre: GridPoint;

        if ('cell' in sensor.anchor) centre = sensor.anchor.cell;
        else {
            const anchor = byId.get(sensor.anchor.participantId);

            if (!anchor || !isPlaced(anchor)) return [];

            centre = centreCell(anchor, grid);
        }

        return [
            {
                id,
                sensor,
                centre,
                owner: caster.basicInfo.controlledBy,
                side: caster.basicInfo.side,
            },
        ];
    });
}

function withSensors(
    map: BattleMapConfig,
    sensors: Record<string, SpellSensor>
): BattleMapConfig {
    const { sensors: _old, ...rest } = map;

    return Object.keys(sensors).length ? { ...rest, sensors } : rest;
}

export function pruneExpiredSensors(
    map: BattleMapConfig,
    round: number
): BattleMapConfig | null {
    const entries = Object.entries(map.sensors ?? {});

    const kept = entries.filter(([, s]) => s.untilRound >= round);

    return kept.length === entries.length
        ? null
        : withSensors(map, Object.fromEntries(kept));
}

export function dropDeadSensors(
    map: BattleMapConfig,
    participants: readonly BattleParticipant[],
    anchorLive: (ps: BattleParticipant[], tag: Concentration) => boolean
): BattleMapConfig | null {
    const entries = Object.entries(map.sensors ?? {});

    const ps = [...participants];

    const alive = (s: SpellSensor) => {
        const caster = ps.find((p) => p.basicInfo.id === s.casterId);

        return (
            !!caster &&
            !isEscaped(caster) &&
            (!s.concentrationOf || anchorLive(ps, s.concentrationOf))
        );
    };

    const kept = entries.filter(([, s]) => alive(s));

    return kept.length === entries.length
        ? null
        : withSensors(map, Object.fromEntries(kept));
}

export function castsOnMap(
    map: BattleMapConfig | null | undefined
): Set<string> {
    const ids = new Set<string>();

    const add = (tag?: Concentration) => tag && ids.add(tag.castId);

    for (const z of Object.values(map?.spellZones ?? {}))
        add(z.concentrationOf);

    for (const c of Object.values(map?.terrain ?? {}))
        add(c.damage?.concentrationOf);

    for (const s of Object.values(map?.sensors ?? {})) add(s.concentrationOf);

    return ids;
}

export function pruneExpiredMapEffects(
    map: BattleMapConfig,
    round: number
): BattleMapConfig | null {
    const terrain = pruneExpiredTerrain(map, round);

    return pruneExpiredSensors(terrain ?? map, round) ?? terrain;
}

export function eyesVisibleTo(
    map: BattleMapConfig | null | undefined,
    participants: readonly BattleParticipant[],
    viewer: { isDM: boolean; userId: string | null }
): Array<{ id: string; centre: GridPoint; radius: number }> {
    return liveSensorsOf(map, participants).flatMap((s) =>
        s.sensor.eye && (viewer.isDM || s.owner === viewer.userId)
            ? [{ id: s.id, centre: s.centre, radius: s.sensor.radius }]
            : []
    );
}
