import type { ZoneShape } from '@/types/media/show-layers';

export type CanvasToolId =
    | 'select'
    | 'pen'
    | 'line'
    | 'arrow'
    | 'rect'
    | 'ellipse'
    | 'text'
    | 'eraser'
    | 'overlay'
    | 'zoneEffect'
    | 'zoneReveal';

export const CANVAS_TOOL_KEYS: Record<CanvasToolId, string> = {
    select: 'KeyV',
    pen: 'KeyP',
    line: 'KeyL',
    arrow: 'KeyA',
    rect: 'KeyR',
    ellipse: 'KeyO',
    text: 'KeyT',
    eraser: 'KeyE',
    overlay: 'KeyI',
    zoneEffect: 'KeyZ',
    zoneReveal: 'KeyH',
};

export const toolForCode = (code: string): CanvasToolId | null =>
    (Object.keys(CANVAS_TOOL_KEYS) as CanvasToolId[]).find(
        (id) => CANVAS_TOOL_KEYS[id] === code
    ) ?? null;

export const hotkeyLabel = (code: string) => code.replace(/^(Key|Digit)/, '');

export const DRAW_TOOLS: ReadonlySet<CanvasToolId> = new Set([
    'pen',
    'line',
    'arrow',
    'rect',
    'ellipse',
    'text',
]);

export const ZONE_TOOLS: ReadonlySet<CanvasToolId> = new Set([
    'zoneEffect',
    'zoneReveal',
]);

export const ANIMATE_KEY = 'KeyM';

export const ZONE_SHAPE_KEYS: Record<ZoneShape, string> = {
    rect: 'Digit1',
    ellipse: 'Digit2',
    poly: 'Digit3',
};

export const shapeForCode = (code: string): ZoneShape | null =>
    (Object.keys(ZONE_SHAPE_KEYS) as ZoneShape[]).find(
        (s) => ZONE_SHAPE_KEYS[s] === code
    ) ?? null;
