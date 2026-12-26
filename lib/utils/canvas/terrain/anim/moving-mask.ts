import type { MaterialId } from '@/types/maps/terrain';

/** Materials of a battle map that move, by their channel in the mask: only append, saved masks keep the order. */
export const MOVING_MATERIALS = ['deep-water', 'water', 'lava', 'shallow-water'] as const satisfies readonly MaterialId[];

export type MovingMaterial = (typeof MOVING_MATERIALS)[number];

/** Alpha of a mask with a channel per material, in sections of three one under another. Older masks have 255 and one channel for all water. */
const FORMAT = 254;

const SECTIONS = Math.ceil(MOVING_MATERIALS.length / 3);

export interface MaskPicture {
    rgba: Uint8ClampedArray;
    w: number;
    h: number;
}

export const isMovingMask = ({ rgba }: MaskPicture): boolean => rgba[3] === FORMAT;

/** `covers`: how much of a material is seen in every pixel; null when nothing is. */
export function packMovingMask(covers: ReadonlyMap<MovingMaterial, Uint8Array>, w: number, h: number): MaskPicture | null {
    const size = w * h * 4;

    const rgba = new Uint8ClampedArray(size * SECTIONS);

    let any = false;

    for (let o = 3; o < rgba.length; o += 4) rgba[o] = FORMAT;

    MOVING_MATERIALS.forEach((id, i) => {
        const from = Math.floor(i / 3) * size + (i % 3);

        covers.get(id)?.forEach((value, at) => {
            rgba[from + at * 4] = value;
            any ||= value > 0;
        });
    });

    return any ? { rgba, w, h: h * SECTIONS } : null;
}

/** The section and the channel of every material. */
export function movingChannels({ rgba, w, h }: MaskPicture): { id: MovingMaterial; section: MaskPicture; channel: number }[] {
    const rows = Math.floor(h / SECTIONS);

    const size = w * rows * 4;

    return MOVING_MATERIALS.map((id, i) => {
        const from = Math.floor(i / 3) * size;

        return { id, section: { rgba: rgba.subarray(from, from + size), w, h: rows }, channel: i % 3 };
    });
}
