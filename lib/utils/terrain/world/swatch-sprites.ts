import { stampVariants } from '@/lib/constants/terrain/stamps';
import type { AtlasTone, StampLook, TerrainStyle } from '@/types/maps/terrain';

export const forestSprite = (style: TerrainStyle): string | undefined => stampVariants(style, 'wm-forest-clump')[0];

export type StyleFrameDimension = 'look' | 'style' | 'tone' | 'symbol-scale';

const FRAME_DIR = '/assets/terrain/style-previews';

export const styleFramePath = (dimension: StyleFrameDimension, value: StampLook | TerrainStyle | AtlasTone | number) =>
    `${FRAME_DIR}/${dimension}-${value}.webp`;
