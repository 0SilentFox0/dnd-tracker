'use client';

import { memo, useId } from 'react';

import { ARCH_OPENING } from './maze-glyphs';
import { MazeExitArch } from './MazeExitArch';
import { MazeMarkGlyph } from './MazeMarkGlyph';
import { MazeTeleportRune } from './MazeTeleportRune';

import {
    cellCenter,
    cellKey,
    parseCellKey,
    UNIT,
} from '@/lib/utils/battle/grid';
import { MazeView } from '@/lib/utils/battle/modes/maze';
import type { BattleMapConfig } from '@/types/battle-grid';

interface Props {
    map: BattleMapConfig;
    view: MazeView | null | undefined;
    rotated: boolean;
}

export const MazeFeaturesLayer = memo(function MazeFeaturesLayer({
    map,
    view,
    rotated,
}: Props) {
    const ids = useId().replace(/:/g, '');

    const maze = map.maze;

    if (!maze) return null;

    const visible = (key: string) => !view?.cells || view.cells.has(key);

    const fog = view && !view.showFog ? [] : maze.fog.filter(visible);

    const exit =
        maze.exit && (!view || view.showExit) && visible(cellKey(maze.exit))
            ? maze.exit
            : null;

    const runes = maze.teleports.flatMap((pair) =>
        pair.filter((p) => visible(cellKey(p)))
    );

    const links = !view || view.showTeleportLinks ? maze.teleports : [];

    const marks = Object.entries(maze.marks).filter(([key]) => visible(key));

    const starts = maze.moved ? [] : (maze.starts ?? []).filter(visible);

    const blurId = `maze-fog-${ids}`;

    const portalId = `maze-exit-${ids}`;

    const ringId = `maze-ring-${ids}`;

    const clipId = `maze-exit-clip-${ids}`;

    return (
        <g pointerEvents="none" data-maze-features="">
            <defs>
                <filter
                    id={blurId}
                    x="-50%"
                    y="-50%"
                    width="200%"
                    height="200%"
                >
                    <feGaussianBlur stdDeviation={UNIT * 0.12} />
                </filter>
                <radialGradient id={portalId} cx="50%" cy="45%" r="60%">
                    <stop offset="0%" stopColor="var(--maze-exit-core)" />
                    <stop offset="55%" stopColor="var(--maze-exit-glow)" />
                    <stop offset="100%" stopColor="var(--maze-exit-deep)" />
                </radialGradient>
                <radialGradient id={ringId}>
                    <stop offset="0%" stopColor="var(--maze-rune)" stopOpacity={0.55} />
                    <stop offset="70%" stopColor="var(--maze-rune)" stopOpacity={0.18} />
                    <stop offset="100%" stopColor="var(--maze-rune)" stopOpacity={0} />
                </radialGradient>
                <clipPath id={clipId}>
                    <path d={ARCH_OPENING} />
                </clipPath>
            </defs>
            {starts.map((key) => {
                const p = parseCellKey(key);

                return (
                    <rect
                        key={`s${key}`}
                        className="maze-start"
                        data-maze-start={key}
                        x={p.x * UNIT}
                        y={p.y * UNIT}
                        width={UNIT}
                        height={UNIT}
                    />
                );
            })}
            <g filter={`url(#${blurId})`}>
                {fog.map((key) => {
                    const p = parseCellKey(key);

                    return (
                        <rect
                            key={key}
                            className="maze-fog"
                            data-maze-fog={key}
                            x={p.x * UNIT}
                            y={p.y * UNIT}
                            width={UNIT}
                            height={UNIT}
                        />
                    );
                })}
            </g>
            {exit && (
                <MazeExitArch
                    cell={exit}
                    rotated={rotated}
                    portalId={portalId}
                    clipId={clipId}
                />
            )}
            {links.map(([a, b]) => {
                const [ca, cb] = [cellCenter(a), cellCenter(b)];

                return (
                    <line
                        key={`l${cellKey(a)}`}
                        className="maze-teleport-link"
                        data-maze-link={`${cellKey(a)}>${cellKey(b)}`}
                        x1={ca.x}
                        y1={ca.y}
                        x2={cb.x}
                        y2={cb.y}
                        strokeDasharray="14 12"
                    />
                );
            })}
            {runes.map((p) => (
                <MazeTeleportRune
                    key={`r${cellKey(p)}`}
                    cell={p}
                    ringId={ringId}
                />
            ))}
            {marks.map(([key, mark]) => (
                <MazeMarkGlyph
                    key={`m${key}`}
                    cell={parseCellKey(key)}
                    mark={mark}
                    rotated={rotated}
                />
            ))}
        </g>
    );
});
