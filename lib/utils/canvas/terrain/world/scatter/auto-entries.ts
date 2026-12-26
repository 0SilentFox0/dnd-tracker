import { autoStampName, spriteProtoSize } from './sprites';
import { pickVariant } from './variant-tone';

import { STAMP_CATALOG, stampVariants } from '@/lib/constants/terrain/stamps';
import { refScale } from '@/lib/constants/terrain/world-channels';
import { type AutoColumns, type AutoStampEntry, packAutoStamps } from '@/lib/utils/canvas/terrain/stamps/auto-columns';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { BlurredChannel } from '@/lib/utils/terrain/world/blur';
import { type AutoStamp, scatterAutoStamps } from '@/lib/utils/terrain/world/stamps/auto-stamps';
import { DESERT_MOUNT, isMountSymbol, isWmCategory } from '@/lib/utils/terrain/world/stamps/painted-pick';
import type { ScatterParams } from '@/lib/workers/terrain-jobs';
import type { AtlasTone, TerrainStyle } from '@/types/maps/terrain';

const MOUNT_ANCHOR = 0.9;

/** wm-* stamps are drawn for the map: they get this share of the legacy grading. */
const WM_GRADE = 0.4;

export function autoStampEntries(
    stamps: AutoStamp[],
    size: { w: number; h: number },
    style: TerrainStyle,
    worldScale = 1,
    tone: AtlasTone = 'inkarnate',
): AutoStampEntry[] {
    const rs = refScale(size, worldScale);

    return stamps.flatMap((a): AutoStampEntry[] => {
        if (a.cat) {
            const variants = stampVariants(style, a.cat);

            const base = STAMP_CATALOG[style][a.cat]?.baseScale;

            if (variants.length === 0 || base === undefined) return [];

            // the catalog scale is defined at ×1; sprites shrink by worldScale, carpet stamps by its root (the carpet cell does too)
            const brown = tone === 'bright' && a.cat === 'wm-mountain-desert';

            const shrink = a.f === undefined ? worldScale : Math.sqrt(worldScale);

            return [
                {
                    name: pickVariant(variants, a.v, false, undefined, isMountSymbol(a.cat) ? 'autumn' : 'green'),
                    x: a.x,
                    y: a.y,
                    w: 0,
                    h: 0,
                    k: (base * a.s) / shrink,
                    f: a.f,
                    tint: brown ? [...DESERT_MOUNT.tint] : a.tint,
                    grade: a.tint ? (brown ? DESERT_MOUNT.grade : isWmCategory(a.cat) ? WM_GRADE : 1) : undefined,
                },
            ];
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

/** The automatic stamps of a world, ready for the batch. */
export const scatterColumns = (set: MaskSet, { size, seed, style, worldScale, look, tone }: ScatterParams, blurred?: BlurredChannel): AutoColumns =>
    packAutoStamps(autoStampEntries(scatterAutoStamps(set, size, seed, style, { worldScale, look, tone, blurred }), size, style, worldScale, tone));
