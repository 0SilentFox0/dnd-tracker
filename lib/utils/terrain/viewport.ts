import {
    type Camera,
    type CameraLimits,
    ORIGIN,
    type Point,
    showAt,
    toContent,
} from '@/lib/utils/common/camera';
import { clamp } from '@/lib/utils/common/clamp';

export interface Size {
    w: number;
    h: number;
}

export const centreOf = ({ w, h }: Size): Point => ({ x: w / 2, y: h / 2 });

/** What the renderer draws: the scene point in the corner of the canvas instead of an offset in pixels. */
export const viewOf = (cam: Camera): Camera => ({ ...toContent(cam, ORIGIN), zoom: cam.zoom });

/** The whole scene in the middle of the canvas; `zoom` is backing px per scene unit. */
export const fitCamera = (scene: Size, canvas: Size, pad = 0.96): Camera =>
    showAt(centreOf(scene), centreOf(canvas), Math.min(canvas.w / scene.w, canvas.h / scene.h) * pad);

/**
 * From half the fit to four times the actual size. The middle of the canvas stays over the scene: every edge can be
 * brought there, and a zoom in around a point of the scene never slides.
 */
export function sceneLimits(scene: Size, canvas: Size, dpr: number): CameraLimits {
    const middle = centreOf(canvas);

    return {
        min: Math.min(fitCamera(scene, canvas).zoom, dpr) * 0.5,
        max: 4 * dpr,
        hold(cam) {
            const seen = toContent(cam, middle);

            const kept = { x: clamp(seen.x, 0, scene.w), y: clamp(seen.y, 0, scene.h) };

            return kept.x === seen.x && kept.y === seen.y ? cam : showAt(kept, middle, cam.zoom);
        },
    };
}
