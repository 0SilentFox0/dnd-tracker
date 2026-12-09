import { LIGHT_LEVELS } from '@/lib/constants/battle-light';
import type {
    SpellEffect,
    SpellZone,
    ZoneTrigger,
} from '@/lib/utils/spells/model/schema';

type Terrain = Extract<SpellEffect, { kind: 'createTerrain' }>;

export type ZoneMove = NonNullable<SpellZone['move']>;
export type ZoneBarrier = NonNullable<SpellZone['barrier']>;
export type ZoneRoundTrigger = NonNullable<SpellZone['onRound']>[number];
export type ZoneMoveTrigger = NonNullable<SpellZone['onMove']>;
export type TerrainSegment = NonNullable<Terrain['segment']>;
export type SegmentTypeKey = 'vulnerable' | 'resistant' | 'immune';

export const ZONE_MOVE_BY: ZoneMove['by'][] = [
    'action',
    'bonusAction',
    'drift',
    'free',
];

export const ZONE_BARRIER_BLOCKS: ZoneBarrier['blocks'][] = [
    'enter',
    'exit',
    'both',
];

export const ZONE_BARRIER_WHO = ['enemies', 'all', 'tags'] as const;

export const ZONE_LIGHT_OPTIONS = ['none', ...LIGHT_LEVELS] as const;

export const TERRAIN_COVERS = ['none', 'half', 'threeQuarters'] as const;

export const SEGMENT_TYPE_KEYS: SegmentTypeKey[] = [
    'vulnerable',
    'resistant',
    'immune',
];

export const MAX_ZONE_ROUNDS_TRIGGERS = 10;

const DEFAULT_ZONE_ROUNDS = 3;

const EMPTY_TRIGGER: ZoneTrigger = { effects: [] };

export const DEFAULT_MOVE: ZoneMove = { feet: 30, by: 'action' };

export const DEFAULT_BARRIER: ZoneBarrier = { blocks: 'enter', who: 'enemies' };

export const DEFAULT_SEGMENT: TerrainSegment = {
    feet: 10,
    ac: 15,
    hp: { formula: '30' },
};

export function patchZone(
    zone: SpellZone,
    patch: Partial<Record<keyof SpellZone, unknown>>
): SpellZone {
    const next: Record<string, unknown> = { ...zone, ...patch };

    for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];

    return next as SpellZone;
}

export const setZoneExpires = (zone: SpellZone, expires: boolean): SpellZone =>
    patchZone(zone, { rounds: expires ? DEFAULT_ZONE_ROUNDS : undefined });

export const zoneLight = (zone: SpellZone): (typeof ZONE_LIGHT_OPTIONS)[number] =>
    zone.light ?? 'none';

export const setZoneLight = (
    zone: SpellZone,
    light: (typeof ZONE_LIGHT_OPTIONS)[number]
): SpellZone => patchZone(zone, { light: light === 'none' ? undefined : light });

export const setZoneMove = (zone: SpellZone, move?: ZoneMove): SpellZone =>
    patchZone(zone, { move, ...(move && { barrier: undefined }) });

export const setZoneBarrier = (
    zone: SpellZone,
    barrier?: ZoneBarrier
): SpellZone =>
    patchZone(zone, { barrier, ...(barrier && { move: undefined }) });

export const setBarrierWho = (
    barrier: ZoneBarrier,
    who: (typeof ZONE_BARRIER_WHO)[number],
    tags?: string[]
): ZoneBarrier => ({
    ...barrier,
    who: who === 'tags' ? { tags: tags?.length ? tags : ['undead'] } : who,
});

export const barrierWhoKind = (
    barrier: ZoneBarrier
): (typeof ZONE_BARRIER_WHO)[number] =>
    typeof barrier.who === 'string' ? barrier.who : 'tags';

export const barrierTags = (barrier: ZoneBarrier): string[] =>
    typeof barrier.who === 'string' ? [] : barrier.who.tags;

export const asTrigger = <T extends ZoneTrigger>(
    next: ZoneTrigger | undefined,
    extra: Omit<T, keyof ZoneTrigger>
): T | undefined => (next ? ({ ...extra, ...next } as T) : undefined);

export const addRoundTrigger = (
    list: SpellZone['onRound']
): SpellZone['onRound'] => {
    const current = list ?? [];

    if (current.length >= MAX_ZONE_ROUNDS_TRIGGERS) return list;

    const round = Math.min(
        20,
        current.reduce((m, r) => Math.max(m, r.round), 0) + 1
    );

    return [...current, { round, ...EMPTY_TRIGGER }];
};

export const replaceAt = <T>(
    list: readonly T[],
    index: number,
    value: T | undefined
): T[] =>
    value === undefined
        ? list.filter((_, i) => i !== index)
        : list.map((v, i) => (i === index ? value : v));

export const nonEmpty = <T>(list: T[]): T[] | undefined =>
    list.length ? list : undefined;

export const terrainCover = (t: Terrain): (typeof TERRAIN_COVERS)[number] =>
    t.cover ?? 'none';

export const setTerrainCover = (
    t: Terrain,
    cover: (typeof TERRAIN_COVERS)[number]
): Terrain => patchTerrain(t, { cover: cover === 'none' ? undefined : cover });

export function patchTerrain(
    t: Terrain,
    patch: Partial<Record<keyof Terrain, unknown>>
): Terrain {
    const next: Record<string, unknown> = { ...t, ...patch };

    for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];

    return next as Terrain;
}

export const setSegmentTypes = (
    segment: TerrainSegment,
    key: SegmentTypeKey,
    types?: string[]
): TerrainSegment => {
    const { [key]: _old, ...rest } = segment;

    return types?.length ? { ...rest, [key]: types } : rest;
};
