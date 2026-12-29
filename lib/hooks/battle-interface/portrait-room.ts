import type { LayoutScreen } from './useLayoutEditor';

import {
    baseOf,
    copyOf,
    type HudBlocksOf,
    type HudKey,
    type HudSize,
    type HudStyle,
    type HudViewer,
} from '@/lib/utils/common/hud-layout';
import {
    growForPortrait,
    type PortraitNeed,
    portraitShortSide,
} from '@/lib/utils/common/hud-layout/portrait';

/** How the chosen portrait size and the block's cells fit each other */
export function portraitRoom<Id extends string>(
    { hud, portraitNeed }: LayoutScreen<Id>,
    blocks: HudBlocksOf<Id>,
    viewer: HudViewer,
    box: HudSize
) {
    const resolve = (at: HudBlocksOf<Id>) => hud.resolveHud(at, viewer, box);

    const needOf = (
        at: HudBlocksOf<Id>,
        id: HudKey<Id>
    ): PortraitNeed | null => {
        const wanted = (at[id]?.s?.avatar ?? 100) / 100;

        if (!portraitNeed || wanted <= 1) return null;

        const placed: object = resolve(at)?.placed ?? {};

        const timerUnder = !['timer', copyOf('timer')].some((key) =>
            Object.hasOwn(placed, key)
        );

        return (px) => portraitNeed(baseOf<Id>(id), { px, wanted, timerUnder });
    };

    return {
        /** the blocks with the style on; a larger portrait takes its cells along */
        styled(id: HudKey<Id>, style: HudStyle): HudBlocksOf<Id> {
            const next = hud.styleBlock(blocks, id, style);

            const before = Math.max(100, blocks[id]?.s?.avatar ?? 100);

            const need = (style.avatar ?? 100) > before && needOf(next, id);

            if (!need) return next;

            return growForPortrait(
                {
                    resolve: (at) => resolve(at)?.placed[id],
                    resize: (at, size) => hud.resizeBlock(at, id, size),
                },
                next,
                id,
                need
            );
        },
        /** the side that keeps the portrait smaller than chosen */
        short(id: HudKey<Id>) {
            const need = needOf(blocks, id);

            const placed = need && resolve(blocks)?.placed[id];

            return placed ? portraitShortSide(placed, need) : null;
        },
    };
}
