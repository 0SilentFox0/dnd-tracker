import {
    diffEdges,
    diffSize,
    EDGE_DIFF_LIMIT,
    EDGE_FIELDS,
    type EdgeField,
} from '@/lib/utils/battle/grid/diff/edge-diff';
import { diffLamps } from '@/lib/utils/battle/grid/diff/lamp-diff';
import { diffRecord } from '@/lib/utils/battle/grid/diff/record-diff';
import { diffTerrain } from '@/lib/utils/battle/grid/obstacles/terrain';
import { MODE_MAP_KEYS, modeDeltas } from '@/lib/utils/battle/modes/client';
import type { MapModeKey } from '@/lib/utils/battle/modes/registry';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { ClientBattleDelta } from '@/types/api';
import type { BattleMapConfig } from '@/types/battle/grid';

type MapKey = keyof BattleMapConfig;

type SceneChange = Partial<ClientBattleDelta['scene']>;

type Change = (before: BattleMapConfig, after: BattleMapConfig) => SceneChange;

function optionalChange<T>(before: T | undefined, after: T | undefined) {
    return jsonEqual(before ?? null, after ?? null)
        ? undefined
        : (after ?? null);
}

const records =
    (key: 'spellZones' | 'sensors' | 'wallSegments' | 'doors'): Change =>
    (before, after) => ({
        [key]: diffRecord<unknown>(before[key], after[key]) ?? undefined,
    });

const edges =
    (key: EdgeField): Change =>
    (before, after) => ({
        [key]: diffEdges(before[key], after[key]) ?? undefined,
    });

const lamps: Change = ({ lights: before }, { lights: after }) => {
    if (jsonEqual(before ?? null, after ?? null)) return {};

    const diff =
        before?.length && after?.length ? diffLamps(before, after) : null;

    return diff ? { lamps: diff } : { lights: after ?? null };
};

/** What the players' copy of the map loses under a fog the browser counts itself */
const SIGHT_CHANGES = {
    terrain: (before, after) => ({
        terrain: diffTerrain(before.terrain, after.terrain) ?? undefined,
    }),
    spellZones: records('spellZones'),
    sensors: records('sensors'),
    wallSegments: records('wallSegments'),
} satisfies Partial<Record<MapKey, Change>>;

/** What travels as a change of its own */
const CHANGES = {
    ...SIGHT_CHANGES,
    look: (before, after) => ({
        look: optionalChange(before.look, after.look),
    }),
    lights: lamps,
    walls: edges('walls'),
    bars: edges('bars'),
    blocked: edges('blocked'),
    sightBlocked: edges('sightBlocked'),
    doors: records('doors'),
} satisfies Partial<Record<MapKey, Change>>;

/** Any change of one of these sends the whole map. A new field of the map compiles only with a row here or in `CHANGES` */
export const SENT_WHOLE: Record<
    Exclude<MapKey, keyof typeof CHANGES | MapModeKey>,
    true
> = {
    gridType: true,
    biome: true,
    cols: true,
    rows: true,
    background: true,
    source: true,
    opacity: true,
    startZones: true,
    drawnStartZones: true,
    backgroundCols: true,
    backgroundRows: true,
    artBaked: true,
    terrainBaked: true,
    terrainAnimUrl: true,
    plainGrid: true,
    gridOffset: true,
    weather: true,
    ambientLight: true,
    motion: true,
    moveColor: true,
};

export const MAP_CHANGE_KEYS = [
    'map',
    'lamps',
    ...(Object.keys(CHANGES) as (keyof typeof CHANGES)[]),
    ...MODE_MAP_KEYS,
] as const;

type MapChange = Pick<
    ClientBattleDelta['scene'],
    (typeof MAP_CHANGE_KEYS)[number]
>;

const DIFFED: ReadonlySet<string> = new Set([
    ...Object.keys(CHANGES),
    ...MODE_MAP_KEYS,
]);

const changesOf = (
    table: Record<string, Change>,
    before: BattleMapConfig,
    after: BattleMapConfig
): SceneChange =>
    Object.assign({}, ...Object.values(table).map((c) => c(before, after)));

/** The part of a change the sight of a party can hide, with a key for everything it can hide, changed or not */
export const sightChange = (
    before: BattleMapConfig,
    after: BattleMapConfig
): SceneChange => ({
    ...Object.fromEntries(
        Object.keys(SIGHT_CHANGES).map((key) => [key, undefined])
    ),
    ...changesOf(SIGHT_CHANGES, before, after),
});

const baseOf = (map: BattleMapConfig) =>
    JSON.stringify(
        Object.fromEntries(Object.entries(map).filter(([k]) => !DIFFED.has(k)))
    );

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

    const change = changesOf(CHANGES, before, after);

    const moved = EDGE_FIELDS.reduce(
        (sum, key) => sum + diffSize(change[key]),
        0
    );

    // a big change still goes as one while it is shorter than the lists it would replace
    if (
        moved > EDGE_DIFF_LIMIT &&
        moved >=
            EDGE_FIELDS.reduce((sum, key) => sum + (after[key]?.length ?? 0), 0)
    )
        return { map: after };

    return {
        ...Object.fromEntries(
            Object.entries(change).filter(([, value]) => value !== undefined)
        ),
        ...modes,
    };
}
