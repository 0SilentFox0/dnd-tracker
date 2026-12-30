import { formulaContext } from '@/lib/utils/abilities/engine/core/formula/flat';
import { evaluateFormula } from '@/lib/utils/battle/common/formula-evaluator';
import { ringCells } from '@/lib/utils/battle/grid/areas/ring';
import {
    cellKey,
    cellLine,
    closestCell,
    gridOf,
    inBounds,
    parseCellKey,
} from '@/lib/utils/battle/grid/geometry';
import { applyTerrain } from '@/lib/utils/battle/grid/obstacles/terrain';
import {
    paintSegments,
    sliceSegments,
} from '@/lib/utils/battle/grid/obstacles/wall-segments';
import {
    cellsOf,
    isOnMap,
    occupiedBy,
} from '@/lib/utils/battle/grid/occupancy';
import {
    withZone,
    zoneIdOf,
    type ZoneKey,
} from '@/lib/utils/battle/spell/zones/hazard';
import { upcastTrigger } from '@/lib/utils/battle/spell/zones/upcast';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { expandDice } from '@/lib/utils/common/dice';
import type { CreateTerrainEffect } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    TerrainCell,
    TerrainDamage,
} from '@/types/battle/grid';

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
    cellFeet: number;
    castLevel?: number;
    zoneKey: ZoneKey;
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

        const radius = Math.round((effect.radiusFeet ?? 0) / input.cellFeet);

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

function paintEffectSegments(
    map: BattleMapConfig,
    args: {
        seg: NonNullable<CreateTerrainEffect['segment']>;
        keys: string[];
        caster: BattleParticipant;
        cellFeet: number;
        zoneId: string;
        concentrationZoneId: string | undefined;
        untilRound: number | undefined;
    }
): BattleMapConfig {
    const { seg, keys, caster, zoneId, concentrationZoneId, untilRound } = args;

    const hp = Math.max(
        1,
        Math.floor(
            evaluateFormula(
                expandDice(seg.hp.formula, 'average'),
                formulaContext(caster, undefined, seg.hp.formula)
            )
        )
    );

    return paintSegments(
        map,
        sliceSegments(
            keys,
            Math.round(seg.feet / args.cellFeet),
            {
                ac: seg.ac,
                hp,
                maxHp: hp,
                mods: {
                    ...(seg.vulnerable && { vulnerable: seg.vulnerable }),
                    ...(seg.resistant && { resistant: seg.resistant }),
                    ...(seg.immune && { immune: seg.immune }),
                },
                ...(concentrationZoneId && { zoneId: concentrationZoneId }),
                ...(concentrationZoneId &&
                    seg.remnant && { remnant: true as const }),
                ...(untilRound !== undefined && { untilRound }),
            },
            zoneId
        )
    );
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
            input.zoneKey,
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

        if (effect.segment)
            next = paintEffectSegments(next, {
                seg: effect.segment,
                keys,
                caster,
                cellFeet: input.cellFeet,
                concentrationZoneId: concentrationOf ? zoneId : undefined,
                zoneId,
                untilRound: cell.untilRound,
            });

        const remnant = effect.segment?.remnant;

        const steps = Math.max(0, (castLevel ?? spell.level) - spell.level);

        const remnantTrigger = upcastTrigger(remnant, steps);

        const remnantTriggers = remnantTrigger
            ? { onEnter: remnantTrigger }
            : {};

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
