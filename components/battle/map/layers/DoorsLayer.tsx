'use client';

import { memo, useId } from 'react';
import { useTranslations } from 'next-intl';

import { edgeBar } from '../edges/edge-geometry';

import { UNIT } from '@/lib/utils/battle/grid';
import { WALL_THICKNESS } from '@/lib/utils/canvas/map-art/paint-walls';
import type { BattleMapConfig, DoorState, GridKind } from '@/types/battle-grid';

const MIN_HIT_PX = 30;

export function doorCentre(
    edge: string,
    grid: GridKind
): { x: number; y: number } {
    const { cx, cy } = edgeBar(grid, edge);

    return { x: cx, y: cy };
}

interface DoorsLayerProps {
    doors: NonNullable<BattleMapConfig['doors']>;
    grid: GridKind;
    pxPerUnit: number;
    rotated: boolean;
    showLock: boolean;
    thickness?: number;
    onPress?: (edge: string, door: DoorState) => void;
}

/** Door glyphs on cell edges; the hit circle is at least 30px wide so it works under a finger. */
const IRON = '#3a3d42';

const FRAME = '#2a2621';

const INK = '#0e0b08';

function Padlock({ x, y, size }: { x: number; y: number; size: number }) {
    const w = size * 0.7;

    return (
        <g transform={`translate(${x} ${y})`}>
            <path
                d={`M${-w * 0.28},${-w * 0.1} V${-w * 0.42} a${w * 0.28},${w * 0.28} 0 0 1 ${w * 0.56},0 V${-w * 0.1}`}
                fill="none"
                stroke={IRON}
                strokeWidth={size * 0.12}
            />
            <rect
                x={-w / 2}
                y={-w * 0.1}
                width={w}
                height={w * 0.7}
                rx={size * 0.08}
                fill={IRON}
                stroke={INK}
                strokeWidth={1.5}
                vectorEffect="non-scaling-stroke"
            />
            <circle cy={w * 0.18} r={size * 0.07} fill={INK} />
            <rect
                x={-size * 0.025}
                y={w * 0.18}
                width={size * 0.05}
                height={size * 0.16}
                fill={INK}
            />
        </g>
    );
}

interface DoorBodyProps {
    length: number;
    thick: number;
    open: boolean;
    wood: string;
}

function Jamb({ x, thick }: { x: number; thick: number }) {
    return (
        <rect
            x={x - thick * 0.55}
            y={-thick * 0.85}
            width={thick * 1.1}
            height={thick * 1.7}
            rx={thick * 0.15}
            fill={FRAME}
            stroke={INK}
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
        />
    );
}

function Leaf({ length, thick, wood }: Omit<DoorBodyProps, 'open'>) {
    const planks = Math.max(3, Math.round(length / (thick * 1.6)));

    const rivet = thick * 0.09;

    return (
        <g>
            <rect
                x={-length / 2}
                y={-thick / 2}
                width={length}
                height={thick}
                rx={thick * 0.12}
                fill={`url(#${wood})`}
                stroke={INK}
                strokeWidth={1.5}
                vectorEffect="non-scaling-stroke"
            />
            {Array.from({ length: planks - 1 }, (_, i) => (
                <line
                    key={i}
                    x1={-length / 2 + ((i + 1) * length) / planks}
                    x2={-length / 2 + ((i + 1) * length) / planks}
                    y1={-thick / 2}
                    y2={thick / 2}
                    stroke="rgba(0,0,0,.4)"
                    strokeWidth={1}
                    vectorEffect="non-scaling-stroke"
                />
            ))}
            {[-0.18, 0.02, 0.2].map((f) => (
                <line
                    key={f}
                    x1={-length / 2 + thick * 0.3}
                    x2={length / 2 - thick * 0.3}
                    y1={f * thick}
                    y2={f * thick + thick * 0.04}
                    stroke="rgba(40,20,5,.32)"
                    strokeWidth={0.8}
                    vectorEffect="non-scaling-stroke"
                />
            ))}
            {[-0.3, 0.3].map((f) => (
                <g key={f}>
                    <rect
                        x={f * length - thick * 0.18}
                        y={-thick / 2}
                        width={thick * 0.36}
                        height={thick}
                        fill={IRON}
                        stroke={INK}
                        strokeWidth={1}
                        vectorEffect="non-scaling-stroke"
                    />
                    {[-0.3, 0.3].map((r) => (
                        <circle
                            key={r}
                            cx={f * length}
                            cy={r * thick}
                            r={rivet}
                            fill="#8d9096"
                        />
                    ))}
                </g>
            ))}
        </g>
    );
}

