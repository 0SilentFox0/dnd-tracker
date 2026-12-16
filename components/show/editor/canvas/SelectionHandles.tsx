import type { SelectionFrame } from '@/lib/hooks/show';
import type { Handle } from '@/lib/utils/show/layers/geometry';

const CURSORS: Record<Handle, string> = {
    nw: 'nwse-resize',
    se: 'nwse-resize',
    ne: 'nesw-resize',
    sw: 'nesw-resize',
    p0: 'move',
    p1: 'move',
};

const pct = (v: number) => `${v * 100}%`;

export function SelectionHandles({ frame }: { frame: SelectionFrame }) {
    const { box, handles } = frame;

    return (
        <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 size-full overflow-visible text-hud-accent"
        >
            <rect
                x={pct(box.x)}
                y={pct(box.y)}
                width={pct(box.w)}
                height={pct(box.h)}
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeDasharray="5 4"
            />
            {handles.map((h) => (
                <circle
                    key={h.id}
                    data-handle={h.id}
                    cx={pct(h.at[0])}
                    cy={pct(h.at[1])}
                    r={6}
                    fill="currentColor"
                    stroke="var(--hud-panel)"
                    strokeWidth={1.5}
                    style={{ pointerEvents: 'all', cursor: CURSORS[h.id] }}
                />
            ))}
        </svg>
    );
}
