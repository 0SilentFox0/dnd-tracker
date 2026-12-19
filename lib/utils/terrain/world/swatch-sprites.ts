import { stampVariants } from '@/lib/constants/terrain/stamps';
import { type NatureBrush, WORLD_SCALES } from '@/lib/constants/terrain/world-channels';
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

export type StyleFrameDimension = 'look' | 'style' | 'tone' | 'scale';

const FRAME_DIR = '/assets/terrain/style-previews';

export const styleFramePath = (dimension: StyleFrameDimension, value: StampLook | TerrainStyle | AtlasTone | number) =>
    `${FRAME_DIR}/${dimension}-${value}.webp`;

export const STYLE_FRAME_FILES: readonly string[] = [
    ...(['painted', 'schematic'] as const).map((v) => styleFramePath('look', v)),
    ...(['color', 'ink'] as const).map((v) => styleFramePath('style', v)),
    ...(['inkarnate', 'bright'] as const).map((v) => styleFramePath('tone', v)),
    ...WORLD_SCALES.map((v) => styleFramePath('scale', v)),
];
