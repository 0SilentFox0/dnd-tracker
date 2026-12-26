import { useRef } from 'react';

import type { TerrainBrush, TerrainPoint } from './editor-types';
import type { useTerrainBrush } from './useTerrainBrush';
import type { TerrainDraft } from './useTerrainDraft';

import { MAX_TERRAIN_STAMPS } from '@/lib/constants/terrain/limits';
import type { HistoryStep } from '@/lib/utils/terrain/history';
import { type Dab, type DirtyRect, paintDab, strokeDabs, unionRects } from '@/lib/utils/terrain/mask/brush';
import { createTileLog } from '@/lib/utils/terrain/mask/tiles';
import { centredStamp, stampMiddle } from '@/lib/utils/terrain/stamp-box';
import { createStampIndex, scatterStamps, type StampIndex } from '@/lib/utils/terrain/stamps';
import type { TerrainScene } from '@/types/terrain';

const MIN_STAMP_GAP = 0.6;

interface Args {
    draft: TerrainDraft;
    tool: string;
    settings: Pick<ReturnType<typeof useTerrainBrush>, 'brush' | 'material' | 'materialErase' | 'stampType'>;
    /** Mask pixels in one scene unit: the mask may be a scaled-down copy of the scene. */
    scale: number;
    onPainted?: (dirty: DirtyRect, masks: readonly number[]) => void;
    /** The scene of an unfinished spray. */
    onSprayed(scene: TerrainScene): void;
    onDone(step: HistoryStep): void;
}

const dabOf = (p: TerrainPoint, { size, softness }: TerrainBrush, scale: number): Dab => ({
    x: p.x * scale,
    y: p.y * scale,
    radius: size * scale,
    softness,
    strength: 1,
});

function areaOf({ x, y, radius }: Dab): DirtyRect {
    const r = Math.ceil(radius) + 1;

    return { x0: Math.floor(x - r), y0: Math.floor(y - r), x1: Math.ceil(x + r) + 1, y1: Math.ceil(y + r) + 1 };
}

interface Stroke {
    last: TerrainPoint;
    tiles: ReturnType<typeof createTileLog>;
    stampsBefore: TerrainScene['stamps'];
    counter: number;
    index: { of: TerrainScene['stamps']; stamps: StampIndex } | null;
}

/**
 * The scene with the stamps of one more point of the stroke, or null when none fits there. On a battle map the brush
 * places the middle of the picture, elsewhere the foot.
 */
function sprayed(scene: TerrainScene, stroke: Stroke, { center, type, brush }: { center: TerrainPoint; type: string; brush: TerrainBrush }): TerrainScene | null {
    const flat = scene.mode === 'battle';

    if (stroke.index?.of !== scene.stamps)
        stroke.index = {
            of: scene.stamps,
            stamps: createStampIndex(flat ? scene.stamps.map((s) => stampMiddle(scene, s)) : scene.stamps),
        };

    const { index } = stroke;

    const added = scatterStamps({
        style: scene.style,
        type,
        center,
        radius: brush.size,
        density: brush.density,
        existing: index.stamps,
        seed: scene.seed + stroke.counter++,
        minGap: MIN_STAMP_GAP,
        size: scene.size,
    }).slice(0, Math.max(0, MAX_TERRAIN_STAMPS - scene.stamps.length));

    if (added.length === 0) return null;

    const stamps = [...scene.stamps, ...(flat ? added.map((s) => centredStamp(scene, s)) : added)];

    index.stamps.add(added);
    index.of = stamps;

    return { ...scene, stamps };
}

/** One stroke of a core tool: material, stamps or the eraser; from press to release it is one undo step. */
export function useTerrainStroke({ draft, tool, settings, scale, onPainted, onSprayed, onDone }: Args) {
    const { maskSet } = draft;

    const { brush, material, materialErase, stampType } = settings;

    const stroke = useRef<Stroke | null>(null);

    const paintAt = (dab: Dab, target: number | 'all', touchedNow: Set<number>): DirtyRect | null => {
        const indices = target === 'all' ? draft.current().materials.map((_, i) => i) : [target];

        let rect: DirtyRect | null = null;

        const area = areaOf(dab);

        for (const index of indices) {
            const first = index >> 2;

            const touched =
                target === 'all' ? [first] : Array.from({ length: maskSet.data.length - first }, (_, k) => first + k);

            stroke.current?.tiles.remember(area, touched);
            rect = unionRects(rect, paintDab(maskSet, index, dab, target === 'all' ? 'erase' : 'paint'));

            for (const m of touched) {
                draft.touchMask(m);
                touchedNow.add(m);
            }
        }

        return rect;
    };

    const paint = (from: TerrainPoint, to: TerrainPoint, first: boolean) => {
        const erasing = tool === 'eraser' || (tool === 'material' && (materialErase || !!to.alt));

        const target = erasing ? 'all' : draft.ensureMaterial(material);

        if (target === -1) return;

        const end = dabOf(to, brush, scale);

        const dabs = first ? [end] : strokeDabs(dabOf(from, brush, scale), end, end);

        let rect: DirtyRect | null = null;

        const touchedNow = new Set<number>();

        for (const dab of dabs) rect = unionRects(rect, paintAt(dab, target, touchedNow));

        if (rect) onPainted?.(rect, [...touchedNow]);
    };

    const stampAt = (p: TerrainPoint) => {
        const state = stroke.current;

        if (!state || !stampType) return;

        const next = sprayed(draft.current(), state, { center: p, type: stampType, brush });

        if (next) onSprayed(next);
    };

    return {
        down: (p: TerrainPoint) => {
            stroke.current = { last: p, tiles: createTileLog(maskSet), stampsBefore: draft.current().stamps, counter: draft.current().stamps.length, index: null };

            if (tool === 'stamp') stampAt(p);
            else paint(p, p, true);
        },
        move: (p: TerrainPoint) => {
            const state = stroke.current;

            if (!state) return;

            if (tool === 'stamp') stampAt(p);
            else paint(state.last, p, false);

            state.last = p;
        },
        up: () => {
            const state = stroke.current;

            stroke.current = null;

            if (!state) return;

            if (tool === 'stamp') {
                const { stamps } = draft.current();

                if (stamps !== state.stampsBefore)
                    onDone({ kind: 'scene', before: { stamps: state.stampsBefore }, after: { stamps } });

                return;
            }

            const diff = state.tiles.diff();

            if (diff.length > 0) onDone({ kind: 'mask', diff });
        },
    };
}
