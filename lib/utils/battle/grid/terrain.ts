import { cellKey, gridOf, inBounds, neighbors } from './geometry';
import { cellsOf, isOnMap } from './occupancy';

import { AttackType, HAZARD_DICE_PATTERN } from '@/lib/constants/battle';
import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import { getDisabledAttackKinds } from '@/lib/utils/battle/attack/disabled-attacks';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    TerrainCell,
    TerrainDamage,
    TerrainDiff,
} from '@/types/battle-grid';

export function hazardDamage(
    dice: string,
    type: string
): (TerrainDamage & { dice: string }) | undefined {
    const formula = dice.trim();

    return HAZARD_DICE_PATTERN.test(formula)
        ? { dice: formula, type }
        : undefined;
}

export function isObscured(
    map: Pick<BattleMapConfig, 'terrain' | 'gridType'> | null | undefined,
    p: BattleParticipant
): boolean {
    const terrain = map?.terrain;

    return (
        !!terrain &&
        isOnMap(p) &&
        cellsOf(p, gridOf(map)).some((c) => terrain[cellKey(c)]?.obscured)
    );
}

export const isDamagingCell = (c: TerrainCell) =>
    c.kind === 'hazard' && (!!c.damage || !c.zoneId);

const EMPTY_HAZARDS: ReadonlySet<string> = new Set();

const hazardCache = new WeakMap<Record<string, TerrainCell>, Set<string>>();

export function hazardCells(
    map: Pick<BattleMapConfig, 'terrain'>
): ReadonlySet<string> {
    const terrain = map.terrain;

    if (!terrain) return EMPTY_HAZARDS;

    let set = hazardCache.get(terrain);

    if (!set) {
        set = new Set(
            Object.keys(terrain).filter((k) => isDamagingCell(terrain[k]))
        );
        hazardCache.set(terrain, set);
    }

    return set;
}

function threatens(p: BattleParticipant, mover: BattleParticipant): boolean {
    return (
        p.basicInfo.side !== mover.basicInfo.side &&
        isActive(p) &&
        isOnMap(p) &&
        !getDisabledAttackKinds(p).melee &&
        p.battleData.attacks.some(
            (a) => attackKindOf(a.type) === AttackType.MELEE
        )
    );
}

export function threatCells(
    map: Pick<BattleMapConfig, 'cols' | 'rows' | 'gridType'>,
    participants: BattleParticipant[],
    mover: BattleParticipant
): Set<string> {
    const grid = gridOf(map);

    const enemyCells = participants
        .filter((p) => threatens(p, mover))
        .flatMap((p) => cellsOf(p, grid));

    const own = new Set(enemyCells.map(cellKey));

    const result = new Set<string>();

    for (const n of enemyCells.flatMap((c) => neighbors(c, grid))) {
        const key = cellKey(n);

        if (inBounds(map, n) && !own.has(key)) result.add(key);
    }

    return result;
}

function withoutOrphanZones(map: BattleMapConfig): BattleMapConfig {
    const { spellZones, ...rest } = map;

    if (!spellZones) return map;

    const used = new Set(
        Object.values(map.terrain ?? {}).flatMap((c) =>
            c.zoneId ? [c.zoneId] : []
        )
    );

    const kept = Object.fromEntries(
        Object.entries(spellZones).filter(([id]) => used.has(id))
    );

    return Object.keys(kept).length > 0 ? { ...rest, spellZones: kept } : rest;
}

function withoutOrphanSegments(map: BattleMapConfig): BattleMapConfig {
    const { wallSegments, ...rest } = map;

    if (!wallSegments) return map;

    const kept = Object.fromEntries(
        Object.entries(wallSegments).flatMap(([id, seg]) => {
            const cells = seg.cells.filter(
                (k) => map.terrain?.[k]?.segmentId === id
            );

            return cells.length > 0 ? [[id, { ...seg, cells }] as const] : [];
        })
    );

    return Object.keys(kept).length > 0
        ? { ...rest, wallSegments: kept }
        : rest;
}

export function replaceTerrain(
    map: BattleMapConfig,
    terrain: Record<string, TerrainCell> | null | undefined
): BattleMapConfig {
    const { terrain: _old, ...rest } = map;

    return withoutOrphanSegments(
        withoutOrphanZones(
            terrain && Object.keys(terrain).length > 0 ? { ...rest, terrain } : rest
        )
    );
}

function isExpired(c: TerrainCell, round: number): boolean {
    if (c.kind === 'barrier')
        return c.untilRound === undefined
            ? !c.zoneId
            : c.untilRound < round;

    return c.untilRound !== undefined && c.untilRound < round;
}

export function pruneExpiredTerrain(
    map: BattleMapConfig,
    round: number
): BattleMapConfig | null {
    const terrain = map.terrain;

    if (!terrain || !Object.values(terrain).some((c) => isExpired(c, round)))
        return null;

    return replaceTerrain(
        map,
        Object.fromEntries(
            Object.entries(terrain).filter(([, c]) => !isExpired(c, round))
        )
    );
}

export function applyTerrain(
    map: BattleMapConfig,
    cells: string[],
    value: TerrainCell | null
): BattleMapConfig {
    const terrain = { ...map.terrain };

    for (const key of cells) {
        if (value) terrain[key] = { ...value };
        else delete terrain[key];
    }

    return replaceTerrain(map, terrain);
}

export function removeSpellZones(
    map: BattleMapConfig,
    cells: string[]
): BattleMapConfig {
    const terrain = map.terrain ?? {};

    const ids = new Set(
        cells.flatMap((k) => (terrain[k]?.zoneId ? [terrain[k].zoneId] : []))
    );

    if (ids.size === 0) return map;

    return replaceTerrain(
        map,
        Object.fromEntries(
            Object.entries(terrain).filter(
                ([, c]) => !c.zoneId || !ids.has(c.zoneId)
            )
        )
    );
}

const terrainId = (c: TerrainCell) =>
    `${c.kind}|${c.label ?? ''}|${c.untilRound ?? ''}|${c.damage ? JSON.stringify(c.damage) : ''}|${c.difficult ? 1 : 0}${c.obscured ? 1 : 0}${c.blocksSight ? 1 : 0}|${c.zoneId ?? ''}|${c.segmentId ?? ''}|${c.seeThrough ? 1 : 0}${c.blocksFire ? 1 : 0}${c.cover ?? ''}|${c.light ?? ''}${c.lightTier ?? ''}`;

export function diffTerrain(
    before: BattleMapConfig['terrain'],
    after: BattleMapConfig['terrain']
): TerrainDiff | null {
    const prev = before ?? {};

    const next = after ?? {};

    const groups = new Map<string, { cell: TerrainCell; keys: string[] }>();

    for (const [key, cell] of Object.entries(next)) {
        const old = prev[key];

        if (old && terrainId(old) === terrainId(cell)) continue;

        const id = terrainId(cell);

        const group = groups.get(id) ?? { cell, keys: [] };

        group.keys.push(key);
        groups.set(id, group);
    }

    const removed = Object.keys(prev).filter((key) => !(key in next));

    if (groups.size === 0 && removed.length === 0) return null;

    return {
        ...(groups.size > 0 && { set: [...groups.values()] }),
        ...(removed.length > 0 && { removed }),
    };
}

export function applyTerrainDiff(
    map: BattleMapConfig,
    diff: TerrainDiff
): BattleMapConfig {
    const terrain = { ...map.terrain };

    for (const key of diff.removed ?? []) delete terrain[key];

    for (const { cell, keys } of diff.set ?? [])
        for (const key of keys) terrain[key] = { ...cell };

    return replaceTerrain(map, terrain);
}
