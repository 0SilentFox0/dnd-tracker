'use client';

import { ArrowLeftRight, Plus } from 'lucide-react';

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

            const busy = view.zones[zone] === 'busy';

            const Icon = view.swaps[zone] ? ArrowLeftRight : Plus;

            return (
                <div
                    key={zone}
                    aria-hidden
                    data-testid={`drop-${zone}`}
                    className={cn(
                        'pointer-events-none absolute z-10 flex items-center justify-center rounded-lg border-2',
                        busy
                            ? 'size-8 border-dashed border-hud-faint-deco bg-hud-panel opacity-50'
                            : 'size-10 border-hud-accent bg-hud-panel text-hud-accent-fg ring-2 ring-[var(--palette-page)]'
                    )}
                    style={{
                        left: at.x * scale,
                        top: at.y * scale,
                        transform: `translate(${-ax * 100}%, ${-ay * 100}%)`,
                    }}
                >
                    {!busy && <Icon className="size-5" />}
                </div>
            );
        });
}
