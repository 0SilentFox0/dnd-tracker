import { Anchor, Castle, Eraser } from 'lucide-react';

import { createStrokeWriter, type WorldToolBase } from './worldPaint';

import { MAX_TERRAIN_STAMPS } from '@/lib/constants/terrain/limits';
import { NATURE_BRUSHES, type NatureBrush } from '@/lib/constants/terrain/world-channels';
import type { TerrainEditorApi, TerrainPoint, TerrainPointerPhase, TerrainToolDef } from '@/lib/hooks/terrain';
import type { WorldPaintTarget } from '@/lib/utils/terrain/world/brush';
import { placeSymbol, removeStampsWithin, seaSymbols, type SymbolKind, symbolWidth } from '@/lib/utils/terrain/world/symbols';
import type { TerrainStamp } from '@/types/terrain';

type State = WorldToolBase['state'];

const LAND_CLIP = { channel: 'land' } as const;

export const isNatureBrush = (id: string): id is NatureBrush => (NATURE_BRUSHES as readonly string[]).includes(id);

/** Symbols along a held stroke, a symbol's width apart; from press to release it is one undo step. */
function createSymbolStroke(kind: SymbolKind) {
    let before: TerrainStamp[] | null = null;

    let last: TerrainStamp | null = null;

    const place = (api: TerrainEditorApi, type: string, p: TerrainPoint, variant?: number | null) => {
        if (!type || api.scene.stamps.length >= MAX_TERRAIN_STAMPS) return;

        if (last && Math.hypot(p.x - last.x, p.y - last.y) < symbolWidth(api.scene, last)) return;

        const stamp = placeSymbol(api.scene, api.maskSet, type, p, kind, variant);

        if (!stamp) return;

        last = stamp;
        api.updateScene({ stamps: [...api.scene.stamps, stamp] }, { undoable: false });
    };

    return (phase: TerrainPointerPhase, api: TerrainEditorApi, ...at: [type: string, p: TerrainPoint, variant?: number | null]) => {
        if (phase === 'down') {
            before = api.scene.stamps;
            last = null;
        }

        if (!before) return;

        if (phase !== 'up') return place(api, ...at);

        if (last) api.updateScene({ stamps: api.scene.stamps }, { before: { stamps: before } });

        before = null;
    };
}

export function createWorldLandStampsTool(state: State): TerrainToolDef {
    const writer = createStrokeWriter(state);

    const symbols = createSymbolStroke('land');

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

            if (!isNatureBrush(s.landStamp)) return symbols(phase, api, s.landStamp, point, s.landVariant);

            if (phase === 'down') writer.down(api, point, targets());
            else if (phase === 'move') writer.move(api, point, targets());
            else writer.up();
        },
    };
}

export function createWorldSeaStampsTool(state: State): TerrainToolDef {
    const symbols = createSymbolStroke('sea');

    return {
        id: 'world-sea-stamps',
        icon: Anchor,
        hotkey: 'A',
        group: 'objects',
        labelKey: 'world.tools.seaObjects',
        hintKey: 'world.hints.seaObjects',
        onPointer(phase, point, api) {
            const types = seaSymbols(api.scene.style);

            const { seaStamp } = state.current;

            symbols(phase, api, types.includes(seaStamp) ? seaStamp : (types[0] ?? ''), point);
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

    const finish = (api: TerrainEditorApi) => {
        last = null;

        if (before) api.updateScene({ stamps: api.scene.stamps }, { before: { stamps: before } });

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
