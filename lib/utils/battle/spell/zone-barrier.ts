import { cellKey, footprint, gridOf } from '@/lib/utils/battle/grid/geometry';
import { canStand, footprintSizeOf } from '@/lib/utils/battle/grid/occupancy';
import { creatureTypeIn, creatureTypeOf } from '@/lib/utils/battle/participant/creature-type';
import type { Rng } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    GridPoint,
    SpellZoneRuntime,
} from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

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
        creatureTypeIn([tag], creatureTypeOf(p)) ||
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
        casterSide:
            participants.find((p) => p.basicInfo.id === z.casterId)?.basicInfo
                .side ?? z.casterSide,
    }));
}

export type BarrierStep = (from: GridPoint, to: GridPoint) => boolean;

type Crossing = (b: ActiveBarrier, from: GridPoint, to: GridPoint) => boolean;

function crossingOf(
    map: BattleMapConfig,
    mover: BattleParticipant
): Crossing {
    const grid = gridOf(map);

    const size = footprintSizeOf(mover, grid);

    return (b, from, to) => {
        const inside = (at: GridPoint) =>
            footprint(at, size, grid).some((c) => b.cells.has(cellKey(c)));

        const a = inside(from);

        const z = inside(to);

        if (a === z) return false;

        const { blocks } = b.barrier;

        return blocks === 'both' || (blocks === 'enter' ? z : a);
    };
}

/** A tested barrier is a roll, not a wall, for a mover the system can test and no tag exempts */
function isTested(
    b: ActiveBarrier,
    mover: BattleParticipant,
    rules: Ruleset | undefined
): boolean {
    const { test } = b.barrier;

    if (!test || !rules) return false;

    if (!ruleSystemOf(rules).magic.tested?.resistTest) return false;

    return !test.exceptTags?.some((t) => hasTag(mover, t, rules));
}

export function barrierStepper(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    mover: BattleParticipant,
    rules?: Ruleset
): BarrierStep | null {
    const active = activeBarriers(map, participants).filter(
        (b) => appliesTo(b, mover, rules) && !isTested(b, mover, rules)
    );

    if (active.length === 0) return null;

    const crosses = crossingOf(map, mover);

    return (from, to) => active.some((b) => crosses(b, from, to));
}

/** Rolls the crossing test of every tested barrier the walked path enters or leaves; a failure stops the mover on the last standable cell before the line (else the start cell), `walked` = path cells completed (movement stays spent) */
export function barrierCrossingTest(args: {
    map: BattleMapConfig;
    participants: BattleParticipant[];
    mover: BattleParticipant;
    start: GridPoint | null;
    path: GridPoint[];
    rules: Ruleset;
    rng: Rng;
}): { participants: BattleParticipant[]; lines: LogLine[]; walked?: number } {
    const { map, participants, mover, start, path, rules, rng } = args;

    const resist = ruleSystemOf(rules).magic.tested?.resistTest;

    const lines: LogLine[] = [];

    const unchanged = { participants, lines };

    if (!resist || !start || path.length === 0) return unchanged;

    const tested = activeBarriers(map, participants).filter(
        (b) => appliesTo(b, mover, rules) && isTested(b, mover, rules)
    );

    const crosses = crossingOf(map, mover);

    const steps = path.map((to, i) => [i === 0 ? start : path[i - 1], to]);

    for (const b of tested) {
        const { test } = b.barrier;

        if (!test) continue;

        for (const [at, [from, to]] of steps.entries()) {
            if (!crosses(b, from, to)) continue;

            const r = resist({
                target: mover,
                caster: mover,
                participants,
                test: test.test,
                difficulty: test.difficulty,
                castSl: 0,
                rules,
                map,
                rng,
            });

            lines.push(...r.lines);

            if (!r.passed) {
                const standable = path
                    .slice(0, at)
                    .findLastIndex((c) => canStand(map, participants, mover, c));

                const stop = standable >= 0 ? path[standable] : start;

                return {
                    lines,
                    walked: standable + 1,
                    participants: participants.map((p) =>
                        p.basicInfo.id === mover.basicInfo.id
                            ? {
                                  ...p,
                                  battleData: { ...p.battleData, position: stop },
                              }
                            : p
                    ),
                };
            }
        }
    }

    return unchanged;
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
