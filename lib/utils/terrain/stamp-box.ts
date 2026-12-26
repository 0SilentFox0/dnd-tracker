import { STAMP_SIZES } from '@/lib/constants/terrain/stamp-sizes';
import { LEGACY_STAMP_PREFIX, stampImage, stampVariants } from '@/lib/constants/terrain/stamps';
import { stampDrawSize } from '@/lib/utils/terrain/stamps';
import type { TerrainScene, TerrainStamp, TerrainStyle } from '@/types/maps/terrain';

type Pt = { x: number; y: number };

type Size = { w: number; h: number };

type StampScene = Pick<TerrainScene, 'size' | 'style'>;

let sizes: ReadonlyMap<string, Size> | null = null;

/** Natural size of a picture of the catalog. */
function pictureSize(file: string): Size | undefined {
    sizes ??= new Map(
        Object.entries(STAMP_SIZES).flatMap(([key, row]) => {
            const [style, category] = key.split('/') as [TerrainStyle, string];

            const files = stampVariants(style, category);

            return row.split(' ').map((size, i): [string, Size] => {
                const [w, h] = size.split('x').map(Number);

                return [files[i], { w, h }];
            });
        })
    );

    return sizes.get(file);
}

/** The point `d` further down the picture of a stamp turned by `r`: half its height leads from the middle to the foot. */
export const downStamp = (from: Pt, r: number, d: number): Pt => ({ x: from.x - Math.sin(r) * d, y: from.y + Math.cos(r) * d });

/** Middle and size of a painted stamp as it is drawn; null for an object of map art and a type the catalog does not have. */
export function paintedBox(scene: StampScene, s: TerrainStamp): (Pt & Size) | null {
    const image = s.t.startsWith(LEGACY_STAMP_PREFIX) ? null : stampImage(scene.style, s);

    const natural = image && pictureSize(image.file);

    if (!natural) return null;

    const { w, h } = stampDrawSize(natural, s.s, scene.size);

    return { ...downStamp(s, s.r, -h / 2), w, h };
}

/** Where the DM sees a stamp of a battle map: a painted one stands on its point, an object of map art is centred on it. */
export const stampMiddle = (scene: StampScene, s: TerrainStamp): Pt => paintedBox(scene, s) ?? { x: s.x, y: s.y };

/** The stamp moved down so that the middle of its picture comes to where it stood. */
export function centredStamp(scene: StampScene, s: TerrainStamp): TerrainStamp {
    const box = paintedBox(scene, s);

    return box ? { ...s, ...downStamp(s, s.r, box.h / 2) } : s;
}
