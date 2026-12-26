import { Anchor, Castle, Eraser } from 'lucide-react';

import { createStrokeWriter, type WorldToolBase } from './worldPaint';

import { MAX_TERRAIN_STAMPS } from '@/lib/constants/terrain/limits';
import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import { NATURE_BRUSHES, type NatureBrush, stampLookOf } from '@/lib/constants/terrain/world-channels';
import type { TerrainEditorApi, TerrainPoint, TerrainPointerPhase, TerrainToolDef, WorldToolsState } from '@/lib/hooks/terrain';
import type { WorldPaintTarget } from '@/lib/utils/terrain/world/brush';
import { natureLevel, smallNatureStroke } from '@/lib/utils/terrain/world/nature-stroke';
import { landObjectTypes, resolveChoice, seaObjectTypes } from '@/lib/utils/terrain/world/object-types';
import { placeSymbol, removeStampsWithin, type SymbolKind, symbolWidth } from '@/lib/utils/terrain/world/symbols';
import type { TerrainScene, TerrainStamp } from '@/types/maps/terrain';

type SmallStroke = NonNullable<ReturnType<typeof smallNatureStroke>>;

type State = WorldToolBase['state'];

const LAND_CLIP = { channel: 'land' } as const;

const longEdge = (api: TerrainEditorApi) => Math.max(api.scene.size.w, api.scene.size.h);

const landChoice = (s: WorldToolsState, scene: TerrainScene) => resolveChoice(landObjectTypes(scene.style, stampLookOf(scene)), s.land);

const seaChoice = (s: WorldToolsState, scene: TerrainScene) => resolveChoice(seaObjectTypes(scene.style), s.sea);

type Choice = ReturnType<typeof landChoice>;

const isBrush = (choice: Choice): choice is NonNullable<Choice> & { type: { brush: NatureBrush } } => choice?.pick === 'brush';

const groundOf = (api: TerrainEditorApi, p: TerrainPoint) => api.ground?.(p) ?? p;

const isFull = (api: TerrainEditorApi) => api.scene.stamps.length >= MAX_TERRAIN_STAMPS;

/** Symbols along a held stroke, a symbol's width apart; from press to release it is one undo step. */
function createSymbolStroke(kind: SymbolKind) {
    let before: TerrainStamp[] | null = null;

    let last: TerrainStamp | null = null;

    let placed = 0;

    const place = (api: TerrainEditorApi, choice: Choice, point: TerrainPoint, scale: number) => {
        if (!choice || choice.pick === 'brush' || isFull(api)) return;

        const p = groundOf(api, point);

        // until the drag is out of a full-size symbol it is still the click, however small the symbol
        const reach = placed === 1 ? Math.min(scale, 1) : 1;

        if (last && Math.hypot(p.x - last.x, p.y - last.y) < symbolWidth(api.scene, last) / reach) return;

        const { stamps } = choice.type;

        const picked = choice.pick === 'random' ? null : choice.pick;

        const type = picked?.t ?? stamps[Math.floor(Math.random() * stamps.length)];

        const stamp = placeSymbol(api.scene, api.maskSet, type, p, kind, { variant: picked?.v, scale });

        if (!stamp) return;

        last = stamp;
        placed += 1;
        api.updateScene({ stamps: [...api.scene.stamps, stamp] }, { undoable: false });
    };

    return (phase: TerrainPointerPhase, api: TerrainEditorApi, ...at: [choice: Choice, p: TerrainPoint, scale: number]) => {
        if (phase === 'down') {
            before = api.scene.stamps;
            last = null;
            placed = 0;
        }

        if (!before) return;

        if (phase !== 'up') return place(api, ...at);

        if (last) api.updateScene({ stamps: api.scene.stamps }, { before: { stamps: before } });

        before = null;
    };
}

