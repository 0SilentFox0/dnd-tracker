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
    /** The map holds no more of these. */
    onLimit(kind: 'lights' | 'doors'): void;
}

function update(api: TerrainEditorApi, next: TerrainBattle) {
    if (next !== api.scene.battle) api.updateScene({ battle: next });
}

/** Edits along a held stroke; from press to release they are one undo step. */
function createBattleStroke() {
    let before: TerrainBattle | null = null;

    return {
        start(battle: TerrainBattle) {
            before = battle;
        },
        draw(api: TerrainEditorApi, next: TerrainBattle) {
            if (before && next !== api.scene.battle) api.updateScene({ battle: next }, { undoable: false });
        },
        end(api: TerrainEditorApi) {
            const { battle } = api.scene;

            if (before && battle && battle !== before) api.updateScene({ battle }, { before: { battle: before } });

            before = null;
        },
    };
}

export function battleTools({ grid, override, newId, onLimit }: BattleToolContext): TerrainToolDef[] {
    let wallMode: 'add' | 'remove' | null = null;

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

            if (phase === 'up' || !battle || !g) {
                wallMode = null;

                return stroke.end(api);
            }

            if (phase === 'down') stroke.start(battle);

            const key = edgeAtPoint(g, point);

            if (!key) return;

            wallMode ??= key in battle.walls ? 'remove' : 'add';
            stroke.draw(api, withWall(battle, key, wallMode));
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

            if (phase === 'down') stroke.start(battle);

            const at = cellAtPoint(g, point);

            if (at) stroke.draw(api, withCellOverride(battle, at, override.value));
        },
    };

    return [wall, door, light, cell];
}
