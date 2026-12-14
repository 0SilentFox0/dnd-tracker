'use client';

import { memo } from 'react';

import { cellPolygon, gridMetrics } from '@/lib/utils/battle/grid';
import type { GridKind, StartRect } from '@/types/battle-grid';

const SIDES = ['ally', 'enemy'] as const;

export const ZonesLayer = memo(function ZonesLayer({
    grid,
    zones,
}: {
    grid: GridKind;
    zones: Record<(typeof SIDES)[number], readonly StartRect[]>;
}) {
    const { cellRect } = gridMetrics(grid);

    return (
        <g data-zones-layer="" pointerEvents="none">
            {SIDES.flatMap((side) =>
                zones[side].map((r, i) => {
                    const common = {
                        'data-zone': side,
                        fill: `var(--${side})`,
                        fillOpacity: 0.14,
                        stroke: `var(--${side})`,
                        strokeOpacity: 0.7,
                        strokeWidth: 2,
                    };

                    if (grid === 'square') {
                        const a = cellRect({ x: r.x, y: r.y });

                        return (
                            <rect
                                key={`${side}:${i}`}
                                {...common}
                                x={a.x}
                                y={a.y}
                                vectorEffect="non-scaling-stroke"
                                width={r.w * a.width}
                                height={r.h * a.height}
                            />
                        );
                    }

                    const cells = Array.from({ length: r.w * r.h }, (_, n) =>
                        cellPolygon({ x: r.x + (n % r.w), y: r.y + Math.floor(n / r.w) }, grid)
                    );

                    return (
                        <g key={`${side}:${i}`} {...common} strokeWidth={1}>
                            {cells.map((points) => (
                                <polygon
                                    key={points}
                                    points={points}
                                    vectorEffect="non-scaling-stroke"
                                />
                            ))}
                        </g>
                    );
                })
            )}
        </g>
    );
});
