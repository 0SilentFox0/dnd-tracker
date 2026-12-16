'use client';

import { EffectPicker } from './EffectPicker';
import { SelectionHandles } from './SelectionHandles';
import { TextShapeEditor } from './TextShapeEditor';
import { ZoneDraft } from './ZoneDraft';

import type { LayerEditing } from '@/lib/hooks/show';
import { cn } from '@/lib/utils';
import type { CanvasToolId } from '@/lib/utils/show/layers/tools';

const CURSORS: Record<CanvasToolId, string> = {
    select: 'cursor-default',
    pen: 'cursor-crosshair',
    line: 'cursor-crosshair',
    arrow: 'cursor-crosshair',
    rect: 'cursor-crosshair',
    ellipse: 'cursor-crosshair',
    text: 'cursor-text',
    eraser: 'cursor-cell',
    overlay: 'cursor-default',
    zoneEffect: 'cursor-crosshair',
    zoneReveal: 'cursor-crosshair',
};

export function LayerEditSurface({ edit }: { edit: LayerEditing }) {
    const { bind, handlers, selection } = edit.surface;

    const { tool } = edit.tools;

    return (
        <div
            ref={bind}
            data-layer-surface
            className={cn(
                'absolute inset-0 touch-none',
                CURSORS[tool]
            )}
            {...handlers}
        >
            {selection && <SelectionHandles frame={selection} />}
            <ZoneDraft edit={edit} />
            <TextShapeEditor edit={edit} />
            <EffectPicker edit={edit} />
        </div>
    );
}
