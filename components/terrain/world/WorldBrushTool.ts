import { Brush } from 'lucide-react';

import { worldSlot } from '@/lib/constants/terrain/world-channels';
import type { MaskEdit, TerrainEditorApi, TerrainPoint, TerrainToolDef, WorldBrushState } from '@/lib/hooks/terrain';
import { worldBrushTarget, worldDab, worldStrokeDabs } from '@/lib/utils/terrain/world/brush';

export function createWorldBrushTool(state: { readonly current: WorldBrushState }): TerrainToolDef {
    let edit: MaskEdit | null = null;

    let last: TerrainPoint | null = null;

    const stroke = (api: TerrainEditorApi, from: TerrainPoint, to: TerrainPoint, first: boolean) => {
        if (!edit) return;

        const { brush, erase, size, density } = state.current;

        const target = worldBrushTarget(brush, erase);

        const slot = worldSlot(target.channel);

        const scale = api.maskSet.w / api.scene.size.w;

        const r = size * scale;

        const a = { x: from.x * scale, y: from.y * scale };

        const b = { x: to.x * scale, y: to.y * scale };

        const dabs = first ? [{ x: b.x, y: b.y, r }] : worldStrokeDabs(a, b, r);

        const paint = { white: target.white, alpha: target.alpha(density) };

        const pad = Math.ceil(r) + 1;

        edit.write(
            {
                x0: Math.floor(Math.min(a.x, b.x)) - pad,
                y0: Math.floor(Math.min(a.y, b.y)) - pad,
                x1: Math.ceil(Math.max(a.x, b.x)) + pad + 1,
                y1: Math.ceil(Math.max(a.y, b.y)) + pad + 1,
            },
            (set) => {
                for (const dab of dabs) worldDab(set, slot, dab, paint);
            },
            [slot.mask]
        );
    };

    return {
        id: 'world-brush',
        icon: Brush,
        hotkey: 'B',
        labelKey: 'world.brush.tool',
        cursor: () => ({ size: state.current.size, dashed: state.current.erase }),
        onPointer(phase, point, api) {
            if (phase === 'down') {
                edit = api.beginMaskEdit();
                last = point;
                stroke(api, point, point, true);

                return;
            }

            if (phase === 'move') {
                if (last) stroke(api, last, point, false);

                last = point;

                return;
            }

            edit?.commit();
            edit = null;
            last = null;
        },
    };
}
