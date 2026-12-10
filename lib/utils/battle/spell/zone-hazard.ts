import { formulaContext } from '@/lib/utils/abilities/engine/core/flat';
import { evaluateFormula } from '@/lib/utils/battle/common/formula-evaluator';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import {
    cellKey,
    cellLine,
    closestCell,
    inBounds,
    parseCellKey,
} from '@/lib/utils/battle/grid/geometry';
import { occupiedBy } from '@/lib/utils/battle/grid/occupancy';
import { cellsOf, isOnMap } from '@/lib/utils/battle/grid/occupancy';
import { ringCells } from '@/lib/utils/battle/grid/ring';
import { applyTerrain } from '@/lib/utils/battle/grid/terrain';
import {
    paintSegments,
    sliceSegments,
} from '@/lib/utils/battle/grid/wall-segments';
import { resolveTargeting } from '@/lib/utils/battle/spell/targeting/values';
import { zoneFlagsOf } from '@/lib/utils/battle/spell/zone-flags';
import { upcastTrigger } from '@/lib/utils/battle/spell/zone-upcast';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { expandDice } from '@/lib/utils/common/dice';
import type {
    CreateTerrainEffect,
    SpellZone,
} from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    GridPoint,
    SpellZoneRuntime,
    TerrainCell,
    TerrainDamage,
} from '@/types/battle-grid';

interface ZoneHazardInput {
    map: BattleMapConfig | null | undefined;
    spell: CastableSpell;
    cells: string[] | undefined;
    round: number;
    spellDamage?: TerrainDamage;
    concentrationOf?: TerrainDamage['concentrationOf'];
    casterId?: string;
    caster?: BattleParticipant;
    dc?: number;
    dice?: string;
    centre?: GridPoint;
    castKey?: string;
    castLevel?: number;
}

const outranked = (
    old: TerrainCell | undefined,
    light: TerrainCell['light'],
    tier: number
): boolean =>
    ((old?.light === 'bright' && light === 'darkness') ||
        (old?.light === 'darkness' && light === 'bright')) &&
    (old.lightTier ?? 0) > tier;

const withZone = (
    map: BattleMapConfig,
    id: string,
    zone: SpellZoneRuntime
): BattleMapConfig => ({
    ...map,
    spellZones: { ...map.spellZones, [id]: zone },
});

const hasExtendedFields = (zone: SpellZone): boolean =>
    !!(
        zone.onTurnEnd ||
        zone.onRound ||
        zone.onMove ||
        zone.move ||
        zone.barrier ||
        zone.blocksMissiles ||
        zone.blocksTeleport ||
        zone.blocksSpells ||
        Object.keys(zoneFlagsOf(zone)).length > 0
    );

export const zoneHasRuntime = (zone: SpellZone): boolean =>
    !!(zone.onEnter || zone.onTurnStart || zone.onExit) ||
    hasExtendedFields(zone);

interface RegisterZoneInput {
    zone: SpellZone;
    casterId: string;
    spell: CastableSpell;
    dc?: number;
    dice?: string;
    centre?: GridPoint;
    cells: string[];
    round: number;
    untilRound?: number;
    concentrationOf?: TerrainDamage['concentrationOf'];
    castLevel?: number;
}

export function registerZone({
    zone,
    casterId,
    spell,
    dc,
    dice,
    centre,
    cells,
    round,
    untilRound,
    concentrationOf,
    castLevel,
}: RegisterZoneInput): SpellZoneRuntime {
    const steps = Math.max(0, (castLevel ?? spell.level) - spell.level);

    const up = <T extends NonNullable<SpellZone['onEnter']>>(t: T) =>
        upcastTrigger(t, steps);

    return {
        casterId,
        spellId: spell.id,
        spellName: spell.name,
        dc,
        side: zone.side ?? 'enemies',
        ...(dice && { dice }),
        ...(centre && { centre }),
        triggers: {
            ...(zone.onEnter && { onEnter: up(zone.onEnter) }),
            ...(zone.onTurnStart && { onTurnStart: up(zone.onTurnStart) }),
            ...(zone.onExit && { onExit: up(zone.onExit) }),
        },
        ...(untilRound !== undefined && { untilRound }),
        ...(concentrationOf && { concentrationOf }),
        ...(centre &&
            hasExtendedFields(zone) && {
                offsets: cells.map((k) => {
                    const c = parseCellKey(k);

                    return { x: c.x - centre.x, y: c.y - centre.y };
                }),
                castRound: round,
            }),
        ...(zone.move && { move: zone.move }),
        ...(zone.onTurnEnd && { onTurnEnd: up(zone.onTurnEnd) }),
        ...(zone.onRound && {
            onRound: zone.onRound.map((t) => upcastTrigger(t, steps) ?? t),
        }),
        ...(zone.onMove && { onMove: up(zone.onMove) }),
        ...(zone.barrier && { barrier: zone.barrier }),
        ...(zone.blocksMissiles && { blocksMissiles: zone.blocksMissiles }),
        ...(zone.blocksTeleport && { blocksTeleport: zone.blocksTeleport }),
        ...(zone.blocksSpells && { blocksSpells: zone.blocksSpells }),
        ...zoneFlagsOf(zone),
    };
}

