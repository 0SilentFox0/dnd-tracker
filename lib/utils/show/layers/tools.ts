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

export const hotkeyLabel = (code: string) => code.replace(/^Key/, '');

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
