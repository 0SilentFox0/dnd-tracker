import { Snowflake } from 'lucide-react';

import type { TerrainToolDef } from '@/lib/hooks/terrain';
import type { TerrainFx } from '@/types/terrain';

const RADIUS = 12;

// fx channels live after the material channels of the same mask set.
function ensureFx(
    fx: readonly TerrainFx[],
    kind: TerrainFx['kind'],
    materialCount: number,
    channels: number
): { list: TerrainFx[]; entry: TerrainFx } | null {
    const existing = fx.find((f) => f.kind === kind);

    if (existing) return { list: [...fx], entry: existing };

    const slot = Math.max(materialCount, ...fx.map((f) => f.mask * 4 + f.channel + 1));

    if (slot >= channels) return null;

    const entry: TerrainFx = { kind, mask: slot >> 2, channel: slot & 3 };

    return { list: [...fx, entry], entry };
}

export function createFxTool(kind: TerrainFx['kind'] = 'blizzard'): TerrainToolDef {
    return {
        id: 'fx',
        icon: Snowflake,
        hotkey: 'F',
        labelKey: 'world.tools.fx',
        onPointer(phase, point, api) {
            if (phase === 'up') return;

            const channels = api.maskSet.data.length * 4;

            const found = ensureFx(api.scene.fx, kind, api.scene.materials.length, channels);

            if (!found) return;

            const { entry, list } = found;

            const mask = api.maskSet.data[entry.mask];

            if (!mask) return;

            const scale = api.maskSet.w / api.scene.size.w;

            const cx = point.x * scale;

            const cy = point.y * scale;

            const r = RADIUS * scale;

            for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(api.maskSet.h, Math.ceil(cy + r)); y++) {
                for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(api.maskSet.w, Math.ceil(cx + r)); x++) {
                    if (Math.hypot(x - cx, y - cy) <= r) mask[(y * api.maskSet.w + x) * 4 + entry.channel] = 255;
                }
            }

            if (list.length !== api.scene.fx.length) api.updateScene({ fx: list }, { undoable: false });
        },
    };
}
