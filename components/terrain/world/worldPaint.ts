import { worldSlot } from '@/lib/constants/terrain/world-channels';
import type { MaskEdit, TerrainEditorApi, TerrainPoint, TerrainToolDef, WorldToolsState } from '@/lib/hooks/terrain';
import { paintWorldTargets, type WorldPaintTarget, worldStrokeDabs } from '@/lib/utils/terrain/world/brush';

type Icon = TerrainToolDef['icon'];

export interface WorldToolBase {
    id: string;
    icon: Icon;
    hotkey: string;
    labelKey: string;
    group: TerrainToolDef['group'];
    hintKey?: string;
    state: { readonly current: WorldToolsState };
}

/** One mask edit per stroke; every target is written with the same dabs. */
export function createStrokeWriter(state: { readonly current: WorldToolsState }) {
    let edit: MaskEdit | null = null;

    let last: TerrainPoint | null = null;

    const write = (
        api: TerrainEditorApi,
        from: TerrainPoint,
        to: TerrainPoint,
        first: boolean,
        targets: readonly WorldPaintTarget[]
    ) => {
        if (!edit || targets.length === 0) return;

        const scale = api.maskSet.w / api.scene.size.w;

        const ground = api.ground ?? ((q: TerrainPoint) => q);

        const r = state.current.size * scale;

        const gFrom = ground(from);

        const gTo = ground(to);

        const a = { x: gFrom.x * scale, y: gFrom.y * scale };

        const b = { x: gTo.x * scale, y: gTo.y * scale };

        const dabs = first ? [{ x: b.x, y: b.y, r }] : worldStrokeDabs(a, b, r);

        const pad = Math.ceil(r) + 1;

        edit.write(
            {
                x0: Math.floor(Math.min(a.x, b.x)) - pad,
                y0: Math.floor(Math.min(a.y, b.y)) - pad,
                x1: Math.ceil(Math.max(a.x, b.x)) + pad + 1,
                y1: Math.ceil(Math.max(a.y, b.y)) + pad + 1,
            },
            (set) => paintWorldTargets(set, targets, dabs),
            [...new Set(targets.map((t) => worldSlot(t.channel).mask))]
        );
    };

    return {
        down(api: TerrainEditorApi, p: TerrainPoint, targets: readonly WorldPaintTarget[]) {
            edit = api.beginMaskEdit();
            last = p;
            write(api, p, p, true, targets);
        },
        move(api: TerrainEditorApi, p: TerrainPoint, targets: readonly WorldPaintTarget[]) {
            if (last) write(api, last, p, false, targets);

            last = p;
        },
        up() {
            edit?.commit();
            edit = null;
            last = null;
        },
    };
}

export interface WorldPaintToolDef extends WorldToolBase {
    targets(s: WorldToolsState): WorldPaintTarget[];
    erasing?(s: WorldToolsState): boolean;
    /** State patch applied for a stroke started with Alt held (flips paint/erase). */
    altState?(s: WorldToolsState): WorldToolsState;
}

export function createWorldPaintTool(def: WorldPaintToolDef): TerrainToolDef {
    const writer = createStrokeWriter(def.state);

    let stroke: WorldToolsState | null = null;

    const current = () => stroke ?? def.state.current;

    return {
        id: def.id,
        icon: def.icon,
        hotkey: def.hotkey,
        labelKey: def.labelKey,
        group: def.group,
        hintKey: def.hintKey,
        cursor: () => ({ size: def.state.current.size, dashed: def.erasing?.(def.state.current) ?? false }),
        onPointer(phase, point, api) {
            if (phase === 'down') {
                stroke = point.alt && def.altState ? def.altState(def.state.current) : null;
                writer.down(api, point, def.targets(current()));
            } else if (phase === 'move') writer.move(api, point, def.targets(current()));
            else {
                writer.up();
                stroke = null;
            }
        },
    };
}
