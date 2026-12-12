'use client';

import { useTranslations } from 'next-intl';
import { Flame, Lamp, type LucideIcon, Moon } from 'lucide-react';

import { LOOK_LIGHT_PRESETS } from '@/lib/constants/battle';
import { cellCenter } from '@/lib/utils/battle/grid';
import type { GridKind, GridPoint, MapLight } from '@/types/battle-grid';

const R = 24;

const ICON = 30;

const PRESET_ICONS = {
    torch: Flame,
    lantern: Lamp,
    moon: Moon,
} as const satisfies Record<keyof typeof LOOK_LIGHT_PRESETS, LucideIcon>;

type PresetId = keyof typeof PRESET_ICONS;

const presetOf = (l: MapLight): PresetId =>
    (Object.keys(LOOK_LIGHT_PRESETS) as PresetId[]).find(
        (id) =>
            LOOK_LIGHT_PRESETS[id].intensity === l.intensity &&
            LOOK_LIGHT_PRESETS[id].flicker === l.flicker
    ) ?? 'torch';

export function LampMarkers({
    lights,
    grid,
    rotated,
    onPick,
}: {
    lights: readonly MapLight[];
    grid?: GridKind;
    rotated: boolean;
    onPick?: (p: GridPoint) => void;
}) {
    const t = useTranslations('battleDm.look');

    if (lights.length === 0) return null;

    const clickable = !!onPick;

    return (
        <g data-look-lamps="" pointerEvents={clickable ? undefined : 'none'}>
            {lights.map((l) => {
                const id = presetOf(l);

                const Icon = PRESET_ICONS[id];

                const { x: cx, y: cy } = cellCenter(l, grid);

                return (
                    <g
                        key={`${l.x}:${l.y}`}
                        data-look-lamp={`${l.x}:${l.y}`}
                        role={clickable ? 'button' : undefined}
                        aria-label={clickable ? t(id) : undefined}
                        transform={
                            rotated ? `rotate(-90 ${cx} ${cy})` : undefined
                        }
                        style={clickable ? { cursor: 'pointer' } : undefined}
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                            e.stopPropagation();
                            onPick?.({ x: l.x, y: l.y });
                        }}
                    >
                        <circle
                            cx={cx}
                            cy={cy}
                            r={R}
                            fill="rgba(0,0,0,.65)"
                            stroke={l.color}
                            strokeWidth={3}
                            vectorEffect="non-scaling-stroke"
                        />
                        <Icon
                            x={cx - ICON / 2}
                            y={cy - ICON / 2}
                            width={ICON}
                            height={ICON}
                            color={l.color}
                            fill={id === 'torch' ? l.color : 'none'}
                            strokeWidth={2}
                            pointerEvents="none"
                        />
                    </g>
                );
            })}
        </g>
    );
}
