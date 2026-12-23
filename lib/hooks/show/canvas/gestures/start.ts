import { toolBlocked } from '../layer-gestures';
import type { GestureContext, GestureSession, Press } from './context';
import { startSelect } from './edit';
import { startErase } from './erase';
import { isInkTool, type LineStart, startInk } from './ink';
import { startText } from './text';
import { isZoneTool, startZone } from './zone';

import { layerBudget } from '@/lib/utils/show/layers/budget';

export function startGesture(
    c: GestureContext,
    press: Press,
    lineStart: LineStart
): GestureSession | null {
    const { tool } = c.tools;

    if (toolBlocked(tool, layerBudget(c.slide), !!c.drawLayerId)) {
        c.ui.notify('layers');

        return null;
    }

    if (isInkTool(tool)) return startInk(c, tool, press, lineStart);

    if (isZoneTool(tool)) return startZone(c, tool, press);

    switch (tool) {
        case 'text':
            return startText(press);
        case 'eraser':
            return startErase(c, press);
        case 'select':
            return startSelect(c, press);
        default:
            return null;
    }
}
