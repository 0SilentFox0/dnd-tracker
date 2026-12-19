import { paintBase } from '@/lib/utils/canvas/terrain/settlement/paint-base';
import { paintTop } from '@/lib/utils/canvas/terrain/settlement/paint-top';
import { type PaintCtx, STY, styleKey } from '@/lib/utils/canvas/terrain/settlement/style';
import { buildSettlementTextures } from '@/lib/utils/canvas/terrain/settlement/textures';
import { emptySettlement, settlementSize } from '@/lib/utils/terrain/settlement/scene';
import type { TerrainScene } from '@/types/terrain';

const WATER = { c: '#6fa3b4', p: '#c9d6c6' } as const;

const make = (w: number, h: number): HTMLCanvasElement => {
    const c = document.createElement('canvas');

    c.width = w;
    c.height = h;

    return c;
};

/** Dialog preview without WebGL2: the Canvas2D layers over a flat water fill. */
export function renderSettlementPreviewCpu(scene: TerrainScene): ImageData {
    const { w, h } = scene.size;

    const s = scene.settlement ?? emptySettlement(settlementSize('medium', scene.size), String(scene.seed));

    const st = styleKey(scene.style);

    const scale = w / s.w;

    const base = make(w, h);

    const top = make(w, h);

    const out = make(w, h);

    const bc = base.getContext('2d')!;

    const tex = buildSettlementTextures(new Map(), bc, make);

    const ctx = (c: CanvasRenderingContext2D): PaintCtx => ({ c, st, S: STY[st], tex, createCanvas: make });

    bc.setTransform(scale, 0, 0, scale, 0, 0);
    paintBase(ctx(bc), s);
    paintTop(ctx(top.getContext('2d')!), s, base, scale);

    const oc = out.getContext('2d')!;

    oc.fillStyle = WATER[st];
    oc.fillRect(0, 0, w, h);
    oc.drawImage(top, 0, 0);

    return oc.getImageData(0, 0, w, h);
}
