'use client';

import { useElementSize } from '@/lib/hooks/common';
import type { HudSize } from '@/lib/utils/common/hud-layout';

/** The scale that fits the framed stage into its room, times the zoom */
export function useStageFit(screen: HudSize, zoom: number, frame: number) {
    const { ref: room, size } = useElementSize<HTMLDivElement>({
        contentBox: true,
    });

    const fit =
        size.width && size.height
            ? Math.min(
                  (size.width - 2 * frame) / screen.w,
                  (size.height - 2 * frame) / screen.h
              )
            : 1;

    return { room, scale: fit * zoom };
}