export const zoneIdOf = (
    casterId: string | undefined,
    spell: CastableSpell,
    round: number,
    castKey?: string
) => `${castKey ?? `${casterId ?? 'dm'}:${spell.id}`}@${round}`;

export function spellZoneHazard({
    map,
    spell,
    cells,
    round,
    spellDamage,
    concentrationOf,
    casterId,
    caster,
    dc,
    dice,
    centre,
    castKey,
    castLevel,
}: ZoneHazardInput): BattleMapConfig | null {
    const { targeting } = spell.definition;

    const resolved =
        targeting.kind === 'template'
            ? resolveTargeting(targeting, caster)
            : undefined;

    const zone = resolved?.kind === 'template' ? resolved.zone : undefined;

    if (!zone || !map) return null;

    const lightTier = castLevel ?? spell.level;

    const zoneCells = cells?.filter(
        (k) =>
            !(
                map.terrain?.[k]?.kind === 'hazard' &&
                map.terrain[k].untilRound === undefined
            ) && !outranked(map.terrain?.[k], zone.light, lightTier)
    );

    if (!zoneCells?.length) return null;

    const untilRound =
        zone.rounds === undefined ? undefined : round + zone.rounds - 1;

    const zoneId = zoneIdOf(casterId, spell, round, castKey);

    const hasTriggers = !!(zone.onEnter || zone.onTurnStart || zone.onExit);

    const registers = !!casterId && (zoneHasRuntime(zone) || !!concentrationOf);

    const painted = applyTerrain(map, zoneCells, {
        kind: 'hazard',
        label: zone.label ?? spell.name,
        ...(untilRound !== undefined && { untilRound }),
        ...((registers || !spellDamage) && { zoneId }),
        ...(zone.terrain?.includes('difficult') && {
            difficult: true as const,
        }),
        ...(zone.terrain?.includes('obscured') && { obscured: true as const }),
        ...(zone.light && { light: zone.light, lightTier }),
        ...(zone.terrain?.includes('blocksSight') && {
            blocksSight: true as const,
        }),
        ...(spellDamage &&
            !hasTriggers && {
                damage: {
                    ...spellDamage,
                    spellId: spell.id,
                    ...(casterId && { casterId }),
                    ...(concentrationOf && { concentrationOf }),
                },
            }),
    });

    if (!registers || !casterId) return painted;

    return withZone(
        painted,
        zoneId,
        registerZone({
            zone,
            casterId,
            spell,
            dc,
            dice,
            centre,
            cells: zoneCells,
            round,
            untilRound,
            concentrationOf,
            castLevel,
        })
    );
}

interface TerrainEffectInput {
    map: BattleMapConfig | null | undefined;
    effects: CreateTerrainEffect[];
    spell: CastableSpell;
    caster: BattleParticipant;
    participants: BattleParticipant[];
    targetIds: string[];
    cells: string[] | undefined;
    round: number;
    concentrationOf?: TerrainDamage['concentrationOf'];
    dc?: number;
    cellFeet?: number;
    castLevel?: number;
}

function createTerrainCells(
    effect: CreateTerrainEffect,
    input: TerrainEffectInput & { map: BattleMapConfig }
): string[] {
    const { map, caster, participants, targetIds, cells } = input;

    if (effect.shape === 'cell') return (cells ?? []).slice(0, effect.cells);

    const target = participants.find((p) => p.basicInfo.id === targetIds[0]);

    if (effect.shape === 'ring' || effect.shape === 'dome') {
        const first = cells?.[0];

        const centre = first
            ? parseCellKey(first)
            : target && isOnMap(target)
              ? cellsOf(target, gridOf(map))[0]
              : undefined;

        if (!centre) return [];

        const radius = Math.round(
            (effect.radiusFeet ?? 0) / (input.cellFeet ?? 5)
        );

        return ringCells(centre, radius, gridOf(map))
            .filter((c) => inBounds(map, c))
            .map(cellKey);
    }

    if (!target || !isOnMap(caster) || !isOnMap(target)) return [];

    const grid = gridOf(map);

    const from = cellsOf(caster, grid);

    const to = cellsOf(target, grid);

    const start = closestCell(from, to, grid);

    const own = new Set([...from, ...to].map(cellKey));

    return cellLine(start, closestCell(to, [start], grid), grid)
        .filter((c) => !own.has(cellKey(c)) && inBounds(map, c))
        .map(cellKey)
        .slice(0, effect.cells);
}

