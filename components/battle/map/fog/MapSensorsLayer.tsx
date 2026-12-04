'use client';

import { memo } from 'react';
import { useTranslations } from 'next-intl';

import { cellCenter, unitOf } from '@/lib/utils/battle/grid';
import type { GridKind, GridPoint } from '@/types/battle-grid';

export interface SensorEye {
    id: string;
    centre: GridPoint;
    radius: number;
}

const EYE_R = unitOf(0.28);

export const MapSensorsLayer = memo(function MapSensorsLayer({
    eyes,
    grid,
}: {
    eyes: readonly SensorEye[];
    grid: GridKind;
}) {
    const t = useTranslations('battle.map.sensors');

    if (eyes.length === 0) return null;

    return (
        <g data-map-sensors="" pointerEvents="none">
            {eyes.map(({ id, centre, radius }) => {
                const { x, y } = cellCenter(centre, grid);

                return (
                    <g key={id} data-map-sensor={id} aria-label={t('eye')}>
                        <circle
                            cx={x}
                            cy={y}
                            r={unitOf(radius)}
                            fill="none"
                            stroke="currentColor"
                            strokeOpacity={0.7}
                            strokeWidth={2}
                            strokeDasharray="6 4"
                            vectorEffect="non-scaling-stroke"
                        />
                        <ellipse
                            cx={x}
                            cy={y}
                            rx={EYE_R}
                            ry={EYE_R * 0.6}
                            fill="#0b0b10"
                            stroke="#e6c35c"
                            strokeWidth={2}
                            vectorEffect="non-scaling-stroke"
                        />
                        <circle cx={x} cy={y} r={EYE_R * 0.32} fill="#e6c35c" />
                    </g>
                );
            })}
        </g>
    );
});
