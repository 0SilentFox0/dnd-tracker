import { BrickWall, DoorOpen, Lightbulb, MousePointerClick } from 'lucide-react';

import type { TerrainEditorApi, TerrainPoint, TerrainToolDef } from '@/lib/hooks/terrain';
import {
    cellAtPoint,
    type CellOverride,
    cellsOnWay,
    edgeAtPoint,
    geometryOf,
    wallPathOn,
    withCellOverrides,
    withDoorToggled,
    withLightToggled,
    withWalls,
} from '@/lib/utils/terrain/battle-edit';
import type { GridKind } from '@/types/battle/grid';
import type { TerrainBattle } from '@/types/maps/terrain';

export interface BattleToolContext {
    grid: GridKind;
    override: { value: CellOverride | null };
    newId: () => string;
    /** The map holds no more of these. */
    onLimit(kind: 'lights' | 'doors'): void;
}

function update(api: TerrainEditorApi, next: TerrainBattle) {
    if (next !== api.scene.battle) api.updateScene({ battle: next });
}

/** Edits along a held stroke; from press to release they are one undo step. */
function createBattleStroke() {
    let held: { before: TerrainBattle; last: TerrainPoint } | null = null;

    return {
        /** The battle before the stroke and the point it comes from; null when the pointer is not held. */
        at(phase: 'down' | 'move', battle: TerrainBattle, point: TerrainPoint) {
            const from = phase === 'down' ? point : held?.last;

            if (!from) return null;

            held = { before: phase === 'down' ? battle : (held?.before ?? battle), last: point };

            return { before: held.before, from };
        },
        draw(api: TerrainEditorApi, next: TerrainBattle) {
            if (next !== api.scene.battle) api.updateScene({ battle: next }, { undoable: false });
        },
        end(api: TerrainEditorApi) {
            const { battle } = api.scene;

            if (held && battle && battle !== held.before) api.updateScene({ battle }, { before: { battle: held.before } });

            held = null;
        },
    };
}

export function battleTools({ grid, override, newId, onLimit }: BattleToolContext): TerrainToolDef[] {
    let wallPath: string[] = [];

    const stroke = createBattleStroke();

    const wall: TerrainToolDef = {
        id: 'battle-wall',
        icon: BrickWall,
        hotkey: 'W',
        group: 'lines',
        labelKey: 'battle.tools.wall',
        onPointer(phase, point, api) {
            const { battle } = api.scene;

            const g = geometryOf(api.scene, grid);

            if (phase === 'up' || !battle || !g) return stroke.end(api);

            if (phase === 'down') wallPath = [];

            const held = stroke.at(phase, battle, point);

            if (!held) return;

            wallPath = wallPathOn(g, wallPath, held.from, point);

            if (wallPath.length === 0) return;

            // from the battle before the stroke: a side wall picked at a corner leaves the path again
            stroke.draw(api, withWalls(held.before, wallPath, wallPath[0] in held.before.walls ? 'remove' : 'add'));
        },
    };

    const door: TerrainToolDef = {
        id: 'battle-door',
        icon: DoorOpen,
        hotkey: 'D',
        group: 'lines',
        labelKey: 'battle.tools.door',
        onPointer(phase, point, api) {
            const g = geometryOf(api.scene, grid);

            const { battle } = api.scene;

            const key = phase === 'down' && g ? edgeAtPoint(g, point) : null;

            if (!key || !battle || !(key in battle.walls)) return;

            const next = withDoorToggled(battle, key);

            if (next === battle) onLimit('doors');
            else update(api, next);
        },
    };

    const light: TerrainToolDef = {
        id: 'battle-light',
        icon: Lightbulb,
        hotkey: 'L',
        group: 'atmosphere',
        labelKey: 'battle.tools.light',
        onPointer(phase, point, api) {
            const g = geometryOf(api.scene, grid);

            const { battle } = api.scene;

            const cell = phase === 'down' && g ? cellAtPoint(g, point) : null;

            if (!cell || !g || !battle) return;

            const next = withLightToggled(battle, g, cell, newId());

            if (next === battle) onLimit('lights');
            else update(api, next);
        },
    };

    const cell: TerrainToolDef = {
        id: 'battle-cell',
        icon: MousePointerClick,
        hotkey: 'O',
        group: 'terrain',
        labelKey: 'battle.tools.cell',
        onPointer(phase, point, api) {
            const g = geometryOf(api.scene, grid);

            const { battle } = api.scene;

            if (phase === 'up' || !battle || !g) return stroke.end(api);

            const held = stroke.at(phase, battle, point);

            if (held) stroke.draw(api, withCellOverrides(battle, cellsOnWay(g, held.from, point), override.value));
        },
    };

    return [wall, door, light, cell];
}
