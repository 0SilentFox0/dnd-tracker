import type { PointerEvent } from 'react';

import { svgPoint } from './svg-point';

import { stampDef } from '@/lib/constants/map-art/stamps';
import type { useStampSelection } from '@/lib/hooks/battle-maps';
import { unitOf } from '@/lib/utils/battle/grid';
import {
    fromStampLocal,
    stampBox,
    stampCorners,
} from '@/lib/utils/battle/map-art/stamps/geometry';
import type { MapArtStamp } from '@/types/maps/battle-map';

const HANDLE_R = unitOf(0.14);

const ROTATE_OFFSET = unitOf(0.6);

const ACCENT = '#f5c542';

interface Props {
    stamp: MapArtStamp;
    selection: Pick<
        ReturnType<typeof useStampSelection>,
        'onRotateHandle' | 'onScaleHandle' | 'onPointerUp'
    >;
}

/** Dashed outline of the selected stamp with its rotate and scale handles. */
export function StampFrame({ stamp, selection }: Props) {
    const def = stampDef(stamp.asset);

    if (!def) return null;

    const box = stampBox(stamp, def);

    const corners = stampCorners(box);

    const rotHandle = fromStampLocal(box, 0, -box.h / 2 - ROTATE_OFFSET);

    const topMid = fromStampLocal(box, 0, -box.h / 2);

    const handleProps = (
        onMove: (at: { x: number; y: number }, shift: boolean) => void
    ) => ({
        style: { cursor: 'grab', touchAction: 'none' as const },
        onPointerDown: (e: PointerEvent<SVGElement>) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture?.(e.pointerId);
        },
        onPointerMove: (e: PointerEvent<SVGElement>) => {
            if (!e.currentTarget.hasPointerCapture?.(e.pointerId)) return;

            const at = svgPoint(e);

            if (at) onMove(at, e.shiftKey);
        },
        onPointerUp: (e: PointerEvent<SVGElement>) => {
            e.currentTarget.releasePointerCapture?.(e.pointerId);
            selection.onPointerUp();
        },
    });

    return (
        <g data-art-stamp-selection="">
            <polygon
                points={corners.map((c) => c.join(',')).join(' ')}
                fill="none"
                stroke={ACCENT}
                strokeWidth={2}
                strokeDasharray="8 6"
                pointerEvents="none"
            />
            <line
                x1={topMid.x}
                y1={topMid.y}
                x2={rotHandle.x}
                y2={rotHandle.y}
                stroke={ACCENT}
                strokeWidth={2}
                pointerEvents="none"
            />
            <circle
                data-art-stamp-rotate=""
                cx={rotHandle.x}
                cy={rotHandle.y}
                r={HANDLE_R}
                fill={ACCENT}
                stroke="#fff"
                strokeWidth={1.5}
                {...handleProps((at, shift) =>
                    selection.onRotateHandle(at, { shiftKey: shift })
                )}
            />
            <rect
                data-art-stamp-scale=""
                x={corners[2][0] - HANDLE_R}
                y={corners[2][1] - HANDLE_R}
                width={HANDLE_R * 2}
                height={HANDLE_R * 2}
                fill={ACCENT}
                stroke="#fff"
                strokeWidth={1.5}
                {...handleProps((at) => selection.onScaleHandle(at))}
            />
        </g>
    );
}
