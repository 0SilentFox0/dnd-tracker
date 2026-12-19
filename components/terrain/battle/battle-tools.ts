import { BrickWall, DoorOpen, Lightbulb, MousePointerClick } from 'lucide-react';

import type { TerrainEditorApi, TerrainToolDef } from '@/lib/hooks/terrain';
import {
    cellAtPoint,
    type CellOverride,
    edgeAtPoint,
    geometryOf,
    withCellOverride,
    withDoorToggled,
    withLightToggled,
    withWall,
} from '@/lib/utils/terrain/battle-edit';
import type { GridKind } from '@/types/battle-grid';
import type { TerrainBattle } from '@/types/terrain';

export interface BattleToolContext {
    grid: GridKind;
    override: { value: CellOverride | null };
    newId: () => string;
}

function update(api: TerrainEditorApi, next: TerrainBattle, undoable: boolean) {
    if (next !== api.scene.battle) api.updateScene({ battle: next }, { undoable });
}

export function battleTools({ grid, override, newId }: BattleToolContext): TerrainToolDef[] {
    let wallMode: 'add' | 'remove' | null = null;

    const wall: TerrainToolDef = {
        id: 'battle-wall',
        icon: BrickWall,
        hotkey: 'W',
        group: 'lines',
        labelKey: 'battle.tools.wall',
        onPointer(phase, point, api) {
            const { battle } = api.scene;

            const g = geometryOf(api.scene, grid);

            if (phase === 'up' || !battle || !g) {
                wallMode = null;

                return;
            }

            const key = edgeAtPoint(g, point);

            if (!key) return;

            if (phase === 'down') wallMode = key in battle.walls ? 'remove' : 'add';

            if (wallMode) update(api, withWall(battle, key, wallMode), phase === 'down');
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

            if (key && battle) update(api, withDoorToggled(battle, key), true);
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

            if (cell && g && battle) update(api, withLightToggled(battle, g, cell, newId()), true);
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

            const at = phase === 'down' && g ? cellAtPoint(g, point) : null;

            if (at && battle) update(api, withCellOverride(battle, at, override.value), true);
        },
    };

    return [wall, door, light, cell];
}
