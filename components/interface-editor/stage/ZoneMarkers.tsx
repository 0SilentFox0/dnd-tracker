'use client';

import { anchorOf } from './stage-math';

import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import { cn } from '@/lib/utils';
import { HUD_ZONES, type HudZone } from '@/lib/utils/common/hud-layout';

/** Where the dragged block can be dropped, over the scaled stage; choosing without a pointer is `ZoneMap` */
export function ZoneMarkers<Id extends string>({
    editor,
    scale,
}: {
    editor: LayoutEditorOf<Id>;
    scale: number;
}) {
    const { view, selected, draft } = editor;

    const current = selected.id ? draft.blocks[selected.id]?.z : undefined;

    return (Object.keys(view.zones) as HudZone[])
        .filter((z) => view.zones[z] !== 'foreign' && z !== current)
        .map((zone) => {
            const { ax, ay } = HUD_ZONES[zone];

            const at = anchorOf(zone, view.box);

            return (
                <div
                    key={zone}
                    aria-hidden
                    data-testid={`drop-${zone}`}
                    className={cn(
                        'pointer-events-none absolute z-10 size-8 rounded-lg border-2 border-dashed border-hud-accent bg-hud-panel',
                        view.swaps[zone] && 'border-solid',
                        view.zones[zone] === 'busy' &&
                            'border-hud-faint-deco opacity-50'
                    )}
                    style={{
                        left: at.x * scale,
                        top: at.y * scale,
                        transform: `translate(${-ax * 100}%, ${-ay * 100}%)`,
                    }}
                />
            );
        });
}
