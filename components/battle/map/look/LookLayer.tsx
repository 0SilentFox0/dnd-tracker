'use client';

import { memo } from 'react';

import { STROKE_COLORS } from '../constants';
import { LampMarkers } from './LampMarkers';

import type { LookEditing } from '@/lib/hooks/battle';
import { cellPolygon, parseCellKey } from '@/lib/utils/battle/grid';
import type { GridKind } from '@/types/battle-grid';

export const LookLayer = memo(function LookLayer({
    grid,
    editing: { lights, picked, pending },
    rotated,
}: {
    grid: GridKind;
    editing: LookEditing;
    rotated: boolean;
}) {
    return (
        <g data-look-layer="" pointerEvents="none">
            <LampMarkers lights={lights} grid={grid} rotated={rotated} />
            {picked && (
                <polygon
                    data-look-picked=""
                    points={cellPolygon(picked, grid)}
                    fill={STROKE_COLORS.fill}
                    stroke={STROKE_COLORS.stroke}
                    strokeWidth={2}
                    vectorEffect="non-scaling-stroke"
                />
            )}
            {[...pending.keys()].map((k) => (
                <polygon
                    key={k}
                    data-look-pending={k}
                    points={cellPolygon(parseCellKey(k), grid)}
                    fill={STROKE_COLORS.pendingFill}
                    stroke={STROKE_COLORS.stroke}
                    strokeOpacity={0.6}
                    strokeWidth={1.5}
                    strokeDasharray="6 4"
                    vectorEffect="non-scaling-stroke"
                />
            ))}
        </g>
    );
});