function DoorBody({ length, thick, open, wood }: DoorBodyProps) {
    if (!open)
        return (
            <g>
                <rect
                    x={-length / 2 - thick * 0.15}
                    y={-thick * 0.75}
                    width={length + thick * 0.3}
                    height={thick * 1.5}
                    rx={thick * 0.2}
                    fill={FRAME}
                    stroke={INK}
                    strokeWidth={1.5}
                    vectorEffect="non-scaling-stroke"
                />
                <Leaf length={length - thick * 0.6} thick={thick} wood={wood} />
            </g>
        );

    const leaf = (length - thick * 1.1) * 0.9;

    const hinge = -length / 2 + thick * 0.55;

    return (
        <g>
            <Jamb x={-length / 2} thick={thick} />
            <Jamb x={length / 2} thick={thick} />
            <g transform={`translate(${hinge} 0) rotate(-72)`}>
                <g transform={`translate(${leaf / 2} ${thick * 0.35})`} opacity={0.35}>
                    <rect
                        x={-leaf / 2}
                        y={-thick * 0.3}
                        width={leaf}
                        height={thick * 0.6}
                        fill="#000"
                    />
                </g>
                <g transform={`translate(${leaf / 2} 0) scale(1 0.7)`}>
                    <Leaf length={leaf} thick={thick} wood={wood} />
                </g>
            </g>
        </g>
    );
}

export const DoorsLayer = memo(function DoorsLayer({
    doors,
    grid,
    pxPerUnit,
    rotated,
    showLock,
    thickness = WALL_THICKNESS,
    onPress,
}: DoorsLayerProps) {
    const t = useTranslations('battle.map.doors');

    const wood = `door-wood-${useId().replace(/:/g, '')}`;

    const thick = UNIT * thickness * 1.35;

    const hit = Math.max(UNIT * 0.22, MIN_HIT_PX / 2 / pxPerUnit);

    return (
        <g data-map-doors="" pointerEvents={onPress ? undefined : 'none'}>
            <defs>
                <linearGradient id={wood} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#a8723a" />
                    <stop offset="50%" stopColor="#855526" />
                    <stop offset="100%" stopColor="#5e3a18" />
                </linearGradient>
            </defs>
            {Object.entries(doors).map(([edge, door]) => {
                const bar = edgeBar(grid, edge);

                const { cx: x, cy: y } = bar;

                const LEAF = bar.length;

                const locked = showLock && !door.open && door.locked;

                const label = locked
                    ? t('stateLocked')
                    : door.open
                      ? t('stateOpen')
                      : t('stateClosed');

                return (
                    <g
                        key={edge}
                        data-map-door={edge}
                        data-door-open={door.open ? '' : undefined}
                    >
                        <g
                            transform={`translate(${x} ${y}) rotate(${bar.angle})`}
                            pointerEvents="none"
                        >
                            <DoorBody
                                length={LEAF}
                                thick={thick}
                                open={!!door.open}
                                wood={wood}
                            />
                        </g>
                        {locked && (
                            <g
                                data-door-lock=""
                                pointerEvents="none"
                                transform={
                                    rotated
                                        ? `rotate(-90 ${x} ${y})`
                                        : undefined
                                }
                            >
                                <Padlock x={x} y={y} size={thick * 2.2} />
                            </g>
                        )}
                        {onPress && (
                            <circle
                                data-door-hit={edge}
                                role="button"
                                aria-label={label}
                                cx={x}
                                cy={y}
                                r={hit}
                                fill="transparent"
                                pointerEvents="all"
                                style={{ cursor: 'pointer' }}
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onPress(edge, door);
                                }}
                            >
                                <title>{label}</title>
                            </circle>
                        )}
                    </g>
                );
            })}
        </g>
    );
});
