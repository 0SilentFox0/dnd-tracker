import { Snowflake } from 'lucide-react';

import type { MaskEdit, TerrainEditorApi, TerrainToolDef } from '@/lib/hooks/terrain';
import type { TerrainFx } from '@/types/terrain';

const RADIUS = 12;

// fx channels are allocated from the last slot (15) downwards, away from material slots.
function ensureFx(
    api: TerrainEditorApi,
    kind: TerrainFx['kind']
): { entry: TerrainFx; added: TerrainFx[] | null } | null {
    const fx = api.scene.fx;

    const existing = fx.find((f) => f.kind === kind);

    if (existing) return { entry: existing, added: null };

    const slot = Math.min(16, ...fx.map((f) => f.mask * 4 + f.channel)) - 1;

    if (slot < api.scene.materials.length) return null;

    const entry: TerrainFx = { kind, mask: slot >> 2, channel: slot & 3 };

    return { entry, added: [...fx, entry] };
}

export function createFxTool(kind: TerrainFx['kind'] = 'blizzard'): TerrainToolDef {
    let edit: MaskEdit | null = null;

    const dab = (api: TerrainEditorApi, x: number, y: number) => {
        const found = ensureFx(api, kind);

        if (!found || !edit) return;

        if (found.added) api.updateScene({ fx: found.added }, { undoable: false });

        const { mask, channel } = found.entry;

        const scale = api.maskSet.w / api.scene.size.w;

        const cx = x * scale;

        const cy = y * scale;

        const r = RADIUS * scale;

        edit.write(
            { x0: Math.floor(cx - r), y0: Math.floor(cy - r), x1: Math.ceil(cx + r) + 1, y1: Math.ceil(cy + r) + 1 },
            (set) => {
                const data = set.data[mask];

                if (!data) return;

                for (let py = Math.max(0, Math.floor(cy - r)); py < Math.min(set.h, Math.ceil(cy + r) + 1); py++) {
                    for (let px = Math.max(0, Math.floor(cx - r)); px < Math.min(set.w, Math.ceil(cx + r) + 1); px++) {
                        if (Math.hypot(px - cx, py - cy) <= r) data[(py * set.w + px) * 4 + channel] = 255;
                    }
                }
            },
            [mask]
        );
    };

    return {
        id: 'fx',
        icon: Snowflake,
        hotkey: 'F',
        labelKey: 'world.tools.fx',
        onPointer(phase, point, api) {
            if (phase === 'down') edit = api.beginMaskEdit();

            if (phase !== 'up') dab(api, point.x, point.y);
            else {
                edit?.commit();
                edit = null;
            }
        },
    };
}
