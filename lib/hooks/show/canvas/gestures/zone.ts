import {
    POLY_CLOSE_PX,
    polyClose,
    type ZoneGesture,
    type ZoneOutcome,
    zoneRelease,
    type ZoneTool,
} from '../zone-gestures';
import type { GestureContext, GestureSession, Press } from './context';

import { type CanvasToolId, ZONE_TOOLS } from '@/lib/utils/show/layers/tools';

export const isZoneTool = (tool: CanvasToolId): tool is ZoneTool =>
    ZONE_TOOLS.has(tool);

function apply({ zones, ui }: GestureContext, o: ZoneOutcome) {
    zones.setDraft(o && 'draft' in o ? o.draft : null);

    if (o && 'layer' in o) ui.addLayer(o.layer);
    else if (o && 'picker' in o) zones.openPicker(o.picker);
}

export function startZone(
    { zones: { shape } }: GestureContext,
    tool: ZoneTool,
    { at, square }: Press
): GestureSession {
    const g: ZoneGesture = { tool, shape, from: at, to: at, square };

    return {
        move(_, to, shift) {
            g.to = to;
            g.square = shift;
        },
        show(c, active) {
            if (shape !== 'poly' && active)
                c.zones.setDraft({
                    kind: 'drag',
                    shape,
                    from: g.from,
                    to: g.to,
                    square: g.square,
                });
        },
        commit: (c, active) =>
            apply(
                c,
                zoneRelease(g, active, {
                    aspect: c.aspect,
                    draft: c.zones.draft,
                    closeTol: POLY_CLOSE_PX / c.frameWidth,
                })
            ),
        cancel(c) {
            if (shape !== 'poly') c.zones.setDraft(null);
        },
    };
}

export function closeZone(c: GestureContext) {
    const { tool } = c.tools;

    if (isZoneTool(tool)) apply(c, polyClose(tool, c.zones.draft));
}
