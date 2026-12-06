import { cellKey, footprint, gridOf } from '@/lib/utils/battle/grid/geometry';
import { footprintSizeOf } from '@/lib/utils/battle/grid/occupancy';
import { creatureTypeIn } from '@/lib/utils/battle/participant/creature-type';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    GridPoint,
    SpellZoneRuntime,
} from '@/types/battle-grid';

type Barrier = NonNullable<SpellZoneRuntime['barrier']>;

interface ActiveBarrier {
    barrier: Barrier;
    cells: Set<string>;
    casterSide: string | undefined;
}

export function hasTag(
    p: BattleParticipant,
    tag: string,
    rules: Ruleset | undefined
): boolean {
    const custom = rules && ruleSystemOf(rules).magic.targetHasTag;

    if (custom?.(p, tag)) return true;

    return (
        creatureTypeIn([tag], p.abilities.creatureType) ||
        p.abilities.race?.trim().toLowerCase() === tag.trim().toLowerCase()
    );
}

function appliesTo(
    b: ActiveBarrier,
    mover: BattleParticipant,
    rules: Ruleset | undefined
): boolean {
    const { who } = b.barrier;

    if (who === 'all') return true;

    if (who === 'enemies')
        return (
            b.casterSide !== undefined && mover.basicInfo.side !== b.casterSide
        );

    return who.tags.some((t) => hasTag(mover, t, rules));
}

function activeBarriers(
    map: BattleMapConfig,
    participants: BattleParticipant[]
): ActiveBarrier[] {
    const zones = Object.entries(map.spellZones ?? {}).filter(
        ([, z]) => z.barrier
    );

    if (zones.length === 0) return [];

    const byZone = new Map<string, Set<string>>(
        zones.map(([id]) => [id, new Set()])
    );

    for (const [key, cell] of Object.entries(map.terrain ?? {}))
        if (cell.zoneId) byZone.get(cell.zoneId)?.add(key);

    return zones.map(([id, z]) => ({
        barrier: z.barrier as Barrier,
        cells: byZone.get(id) ?? new Set(),
        casterSide: participants.find((p) => p.basicInfo.id === z.casterId)
            ?.basicInfo.side,
    }));
}

export type BarrierStep = (from: GridPoint, to: GridPoint) => boolean;

export function barrierStepper(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    mover: BattleParticipant,
    rules?: Ruleset
): BarrierStep | null {
    const grid = gridOf(map);

    const size = footprintSizeOf(mover, grid);

    const active = activeBarriers(map, participants).filter((b) =>
        appliesTo(b, mover, rules)
    );

    if (active.length === 0) return null;

    const inside = (b: ActiveBarrier, at: GridPoint) =>
        footprint(at, size, grid).some((c) => b.cells.has(cellKey(c)));

    return (from, to) =>
        active.some((b) => {
            const a = inside(b, from);

            const z = inside(b, to);

            if (a === z) return false;

            const { blocks } = b.barrier;

            return blocks === 'both' || (blocks === 'enter' ? z : a);
        });
}

export function barrierBlocks(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    mover: BattleParticipant,
    from: GridPoint,
    to: GridPoint,
    rules?: Ruleset
): boolean {
    return barrierStepper(map, participants, mover, rules)?.(from, to) ?? false;
}
