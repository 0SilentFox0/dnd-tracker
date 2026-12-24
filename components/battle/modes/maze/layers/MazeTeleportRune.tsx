import { RING_RUNES, RUNE, SWIRL } from './maze-glyphs';

import { cellCenter, cellKey, UNIT } from '@/lib/utils/battle/grid';
import type { GridPoint } from '@/types/battle-grid';

/** `ringId`: the glow gradient in the layer's `defs`. */
export function MazeTeleportRune({
    cell,
    ringId,
}: {
    cell: GridPoint;
    ringId: string;
}) {
    const c = cellCenter(cell);

    return (
        <g
            data-maze-teleport={cellKey(cell)}
            className="maze-teleport"
            transform={`translate(${c.x} ${c.y})`}
        >
            <circle r={UNIT * 0.4} fill={`url(#${ringId})`} stroke="none" />
            <g className="maze-teleport-spin">
                <path
                    d={SWIRL}
                    fill="none"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    transform="scale(1.1) translate(0 -6)"
                    opacity={0.85}
                />
            </g>
            <circle
                r={UNIT * 0.36}
                className="maze-teleport-ring"
                fill="none"
                strokeWidth={7}
            />
            <circle
                r={UNIT * 0.36}
                fill="none"
                strokeWidth={2}
                opacity={0.9}
            />
            {RING_RUNES.map((a) => (
                <path
                    key={a}
                    d="M0,-41 v-6"
                    fill="none"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    transform={`rotate(${a}) translate(0 ${UNIT * 0.08})`}
                />
            ))}
            <path
                d={RUNE}
                fill="none"
                strokeWidth={2.5}
                strokeLinejoin="round"
                transform="scale(0.45)"
            />
        </g>
    );
}
