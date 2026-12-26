import type { MaterialLook } from '@/lib/constants/terrain/types';
import { drawInkWash } from '@/lib/utils/canvas/terrain/ink-wash';
import type { TerrainStyle } from '@/types/maps/terrain';

/** Fills the whole area with a material on a 2D canvas; `texture` paints its picture there, null while there is none. */
export function fillMaterial(
    ctx: CanvasRenderingContext2D,
    { palette: [tone], wash = 0 }: MaterialLook,
    style: TerrainStyle,
    area: { w: number; h: number },
    texture: (() => void) | null
): void {
    const flat = () => {
        ctx.fillStyle = tone;
        ctx.fillRect(0, 0, area.w, area.h);
    };

    if (!texture) return flat();

    if (style === 'ink') return drawInkWash(ctx, tone, area, texture, 1 - wash);

    texture();

    if (!wash) return;

    ctx.save();
    ctx.globalAlpha = wash;
    flat();
    ctx.restore();
}