function terrainFlags(effect: CreateTerrainEffect): Partial<TerrainCell> {
    const opaque =
        effect.blocksSight ??
        (effect.terrain === 'wall' || effect.shape === 'dome');

    return {
        ...(opaque && { blocksSight: true as const }),
        ...(effect.blocksSight === false &&
            effect.terrain === 'wall' && {
                seeThrough: true as const,
            }),
        ...(effect.terrain === 'difficult' &&
            (effect.blocksFire || effect.cover) && {
                difficult: true as const,
            }),
        ...(effect.blocksFire && { blocksFire: true as const }),
        ...(effect.cover && { cover: effect.cover }),
    };
}

export function spellTerrainEffects(
    input: TerrainEffectInput
): BattleMapConfig | null {
    const {
        map,
        effects,
        spell,
        caster,
        participants,
        round,
        concentrationOf,
        dc,
        castLevel,
    } = input;

    if (!map || effects.length === 0) return null;

    let next = map;

    let changed = false;

    const taken = occupiedBy(participants, () => true, gridOf(map));

    effects.forEach((effect, i) => {
        const keys = createTerrainCells(effect, { ...input, map }).filter(
            (k) =>
                !(effect.terrain === 'wall' && taken.has(k)) &&
                !(next.blocked ?? []).includes(k) &&
                inBounds(next, parseCellKey(k))
        );

        if (keys.length === 0) return;

        const zoneId = zoneIdOf(
            caster.basicInfo.id,
            spell,
            round,
            `${spell.id}#${i}`
        );

        const cell: TerrainCell = {
            kind:
                effect.terrain === 'difficult' &&
                (effect.blocksFire || effect.cover)
                    ? 'hazard'
                    : effect.terrain,
            label: spell.name,
            untilRound: round + effect.rounds - 1,
            ...(concentrationOf && { zoneId }),
            ...terrainFlags(effect),
        };

        const zoned = keys.filter((k) => next.terrain?.[k]?.zoneId);

        next = applyTerrain(
            next,
            keys.filter((k) => !zoned.includes(k)),
            cell
        );

        // cells already owned by a zone keep its id and flags so its triggers survive the overlay
        for (const k of zoned)
            next = applyTerrain(next, [k], {
                ...next.terrain?.[k],
                ...cell,
                zoneId: next.terrain?.[k]?.zoneId,
            });

        changed = true;

        if (effect.segment) {
            const seg = effect.segment;

            const hp = Math.max(
                1,
                Math.floor(
                    evaluateFormula(
                        expandDice(seg.hp.formula, 'average'),
                        formulaContext(caster)
                    )
                )
            );

            next = paintSegments(
                next,
                sliceSegments(
                    keys,
                    Math.round(seg.feet / (input.cellFeet ?? 5)),
                    {
                        ac: seg.ac,
                        hp,
                        maxHp: hp,
                        mods: {
                            ...(seg.vulnerable && {
                                vulnerable: seg.vulnerable,
                            }),
                            ...(seg.resistant && { resistant: seg.resistant }),
                            ...(seg.immune && { immune: seg.immune }),
                        },
                        ...(concentrationOf && { zoneId }),
                        ...(concentrationOf && seg.remnant && { remnant: true as const }),
                        ...(cell.untilRound !== undefined && {
                            untilRound: cell.untilRound,
                        }),
                    },
                    zoneId
                )
            );
        }

        const remnant = effect.segment?.remnant;

        const steps = Math.max(0, (castLevel ?? spell.level) - spell.level);

        const remnantTrigger = upcastTrigger(remnant, steps);

        const remnantTriggers = remnantTrigger ? { onEnter: remnantTrigger } : {};

        if (concentrationOf)
            next = withZone(next, zoneId, {
                casterId: caster.basicInfo.id,
                spellId: spell.id,
                spellName: spell.name,
                dc,
                side: remnant ? 'all' : 'enemies',
                triggers: remnantTriggers,
                untilRound: cell.untilRound as number,
                concentrationOf,
            });
    });

    return changed ? next : null;
}
