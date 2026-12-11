'use client';

import { useTranslations } from 'next-intl';
import { Flame, Lamp, type LucideIcon, Moon } from 'lucide-react';

import { MAZE_LIGHT_PRESETS } from '@/lib/constants/battle';
import type { MazeTools } from '@/lib/hooks/battle/modes/maze';
import { UNIT } from '@/lib/utils/battle/grid';
import type { MazeLight } from '@/types/battle-grid';

const R = 24;

const ICON = 30;

const PRESET_ICONS = {
    torch: Flame,
    lantern: Lamp,
    moon: Moon,
} as const satisfies Record<keyof typeof MAZE_LIGHT_PRESETS, LucideIcon>;

type PresetId = keyof typeof PRESET_ICONS;

const presetOf = (l: MazeLight): PresetId =>
    (Object.keys(MAZE_LIGHT_PRESETS) as PresetId[]).find(
        (id) =>
            MAZE_LIGHT_PRESETS[id].intensity === l.intensity &&
            MAZE_LIGHT_PRESETS[id].flicker === l.flicker
    ) ?? 'torch';

export function MazeLampMarkers({
    tools,
    rotated,
}: {
    tools: MazeTools;
    rotated: boolean;
}) {
    const t = useTranslations('battleDm.maze.look');

    const lights = tools.look.current.lights ?? [];

    if (lights.length === 0) return null;

    const clickable = tools.state.tool === 'light';

    return (
        <g data-maze-lamps="" pointerEvents={clickable ? undefined : 'none'}>
            {lights.map((l) => {
                const id = presetOf(l);

                const Icon = PRESET_ICONS[id];

                const cx = l.x * UNIT + UNIT / 2;

                const cy = l.y * UNIT + UNIT / 2;

                return (
                    <g
                        key={`${l.x}:${l.y}`}
                        data-maze-lamp={`${l.x}:${l.y}`}
                        role={clickable ? 'button' : undefined}
                        aria-label={clickable ? t(id) : undefined}
                        transform={
                            rotated ? `rotate(-90 ${cx} ${cy})` : undefined
                        }
                        style={clickable ? { cursor: 'pointer' } : undefined}
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                            e.stopPropagation();
                            tools.look.clickLight({ x: l.x, y: l.y });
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
