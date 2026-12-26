import { GLYPHS } from './maze-glyphs';

import { cellCenter, cellKey } from '@/lib/utils/battle/grid';
import type { GridPoint, MazeMark } from '@/types/battle/grid';

export function MazeMarkGlyph({
    cell,
    mark,
    rotated,
}: {
    cell: GridPoint;
    mark: MazeMark;
    rotated: boolean;
}) {
    const c = cellCenter(cell);

    const { d, turn, stroke } = GLYPHS[mark.symbol];

    // the arrow points to the maze side, so it rotates with a rotated map; other glyphs stay upright
    const angle = turn ?? (rotated ? -90 : 0);

    const transform = `translate(${c.x} ${c.y})${angle ? ` rotate(${angle})` : ''}`;

    return (
        <g
            data-maze-mark={cellKey(cell)}
            data-mark-symbol={mark.symbol}
            transform={transform}
            style={{ color: mark.color }}
            className="maze-mark"
        >
            {stroke ? (
                <path
                    d={d}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={7}
                    strokeLinecap="round"
                />
            ) : (
                <path d={d} fill="currentColor" fillRule="evenodd" />
            )}
        </g>
    );
}
