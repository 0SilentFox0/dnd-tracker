import { autoStampName, spriteProtoSize } from './sprites';

import { STAMP_CATALOG, stampVariants } from '@/lib/constants/terrain/stamps';
import { refScale } from '@/lib/constants/terrain/world-channels';
import type { AutoStampEntry } from '@/lib/utils/canvas/terrain/stamp-batch';
import type { AutoStamp } from '@/lib/utils/terrain/world/auto-stamps';
import type { TerrainStyle } from '@/types/terrain';

const MOUNT_ANCHOR = 0.9;

export function autoStampEntries(
    stamps: AutoStamp[],
    size: { w: number; h: number },
    style: TerrainStyle,
    worldScale = 1,
): AutoStampEntry[] {
    const rs = refScale(size, worldScale);

    return stamps.flatMap((a): AutoStampEntry[] => {
        if (a.cat) {
            const variants = stampVariants(style, a.cat);

            const base = STAMP_CATALOG[style][a.cat]?.baseScale;

            if (variants.length === 0 || base === undefined) return [];

            // the catalog scale is defined at ×1; larger worlds shrink the symbols like the sprites
            return [{ name: variants[a.v % variants.length], x: a.x, y: a.y, w: 0, h: 0, k: (base * a.s) / worldScale }];
        }

        const proto = spriteProtoSize(style, a.kind);

        const w = (proto.w * a.s) / rs;

        const h = (proto.h * a.s) / rs;

        const mount = a.kind === 'mount' || a.kind === 'mount-desert';

        return [
            {
                name: autoStampName(a.kind, a.v),
                x: a.x,
                y: mount ? a.y - h * MOUNT_ANCHOR + h : a.y,
                w,
                h,
            },
        ];
    });
}
