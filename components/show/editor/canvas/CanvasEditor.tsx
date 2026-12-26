'use client';

import type { PointerEvent } from 'react';

import { CanvasFrame } from './CanvasFrame';
import { CanvasToolPalette } from './CanvasToolPalette';
import { InkStyleBar } from './InkStyleBar';
import { LayerEditSurface } from './LayerEditSurface';
import { ZoneStyleBar } from './ZoneStyleBar';

import { SlideFace } from '@/components/show/face/SlideFace';
import { useSuppressSingleKeys } from '@/lib/hooks/common';
import type { LayerEditing } from '@/lib/hooks/show';
import { DRAW_TOOLS, ZONE_TOOLS } from '@/lib/utils/show/layers/tools';
import type { Slide } from '@/types/media/show';

const focusScope = (e: PointerEvent<HTMLElement>) => {
    if (!(e.target as Element).closest('input, button'))
        e.currentTarget.focus({ preventScroll: true });
};

export function CanvasEditor({
    slide,
    edit,
    fill = false,
}: {
    slide: Slide;
    edit: LayerEditing;
    fill?: boolean;
}) {
    const { face, tools } = edit;

    useSuppressSingleKeys();

    return (
        <div
            tabIndex={-1}
            onKeyDown={edit.onKey}
            onPointerDown={focusScope}
            className="flex min-h-0 min-w-0 gap-3 outline-none lg:h-full"
        >
            <div className="relative z-10 shrink-0 self-start">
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
            <CanvasFrame fill={fill}>
                <SlideFace
                    slide={slide}
                    variant="canvas"
                    edit={{
                        ...face,
                        surface: <LayerEditSurface edit={edit} />,
                    }}
                />
            </CanvasFrame>
        </div>
    );
}
