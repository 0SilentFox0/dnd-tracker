'use client';

import type { PointerEvent } from 'react';

import { CanvasToolPalette } from './CanvasToolPalette';
import { InkStyleBar } from './InkStyleBar';
import { LayerEditSurface } from './LayerEditSurface';
import { ZoneStyleBar } from './ZoneStyleBar';

import { SlideFace } from '@/components/show/face/SlideFace';
import type { LayerEditing } from '@/lib/hooks/show';
import { DRAW_TOOLS, ZONE_TOOLS } from '@/lib/utils/show/layers/tools';
import type { Slide } from '@/types/show';

const focusScope = (e: PointerEvent<HTMLElement>) => {
    if (!(e.target as Element).closest('input, button'))
        e.currentTarget.focus({ preventScroll: true });
};

export function CanvasEditor({
    slide,
    edit,
}: {
    slide: Slide;
    edit: LayerEditing;
}) {
    const { face, tools } = edit;

    return (
        <div
            tabIndex={-1}
            onKeyDown={edit.onKey}
            onPointerDown={focusScope}
            className="flex min-w-0 items-start gap-2 outline-none"
        >
            <div className="shrink-0">
                <CanvasToolPalette
                    edit={edit}
                    options={
                        DRAW_TOOLS.has(tools.tool) ? (
                            <InkStyleBar tools={tools} />
                        ) : ZONE_TOOLS.has(tools.tool) ? (
                            <ZoneStyleBar zones={edit.zones} />
                        ) : null
                    }
                />
            </div>
            <div className="hud-frame min-w-0 flex-1 rounded-lg p-2 [--hud-accent:var(--hud-muted)] lg:w-[min(calc(100cqw-7rem),calc((100cqh-3.5rem)*16/9+1rem))] lg:flex-none">
                <div className="show-stage relative aspect-video w-full overflow-hidden rounded-sm">
                    <SlideFace
                        slide={slide}
                        variant="canvas"
                        edit={{
                            ...face,
                            surface: <LayerEditSurface edit={edit} />,
                        }}
                    />
                </div>
            </div>
        </div>
    );
}
