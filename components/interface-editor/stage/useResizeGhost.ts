'use client';

import { useState } from 'react';

import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import { type HudSize, zoneRect } from '@/lib/utils/common/hud-layout';

/** Where the selected block would stand at the size being dragged */
export function useResizeGhost<Id extends string>({
    selected,
    draft,
    def,
}: LayoutEditorOf<Id>) {
    const [sizing, setSizing] = useState<Partial<HudSize> | null>(null);

    const place = selected.id ? draft.blocks[selected.id] : null;

    const ghost =
        sizing && selected.id && place
            ? zoneRect(
                  def.hud.resizeBlock(draft.blocks, selected.id, {
                      w: place.w,
                      h: place.h,
                      ...sizing,
                  })[selected.id] ?? place
              )
            : null;

    return { ghost, setSizing };
}
