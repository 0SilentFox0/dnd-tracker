import {
    diffEdges,
    diffSize,
    EDGE_DIFF_LIMIT,
    EDGE_FIELDS,
} from '@/lib/utils/battle/grid/edge-diff';
import { diffRecord } from '@/lib/utils/battle/grid/record-diff';
import { diffTerrain } from '@/lib/utils/battle/grid/terrain';
import { MODE_MAP_KEYS, modeDeltas } from '@/lib/utils/battle/modes/client';
import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import type { ClientBattleDelta } from '@/types/api';
import type { BattleMapConfig } from '@/types/battle-grid';

/** What travels as a change of its own; anything else changed sends the whole map */
const DIFFED_KEYS = [
    'look',
    'lights',
    'terrain',
    'spellZones',
    'sensors',
    'wallSegments',
    ...EDGE_FIELDS,
    'doors',
] as const satisfies (keyof BattleMapConfig & keyof ClientBattleDelta['scene'])[];

export const MAP_CHANGE_KEYS = [
    'map',
    ...DIFFED_KEYS,
    ...MODE_MAP_KEYS,
] as const;

type MapChange = Pick<
    ClientBattleDelta['scene'],
    (typeof MAP_CHANGE_KEYS)[number]
>;

const DIFFED: ReadonlySet<string> = new Set([...DIFFED_KEYS, ...MODE_MAP_KEYS]);

const baseOf = (map: BattleMapConfig) =>
    JSON.stringify(
        Object.fromEntries(Object.entries(map).filter(([k]) => !DIFFED.has(k)))
    );

function optionalChange<T>(before: T | undefined, after: T | undefined) {
    return jsonEqual(before ?? null, after ?? null)
        ? undefined
        : (after ?? null);
}

/** From one map to the other, as `mergeMapDelta` reads it */
export function mapChange(
    before: BattleMapConfig | null,
    after: BattleMapConfig | null | undefined
): MapChange {
    if (after === undefined || before === after) return {};

    if (!before || !after || baseOf(before) !== baseOf(after))
        return { map: after };

    const modes = modeDeltas(before, after);

    if (modes === null) return { map: after };

    const edges = EDGE_FIELDS.map(
        (key) =>
            [key, diffEdges(before[key], after[key]) ?? undefined] as const
    );

    if (
        edges.reduce((sum, [, diff]) => sum + diffSize(diff), 0) >
        EDGE_DIFF_LIMIT
    )
        return { map: after };

    const change = {
        look: optionalChange(before.look, after.look),
        lights: optionalChange(before.lights, after.lights),
        terrain: diffTerrain(before.terrain, after.terrain) ?? undefined,
        spellZones:
            diffRecord(before.spellZones, after.spellZones) ?? undefined,
        sensors: diffRecord(before.sensors, after.sensors) ?? undefined,
        wallSegments:
            diffRecord(before.wallSegments, after.wallSegments) ?? undefined,
        ...Object.fromEntries(edges),
        doors: diffRecord(before.doors, after.doors) ?? undefined,
    };

    return {
        ...Object.fromEntries(
            Object.entries(change).filter(([, value]) => value !== undefined)
        ),
        ...modes,
    };
}
