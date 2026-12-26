import {
    type Camera,
    type CameraLimits,
    holdMiddle,
    ORIGIN,
    type Point,
    showAt,
    toContent,
} from '@/lib/utils/common/geometry/camera';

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

/** From half the fit to four times the actual size, under the edge rule of `holdMiddle`. */
export function sceneLimits(scene: Size, canvas: Size, dpr: number): CameraLimits {
    const middle = centreOf(canvas);

    return {
        min: Math.min(fitCamera(scene, canvas).zoom, dpr) * 0.5,
        max: 4 * dpr,
        hold: (cam) => holdMiddle(cam, middle, scene.w, scene.h),
    };
}
