interface BrushCursorProps {
    at: { x: number; y: number };
    diameter: number;
    dashed: boolean;
}

export function BrushCursor({ at, diameter, dashed }: BrushCursorProps) {
    return (
        <div
            data-brush-cursor
            aria-hidden
            className="pointer-events-none absolute rounded-full border border-hud-text"
            style={{
                left: at.x - diameter / 2,
                top: at.y - diameter / 2,
                width: diameter,
                height: diameter,
                borderStyle: dashed ? 'dashed' : 'solid',
                boxShadow: '0 0 0 1px rgb(0 0 0 / 0.7), inset 0 0 0 1px rgb(0 0 0 / 0.7)',
            }}
        />
    );
}
