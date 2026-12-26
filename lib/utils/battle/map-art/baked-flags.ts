import type { BattleMapConfig } from '@/types/battle/grid';

type Edges = Pick<BattleMapConfig, 'walls' | 'bars' | 'doors'>;

const sameKeys = (a: readonly string[], b: readonly string[]) => {
    const kept = new Set(a);

    const other = new Set(b);

    return kept.size === other.size && [...other].every((key) => kept.has(key));
};

/** Whether a door is open or locked is not in a picture, so only its place counts. */
export const sameEdges = (a: Edges, b: Edges): boolean =>
    sameKeys(a.walls ?? [], b.walls ?? []) &&
    sameKeys(a.bars ?? [], b.bars ?? []) &&
    sameKeys(Object.keys(a.doors ?? {}), Object.keys(b.doors ?? {}));

/** The map without the claim that its picture is a baked one. */
export function withoutBaked<
    T extends Pick<BattleMapConfig, 'artBaked' | 'terrainBaked' | 'terrainAnimUrl'>,
>({ artBaked: _art, terrainBaked: _terrain, terrainAnimUrl: _anim, ...map }: T) {
    return map;
}

/** The map after an edit of its edges: walls baked into the picture are no longer the walls of the map. */
export const afterEdges = (prev: BattleMapConfig, next: BattleMapConfig): BattleMapConfig =>
    next.artBaked && !next.terrainBaked && !sameEdges(prev, next) ? withoutBaked(next) : next;
