'use client';

import { memo } from 'react';

import type { ArtPreviewState } from '../battle-map-types';
import { svgPoint } from './svg-point';

import { usePointerDrag } from '@/lib/hooks/common';
import { unitOf } from '@/lib/utils/battle/grid';
import type { MapArtLight } from '@/types/maps/battle-map';

interface Props {
    lights: MapArtLight[];
    editing: NonNullable<ArtPreviewState['lights']>;
}

const HANDLE_R = unitOf(0.25);

function LightHandle({
    light,
    selected,
    editing,
}: {
    light: MapArtLight;
    selected: boolean;
    editing: Props['editing'];
}) {
    const { select, move } = editing;

    const { handlers } = usePointerDrag<SVGCircleElement>({
        onStart: (e) => {
            e.stopPropagation();
            select(light.id);
        },
        onMove: (_, e) => {
            const at = svgPoint(e);

            if (at) move(light.id, at);
        },
    });

    return (
        <circle
            data-art-light={light.id}
            cx={light.x}
            cy={light.y}
            r={HANDLE_R}
            fill={light.color}
            stroke="#fff"
            strokeWidth={selected ? 3 : 1.5}
            style={{ cursor: 'grab', touchAction: 'none' }}
            {...handlers}
        />
    );
}

export const ArtLightsLayer = memo(function ArtLightsLayer({ lights, editing }: Props) {
    const { selectedId } = editing;

    return (
        <g data-art-lights="">
            {lights.map((l) => (
                <g key={l.id}>
                    {l.id === selectedId && (
                        <circle
                            cx={l.x}
                            cy={l.y}
                            r={l.radius}
                            fill="none"
                            stroke={l.color}
                            strokeDasharray="8 6"
                            strokeWidth={2}
                            pointerEvents="none"
                        />
                    )}
                    <LightHandle
                        light={l}
                        selected={l.id === selectedId}
                        editing={editing}
                    />
                </g>
            ))}
        </g>
    );
});
