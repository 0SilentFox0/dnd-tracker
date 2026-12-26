import { createTexture, uploadImage } from '@/lib/utils/canvas/gl';
import type { MakeCanvas } from '@/lib/utils/canvas/terrain/settlement/render/frame';
import type { LayerPainter } from '@/lib/utils/canvas/terrain/settlement/render/layer-painter';
import type { Screen } from '@/lib/utils/canvas/terrain/settlement/render/screen';
import { wholeView } from '@/lib/utils/canvas/terrain/settlement/render/sheets';
import { captureTopAlpha, type TopAlpha } from '@/lib/utils/canvas/terrain/settlement/render/top-alpha';
import type { Settlement } from '@/types/maps/terrain';

/** Draws the whole settlement in one go at the size of the frame; returns the alpha of what stands on it when asked. */
export function drawFullPicture(
    { gl, createCanvas, painter, screen }: { gl: WebGL2RenderingContext; createCanvas: MakeCanvas; painter: LayerPainter; screen: Screen },
    s: Settlement,
    k: number,
    { w, h, time }: { w: number; h: number; time: number },
    withTopAlpha: boolean
): TopAlpha | null {
    const base = createCanvas(w, h);

    const top = createCanvas(w, h);

    painter.paint(s, { base, top, scale: w / s.w, origin: [0, 0] }, true);

    const texture = createTexture(gl);

    uploadImage(gl, texture, top, { premultiply: true });

    const topAlpha = withTopAlpha ? captureTopAlpha(top, createCanvas) : null;

    base.width = 0;
    top.width = 0;
    screen.draw({ w, h, view: { x: 0, y: 0, zoom: w / (s.w * k) }, time }, s, k, { texture, rect: wholeView(s).rect, st: painter.st });
    gl.deleteTexture(texture);

    return topAlpha;
}
