import {
    circleCells,
    coneCells,
    crossCells,
    cubeCells,
    emanationCells,
    exactCircleCells,
    rayCells,
} from './template-shapes';

import { isTargetable } from '@/lib/utils/abilities/engine/core/participants';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import {
    cellKey,
    closestCell,
    footprintDistance,
    gridOf,
    isPlayable,
    parseCellKey,
} from '@/lib/utils/battle/grid/geometry';
import { hexCenter } from '@/lib/utils/battle/grid/hex';
import { cellsConnected, wallsOf } from '@/lib/utils/battle/grid/obstacles/edges';
import { cellsOf, isOnMap } from '@/lib/utils/battle/grid/occupancy';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    GridKind,
    GridPoint,
    SpellTemplate,
} from '@/types/battle/grid';

export function feetToCells(feet: number, rules: Ruleset): number {
    return Math.max(1, Math.floor(feet / cellFeetOf(rules)));
}

export function areaRadiusCells(feet: number): number {
    return Math.max(1, Math.floor(feet / 10));
}

export function apexOf(
    origin: GridPoint[],
    aim: GridPoint,
    grid: GridKind
): GridPoint {
    return closestCell(origin, [aim], grid);
}

export function templateCells(
    map: BattleMapConfig,
    template: SpellTemplate,
    origin: GridPoint[],
    aim: GridPoint,
    rules: Ruleset
): string[] {
    const grid = gridOf(map);

    const r = feetToCells(template.size, rules);

    const cellFeet = cellFeetOf(rules);

    const own = new Set(origin.map(cellKey));

    let raw: GridPoint[];

    if (template.shape === 'circle')
        raw = (
            template.exact
                ? exactCircleCells(Math.round(template.size / cellFeet), aim, grid)
                : circleCells(areaRadiusCells(template.size), aim, grid)
        ).filter((c) => !template.hollow || cellKey(c) !== cellKey(aim));
    else if (template.shape === 'emanation')
        raw = emanationCells(
            Math.round(template.size / cellFeet),
            origin,
            grid
        ).filter((c) => !own.has(cellKey(c)));
    else if (template.shape === 'cube') raw = cubeCells(r, aim, grid);
    else if (template.shape === 'cross') raw = crossCells(r, aim, grid);
    else if (origin.length === 0) raw = [];
    else {
        const apex = apexOf(origin, aim, grid);

        raw =
            template.shape === 'cone'
                ? coneCells(r, apex, aim, grid)
                : rayCells(map, apex, aim, { maxCells: r });

        raw = raw.filter((c) => !own.has(cellKey(c)));
    }

    const playable = raw.filter((c) => isPlayable(map, c));

    const sources =
        template.shape === 'emanation'
            ? origin
            : [aimSource(template, origin, aim, grid)];

    const visible = wallsOf(map).size
        ? playable.filter(
              (c) =>
                  template.shape === 'line' ||
                  cellsConnected(map, 'fire', sources, [c])
          )
        : playable;

    return [...new Set(visible.map(cellKey))];
}

function aimSource(
    template: SpellTemplate,
    origin: GridPoint[],
    aim: GridPoint,
    grid: GridKind
): GridPoint {
    if (template.shape === 'cone' && origin.length)
        return apexOf(origin, aim, grid);

    return aim;
}

export function participantsInCells(
    participants: BattleParticipant[],
    cells: string[],
    from: GridPoint,
    grid: GridKind,
    accepts: (p: BattleParticipant) => boolean = isTargetable
): BattleParticipant[] {
    const set = new Set(cells);

    return participants
        .filter(
            (p) =>
                accepts(p) &&
                isOnMap(p) &&
                cellsOf(p, grid).some((c) => set.has(cellKey(c)))
        )
        .map((p, i) => ({
            p,
            i,
            d: footprintDistance([from], cellsOf(p, grid), grid),
        }))
        .sort((a, b) => a.d - b.d || a.i - b.i)
        .map((x) => x.p);
}

export const isCenteredTemplate = (t: SpellTemplate) =>
    t.shape === 'circle' || t.shape === 'cube' || t.shape === 'cross';

export function areaCentre(
    cells: string[],
    grid: GridKind
): GridPoint | undefined {
    const points = cells.map(parseCellKey);

    if (points.length === 0) return undefined;

    if (grid === 'hex') return hexAreaCentre(points);

    const cx = points.reduce((sum, p) => sum + p.x, 0) / points.length;

    const cy = points.reduce((sum, p) => sum + p.y, 0) / points.length;

    return points.reduce((best, p) =>
        Math.hypot(p.x - cx, p.y - cy) < Math.hypot(best.x - cx, best.y - cy)
            ? p
            : best
    );
}

function hexAreaCentre(points: GridPoint[]): GridPoint {
    const centres = points.map(hexCenter);

    const cx = centres.reduce((sum, p) => sum + p.x, 0) / points.length;

    const cy = centres.reduce((sum, p) => sum + p.y, 0) / points.length;

    const dist = (i: number) =>
        Math.hypot(centres[i].x - cx, centres[i].y - cy);

    let best = 0;

    for (let i = 1; i < points.length; i++) if (dist(i) < dist(best)) best = i;

    return points[best];
}

export function templateCentre(
    template: SpellTemplate,
    aim: GridPoint,
    cells: string[],
    grid: GridKind
): GridPoint | undefined {
    return isCenteredTemplate(template) ? aim : areaCentre(cells, grid);
}

export function templateAimAllowed(
    origin: GridPoint[],
    template: SpellTemplate,
    aim: GridPoint,
    rangeFeet: number | undefined,
    rules: Ruleset,
    grid: GridKind
): boolean {
    return (
        !isCenteredTemplate(template) ||
        aimInRange(origin, aim, rangeFeet, rules, grid)
    );
}

export function templateArea(
    map: BattleMapConfig,
    participants: BattleParticipant[],
    caster: BattleParticipant,
    template: SpellTemplate,
    aim: GridPoint,
    rules: Ruleset,
    accepts?: (p: BattleParticipant) => boolean
): { cells: string[]; targets: BattleParticipant[] } {
    const grid = gridOf(map);

    const origin = cellsOf(caster, grid);

    const cells = templateCells(map, template, origin, aim, rules);

    return {
        cells,
        targets: participantsInCells(
            participants,
            cells,
            isCenteredTemplate(template) || origin.length === 0
                ? aim
                : apexOf(origin, aim, grid),
            grid,
            accepts
        ),
    };
}

export function aimInRange(
    origin: GridPoint[],
    aim: GridPoint,
    rangeFeet: number | undefined,
    rules: Ruleset,
    grid: GridKind
): boolean {
    if (rangeFeet === undefined) return true;

    return footprintDistance(origin, [aim], grid) <= feetToCells(rangeFeet, rules);
}
