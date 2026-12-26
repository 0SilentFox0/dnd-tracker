import {
    ARCH_JOINTS,
    ARCH_OPENING,
    ARCH_RUNES,
    ARCH_STONE,
    SWIRL,
} from './maze-glyphs';

import { cellCenter, cellKey } from '@/lib/utils/battle/grid';
import type { GridPoint } from '@/types/battle/grid';

interface Props {
    cell: GridPoint;
    rotated: boolean;
    /** ids of the portal gradient and of the opening clip in the layer's `defs` */
    portalId: string;
    clipId: string;
}

export function MazeExitArch({ cell, rotated, portalId, clipId }: Props) {
    const c = cellCenter(cell);

    return (
        <g
            className="maze-exit"
            data-maze-exit={cellKey(cell)}
            transform={`translate(${c.x} ${c.y})${rotated ? ' rotate(-90)' : ''}`}
        >
            <path d={ARCH_OPENING} fill={`url(#${portalId})`} />
            <g clipPath={`url(#${clipId})`}>
                <circle
                    className="maze-exit-pulse"
                    cy={5}
                    r={20}
                    fill="var(--maze-exit-core)"
                    opacity={0.4}
                />
                <g transform="scale(0.7)"><path
                    className="maze-exit-swirl maze-exit-swirl-back"
                    d={SWIRL}
                    fill="none"
                    stroke="var(--maze-exit-glow)"
                    strokeWidth={2}
                    strokeLinecap="round"
                    opacity={0.6}
                /></g>
                <path
                    className="maze-exit-swirl"
                    d={SWIRL}
                    fill="none"
                    stroke="var(--maze-exit-core)"
                    strokeWidth={3}
                    strokeLinecap="round"
                    opacity={0.85}
                />
            </g>
            <path
                d={ARCH_STONE}
                fill="var(--maze-arch-stone)"
                stroke="var(--maze-arch-edge)"
                strokeWidth={3}
                strokeLinejoin="round"
            />
            <path
                d={ARCH_JOINTS}
                fill="none"
                stroke="var(--maze-arch-edge)"
                strokeOpacity={0.55}
                strokeWidth={1.5}
            />
            {ARCH_RUNES.map((d) => (
                <path
                    key={d}
                    d={d}
                    fill="none"
                    stroke="var(--maze-exit-glow)"
                    strokeWidth={2}
                    strokeLinecap="round"
                    opacity={0.8}
                />
            ))}
        </g>
    );
}
