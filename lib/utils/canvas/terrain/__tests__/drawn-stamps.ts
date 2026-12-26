import { stampImage } from '@/lib/constants/terrain/stamps';
import { buildStampBatch } from '@/lib/utils/canvas/terrain/stamps/batch';
import { STAMP_STRIDE } from '@/lib/utils/canvas/terrain/stamps/instance-row';
import type { TerrainScene } from '@/types/maps/terrain';

type Pt = { x: number; y: number };

export interface DrawnStamp {
    /** Top left, top right, bottom right, bottom left of the picture, as `STAMP_VS` puts them on the scene. */
    corners: Pt[];
    middle: Pt;
    flip: boolean;
}

/** Where the instances of a scene land, in the order they are drawn; `sizeOf` is the natural size of a picture file. */
export function drawnStamps(scene: TerrainScene, sizeOf: (file: string) => { width: number; height: number }): DrawnStamp[] {
    const files = new Set(scene.stamps.flatMap((s) => stampImage(scene.style, s)?.file ?? []));

    const images = new Map([...files].map((f) => [f, sizeOf(f) as unknown as TexImageSource]));

    const { data, count } = buildStampBatch(scene, scene.stamps, images);

    return Array.from({ length: count }, (_, i) => {
        const [x, y, w, h, r, f] = data.subarray(i * STAMP_STRIDE);

        const at = (cx: number, cy: number): Pt => {
            const lx = (cx - 0.5) * w;

            const ly = (cy - 1) * h;

            return { x: x + lx * Math.cos(r) - ly * Math.sin(r), y: y + lx * Math.sin(r) + ly * Math.cos(r) };
        };

        return { corners: [at(0, 0), at(1, 0), at(1, 1), at(0, 1)], middle: at(0.5, 0.5), flip: f > 0.5 };
    });
}
