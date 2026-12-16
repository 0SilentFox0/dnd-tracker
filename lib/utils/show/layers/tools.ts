export type CanvasToolId =
    | 'select'
    | 'pen'
    | 'line'
    | 'arrow'
    | 'rect'
    | 'ellipse'
    | 'text'
    | 'eraser'
    | 'overlay';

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