/** Ring as wide as the object a click would place. */
function objectCursor(api: TerrainEditorApi, choice: Choice, scale: number) {
    if (!choice || choice.pick === 'brush') return null;

    const t = choice.pick === 'random' ? choice.type.stamps[0] : choice.pick.t;

    const footprint = STAMP_CATALOG[api.scene.style][t]?.footprint;

    return footprint ? { size: (footprint * scale * longEdge(api)) / 2, dashed: false } : null;
}

/** Objects of a small nature brush, dropped along the stroke and recorded as one undo step. */
function createObjectStroke() {
    let before: TerrainStamp[] | null = null;

    let last: TerrainPoint | null = null;

    const drop = (api: TerrainEditorApi, small: SmallStroke, p: TerrainPoint) => {
        const kind = small.kinds[Math.floor(Math.random() * small.kinds.length)];

        if (isFull(api)) return;

        const stamp = placeSymbol(api.scene, api.maskSet, kind, groundOf(api, p), 'land', { scale: small.scaleOf(kind) });

        if (stamp) api.updateScene({ stamps: [...api.scene.stamps, stamp] }, { undoable: false });
    };

    return {
        down(api: TerrainEditorApi, small: SmallStroke, p: TerrainPoint) {
            before = api.scene.stamps;
            last = p;
            drop(api, small, p);
        },
        move(api: TerrainEditorApi, small: SmallStroke, p: TerrainPoint) {
            if (!last) return;

            const from = last;

            const dist = Math.hypot(p.x - from.x, p.y - from.y);

            const step = small.width * 0.8;

            for (let d = step; d <= dist; d += step) {
                last = { x: from.x + ((p.x - from.x) * d) / dist, y: from.y + ((p.y - from.y) * d) / dist };
                drop(api, small, last);
            }
        },
        up(api: TerrainEditorApi) {
            if (before && before !== api.scene.stamps) api.updateScene({ stamps: api.scene.stamps }, { before: { stamps: before } });

            before = null;
            last = null;
        },
    };
}

export function createWorldLandStampsTool(state: State): TerrainToolDef {
    const writer = createStrokeWriter(state);

    const symbols = createSymbolStroke('land');

    const objects = createObjectStroke();

    // Fixed at pointer down, so a stroke never switches between painting and placing.
    let small: SmallStroke | null = null;

    const targets = (channel: NatureBrush): WorldPaintTarget[] => [
        { channel, white: true, alpha: 0.9, level: natureLevel(state.current.density), clip: LAND_CLIP },
    ];

    return {
        id: 'world-land-stamps',
        icon: Castle,
        hotkey: 'S',
        group: 'objects',
        labelKey: 'world.tools.landObjects',
        hintKey: 'world.hints.landObjects',
        cursor: (api) => {
            const choice = landChoice(state.current, api.scene);

            return isBrush(choice) ? { size: state.current.size, dashed: false } : objectCursor(api, choice, state.current.objectScale);
        },
        onPointer(phase, point, api) {
            const choice = landChoice(state.current, api.scene);

            if (!isBrush(choice)) {
                return symbols(phase, api, choice, point, state.current.objectScale);
            }

            const { brush } = choice.type;

            if (phase === 'down') {
                small = smallNatureStroke(api.scene, brush, state.current.size);

                if (small) objects.down(api, small, point);
                else writer.down(api, point, targets(brush));
            } else if (phase === 'move') {
                if (small) objects.move(api, small, point);
                else writer.move(api, point, targets(brush));
            } else {
                objects.up(api);
                writer.up();
                small = null;
            }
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
        cursor: (api) => objectCursor(api, seaChoice(state.current, api.scene), state.current.objectScale),
        onPointer(phase, point, api) {
            symbols(phase, api, seaChoice(state.current, api.scene), point, state.current.objectScale);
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
                sweep(api, groundOf(api, point));
            } else if (phase === 'move') {
                writer.move(api, point, targets());
                sweep(api, groundOf(api, point));
            } else {
                writer.up();
                finish(api);
            }
        },
    };
}
