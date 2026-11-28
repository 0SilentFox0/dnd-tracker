import {
    gridMetrics,
    HAZARD_TEXTURE_SLOT,
    type HazardMaskCell,
    mapSize,
    UNIT,
} from '@/lib/utils/battle/grid';
import { hexVertices } from '@/lib/utils/battle/grid/hex';
import type { GridKind } from '@/types/battle-grid';

export const MASK_PX_PER_CELL = 16;

const BLUR_PX = 5;

const GENERIC_SLOTS = 3;

const RGB = ['#ff0000', '#00ff00', '#0000ff'] as const;

type MaskCanvas = OffscreenCanvas | HTMLCanvasElement;

type MaskContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export type MaskSet = [CanvasImageSource, CanvasImageSource, CanvasImageSource];

export const maskPixelSize = (
    grid: { cols: number; rows: number; kind: GridKind },
    pxPerCell = MASK_PX_PER_CELL
) => {
    const { width, height } = mapSize(grid, grid.kind);

    return {
        width: Math.max(1, Math.ceil((width / UNIT) * pxPerCell)),
        height: Math.max(1, Math.ceil((height / UNIT) * pxPerCell)),
    };
};

export const defaultMaskCanvas = (w: number, h: number): HTMLCanvasElement => {
    const c = document.createElement('canvas');

    c.width = w;
    c.height = h;

    return c;
};

function slotOf(cell: HazardMaskCell): { tex: 0 | 1 | 2; rgb: number } {
    if (cell.channel === 'generic')
        return {
            tex: 2,
            rgb: Math.min(cell.genericIndex ?? 0, GENERIC_SLOTS - 1),
        };

    return HAZARD_TEXTURE_SLOT[cell.channel];
}

function fillCell(
    g: MaskContext,
    cell: HazardMaskCell,
    kind: GridKind,
    k: number
) {
    const p = { x: cell.col, y: cell.row };

    if (kind === 'hex') {
        const [first, ...rest] = hexVertices(p);

        g.beginPath();
        g.moveTo(first.x * k, first.y * k);

        for (const v of rest) g.lineTo(v.x * k, v.y * k);

        g.closePath();
        g.fill();

        return;
    }

    const r = gridMetrics(kind).cellRect(p);

    g.fillRect(r.x * k, r.y * k, r.width * k, r.height * k);
}

export function drawMasks(
    cells: HazardMaskCell[],
    grid: { cols: number; rows: number; kind: GridKind },
    make: (w: number, h: number) => MaskCanvas = defaultMaskCanvas
): MaskSet {
    const { width, height } = maskPixelSize(grid);

    const k = MASK_PX_PER_CELL / UNIT;

    const sharp = make(width, height);

    const s = sharp.getContext('2d') as MaskContext;

    const out = [0, 1, 2].map((tex) => {
        s.globalCompositeOperation = 'source-over';
        s.fillStyle = '#000';
        s.fillRect(0, 0, width, height);
        s.globalCompositeOperation = 'lighter';

        for (const cell of cells) {
            const slot = slotOf(cell);

            if (slot.tex !== tex) continue;

            s.fillStyle = RGB[slot.rgb];
            fillCell(s, cell, grid.kind, k);
        }

        const blurred = make(width, height);

        const g = blurred.getContext('2d') as MaskContext;

        g.fillStyle = '#000';
        g.fillRect(0, 0, width, height);
        g.filter = `blur(${BLUR_PX}px)`;
        g.drawImage(sharp, 0, 0);
        g.filter = 'none';

        return blurred;
    });

    return out as MaskSet;
}
