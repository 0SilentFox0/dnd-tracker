import { Anchor, Castle, Eraser } from 'lucide-react';

import { createStrokeWriter, type WorldToolBase } from './worldPaint';

import { NATURE_BRUSHES, type NatureBrush } from '@/lib/constants/terrain/world-channels';
import type { TerrainEditorApi, TerrainPoint, TerrainToolDef } from '@/lib/hooks/terrain';
import type { WorldPaintTarget } from '@/lib/utils/terrain/world/brush';
import { placeSymbol, removeStampsWithin, seaSymbols, type SymbolKind } from '@/lib/utils/terrain/world/symbols';

type State = WorldToolBase['state'];

const LAND_CLIP = { channel: 'land' } as const;

export const isNatureBrush = (id: string): id is NatureBrush => (NATURE_BRUSHES as readonly string[]).includes(id);

function placeAt(api: TerrainEditorApi, type: string, p: TerrainPoint, kind: SymbolKind, variant?: number | null): void {
    if (!type) return;

    const stamp = placeSymbol(api.scene, api.maskSet, type, p, kind, variant);

    if (stamp) api.updateScene({ stamps: [...api.scene.stamps, stamp] });
}

export function createWorldLandStampsTool(state: State): TerrainToolDef {
    const writer = createStrokeWriter(state);

    const targets = (): WorldPaintTarget[] => {
        const s = state.current;

        return isNatureBrush(s.landStamp)
            ? [{ channel: s.landStamp, white: true, alpha: s.density * 0.6, clip: LAND_CLIP }]
            : [];
    };

    return {
        id: 'world-land-stamps',
        icon: Castle,
        hotkey: 'S',
        group: 'objects',
        labelKey: 'world.tools.landObjects',
        hintKey: 'world.hints.landObjects',
        cursor: () => (isNatureBrush(state.current.landStamp) ? { size: state.current.size, dashed: false } : null),
        onPointer(phase, point, api) {
            const s = state.current;

            if (!isNatureBrush(s.landStamp)) {
                if (phase === 'down') placeAt(api, s.landStamp, point, 'land', s.landVariant);

                return;
            }

            if (phase === 'down') writer.down(api, point, targets());
            else if (phase === 'move') writer.move(api, point, targets());
            else writer.up();
        },
    };
}

export function createWorldSeaStampsTool(state: State): TerrainToolDef {
    return {
        id: 'world-sea-stamps',
        icon: Anchor,
        hotkey: 'A',
        group: 'objects',
        labelKey: 'world.tools.seaObjects',
        hintKey: 'world.hints.seaObjects',
        onPointer(phase, point, api) {
            if (phase !== 'down') return;

            const types = seaSymbols(api.scene.style);

            const { seaStamp } = state.current;

            placeAt(api, types.includes(seaStamp) ? seaStamp : (types[0] ?? ''), point, 'sea');
        },
    };
}

export function createWorldEraseTool(state: State): TerrainToolDef {
    const writer = createStrokeWriter(state);

    let before: TerrainEditorApi['scene']['stamps'] | null = null;

    const targets = (): WorldPaintTarget[] =>
        state.current.eraseNature
            ? NATURE_BRUSHES.map((channel) => ({ channel, white: false, alpha: 0.9 }))
            : [];

    let last: TerrainPoint | null = null;

    const sweep = (api: TerrainEditorApi, p: TerrainPoint) => {
        const from = last ?? p;

        last = p;

        if (!state.current.eraseSymbols) return;

        const r = state.current.size;

        const steps = Math.max(1, Math.ceil(Math.hypot(p.x - from.x, p.y - from.y) / (r / 2)));

        let kept = api.scene.stamps;

        for (let i = 1; i <= steps; i++) {
            const t = i / steps;

            kept = removeStampsWithin(kept, { x: from.x + (p.x - from.x) * t, y: from.y + (p.y - from.y) * t }, r);
        }

        if (kept.length === api.scene.stamps.length) return;

        before ??= api.scene.stamps;
        api.updateScene({ stamps: kept }, { undoable: false });
    };

    // The stroke's stamp removals become one undo step: restore the start list, then apply the end list undoably.
    const finish = (api: TerrainEditorApi) => {
        last = null;

        if (!before) return;

        const after = api.scene.stamps;

        api.updateScene({ stamps: before }, { undoable: false });
        api.updateScene({ stamps: after });
        before = null;
    };

    return {
        id: 'world-erase',
        icon: Eraser,
        hotkey: 'E',
        group: 'erase',
        labelKey: 'world.tools.erase',
        hintKey: 'world.hints.erase',
        cursor: () => ({ size: state.current.size, dashed: true }),
        onPointer(phase, point, api) {
            if (phase === 'down') {
                writer.down(api, point, targets());
                sweep(api, point);
            } else if (phase === 'move') {
                writer.move(api, point, targets());
                sweep(api, point);
            } else {
                writer.up();
                finish(api);
            }
        },
    };
}
