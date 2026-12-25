import { stampVariants } from '@/lib/constants/terrain/stamps';
import type { NatureBrush } from '@/lib/constants/terrain/world-channels';
import type { AtlasTone, StampLook, TerrainStyle } from '@/types/terrain';

const NATURE_SPRITES: Record<NatureBrush, { category: string; variant: number }> = {
    forest: { category: 'wm-forest-clump', variant: 0 },
    mount: { category: 'wm-mountain', variant: 0 },
    hills: { category: 'wm-hill', variant: 0 },
};

export function natureSprite(brush: NatureBrush, style: TerrainStyle): string | undefined {
    const { category, variant } = NATURE_SPRITES[brush];

    const files = stampVariants(style, category);

    return files[variant] ?? files[0];
}

export type StyleFrameDimension = 'look' | 'style' | 'tone' | 'symbol-scale';

const FRAME_DIR = '/assets/terrain/style-previews';

export const styleFramePath = (dimension: StyleFrameDimension, value: StampLook | TerrainStyle | AtlasTone | number) =>
    `${FRAME_DIR}/${dimension}-${value}.webp`;
