'use client';

import { memo, useMemo } from 'react';
import { Flame } from 'lucide-react';

import {
    BLOCKED_HATCH_ID,
    DIFFICULT_HATCH_ID,
    FLAME_ID,
    FLAME_SIZE,
    GRID_COLORS,
    HATCH_ID,
    HAZARD_GRADIENT_ID,
    inWindow,
    TERRAIN_FILL,
    ZONE_FILL,
} from './grid-style';

import { BLOCKED_LOOK } from '@/lib/constants/map-art/blocked-look';
import {
    cellCenter,
    gridOf,
    type GridWindow,
    isDamagingCell,
    parseCellKey,
    regionFillPath,
    regionOutlinePath,
    unitOf,
} from '@/lib/utils/battle/grid';
import type { LightEmitter } from '@/lib/utils/battle/vision/light';
import { lightShade } from '@/lib/utils/battle/vision/shade';
import type { BattleMapConfig } from '@/types/battle-grid';

const NO_KEYS: string[] = [];

interface TerrainGroups {
    wall: string[];
    barrier: string[];
    difficultKind: string[];
    difficult: string[];
    obscured: string[];
    zone: string[];
    damaging: string[];
    timed: string[];
}

function groupTerrain(
    terrain: BattleMapConfig['terrain'],
    blocked: ReadonlySet<string>
): TerrainGroups {
    const g: TerrainGroups = {
        wall: [],
        barrier: [],
        difficultKind: [],
        difficult: [],
        obscured: [],
        zone: [],
        damaging: [],
        timed: [],
    };

    if (!terrain) return g;

    for (const [key, cell] of Object.entries(terrain)) {
        if (blocked.has(key)) continue;

        if (cell.kind === 'wall') g.wall.push(key);
        else if (cell.kind === 'barrier') g.barrier.push(key);
        else if (cell.kind === 'difficult') g.difficultKind.push(key);
        else if (isDamagingCell(cell))
            (cell.untilRound !== undefined ? g.timed : g.damaging).push(key);
        else if (cell.kind !== 'feature') g.zone.push(key);

        if (cell.kind === 'difficult' || cell.difficult) g.difficult.push(key);

        if (cell.obscured) g.obscured.push(key);
    }

    return g;
}

export const GridDefs = memo(function GridDefs() {
    return (
        <defs>
            <pattern
                id={HATCH_ID}
                patternUnits="userSpaceOnUse"
                width={unitOf(0.14)}
                height={unitOf(0.14)}
                patternTransform="rotate(45)"
            >
                <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2={unitOf(0.14)}
                    stroke={GRID_COLORS.barrierHatch}
                    strokeWidth={unitOf(0.03)}
                />
            </pattern>
            <pattern
                id={DIFFICULT_HATCH_ID}
                patternUnits="userSpaceOnUse"
                width={unitOf(0.2)}
                height={unitOf(0.2)}
                patternTransform="rotate(-45)"
            >
                <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2={unitOf(0.2)}
                    stroke={GRID_COLORS.difficultHatch}
                    strokeWidth={unitOf(0.035)}
                />
            </pattern>
            <pattern
                id={BLOCKED_HATCH_ID}
                patternUnits="userSpaceOnUse"
                width={unitOf(BLOCKED_LOOK.spacing)}
                height={unitOf(BLOCKED_LOOK.spacing)}
                patternTransform="rotate(45)"
            >
                <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2={unitOf(BLOCKED_LOOK.spacing)}
                    stroke={GRID_COLORS.blockedHatch}
                    strokeWidth={unitOf(BLOCKED_LOOK.width)}
                />
            </pattern>
            <radialGradient id={HAZARD_GRADIENT_ID}>
                <stop
                    offset="0%"
                    stopColor={GRID_COLORS.hazardGradient[0]}
                    stopOpacity={0.75}
                />
                <stop
                    offset="55%"
                    stopColor={GRID_COLORS.hazardGradient[1]}
                    stopOpacity={0.62}
                />
                <stop
                    offset="100%"
                    stopColor={GRID_COLORS.hazardGradient[2]}
                    stopOpacity={0.7}
                />
            </radialGradient>
            <symbol id={FLAME_ID} viewBox="0 0 24 24" overflow="visible">
                <Flame
                    width={24}
                    height={24}
                    color={GRID_COLORS.flameStroke}
                    fill={GRID_COLORS.flameFill}
                    strokeWidth={1.6}
                />
            </symbol>
        </defs>
    );
});

interface GridStaticProps {
    map: BattleMapConfig;
    blocked: ReadonlySet<string>;
    window: GridWindow | null;
    rotated: boolean;
    showBlocked?: boolean;
    hazardFx?: boolean;
    light?: { emitters: readonly LightEmitter[]; cellFeet: number };
}

const NO_EMITTERS: readonly LightEmitter[] = [];

export const GridStatic = memo(function GridStatic({
    map,
    blocked,
    window,
    rotated,
    showBlocked,
    hazardFx,
    light,
}: GridStaticProps) {
    const g = useMemo(
        () => groupTerrain(map.terrain, blocked),
        [map.terrain, blocked]
    );

    const shade = useMemo(
        () =>
            lightShade(
                {
                    cols: map.cols,
                    rows: map.rows,
                    terrain: map.terrain,
                    gridType: map.gridType,
                    ambientLight: map.ambientLight,
                },
                light?.emitters ?? NO_EMITTERS,
                window,
                light?.cellFeet ?? 0
            ),
        [
            map.cols,
            map.rows,
            map.terrain,
            map.gridType,
            map.ambientLight,
            light?.emitters,
            light?.cellFeet,
            window,
        ]
    );

    const grid = gridOf(map);

    const hazardKeys = useMemo(() => [...g.damaging, ...g.timed], [g]);

    const layerKeys = hazardFx ? NO_KEYS : hazardKeys;

    const paths = useMemo(
        () => ({
            wall: regionFillPath(g.wall, grid),
            barrier: regionFillPath(g.barrier, grid),
            difficultKind: regionFillPath(g.difficultKind, grid),
            difficult: regionFillPath(g.difficult, grid),
            obscured: regionFillPath(g.obscured, grid),
            dark: regionFillPath(shade.dark, grid),
            dim: regionFillPath(shade.dim, grid),
            zone: regionFillPath(g.zone, grid),
            damaging: regionFillPath(g.damaging, grid),
            timed: regionFillPath(g.timed, grid),
            hazardFill: regionFillPath(hazardKeys, grid),
            hazardOutline: regionOutlinePath(hazardKeys, grid),
            blocked: showBlocked ? regionFillPath(blocked, grid) : '',
        }),
        [g, shade, hazardKeys, blocked, showBlocked, grid]
    );

    const flames = useMemo(
        () =>
            hazardKeys.filter(
                (k) => !window || inWindow(window, parseCellKey(k))
            ),
        [hazardKeys, window]
    );

    return (
        <g pointerEvents="none">
            {g.wall.length > 0 && (
                <g data-terrain="wall">
                    <path d={paths.wall} fill={TERRAIN_FILL.wall} />
                    <path d={paths.wall} fill={`url(#${BLOCKED_HATCH_ID})`} />
                </g>
            )}
            {g.barrier.length > 0 && (
                <g data-terrain="barrier">
                    <path d={paths.barrier} fill={TERRAIN_FILL.barrier} />
                    <path d={paths.barrier} fill={`url(#${HATCH_ID})`} />
                </g>
            )}
            {g.difficultKind.length > 0 && (
                <g data-terrain="difficult">
                    <path d={paths.difficultKind} fill="transparent" />
                </g>
            )}
            {(g.damaging.length > 0 ||
                g.timed.length > 0 ||
                g.zone.length > 0) && (
                <g data-terrain="hazard">
                    {g.zone.length > 0 && (
                        <path d={paths.zone} fill={ZONE_FILL} />
                    )}
                    {!hazardFx && g.damaging.length > 0 && (
                        <path d={paths.damaging} fill={TERRAIN_FILL.hazard} />
                    )}
                    {!hazardFx && g.timed.length > 0 && (
                        <path
                            data-hazard-timed=""
                            d={paths.timed}
                            fill={TERRAIN_FILL.hazard}
                        />
                    )}
                    {!hazardFx && hazardKeys.length > 0 && (
                        <path
                            d={paths.hazardOutline}
                            fill="none"
                            stroke={GRID_COLORS.hazardOutline}
                            strokeOpacity={0.9}
                            strokeWidth={1.5}
                            vectorEffect="non-scaling-stroke"
                        />
                    )}
                </g>
            )}
            {g.difficult.length > 0 && (
                <path
                    data-difficult=""
                    d={paths.difficult}
                    fill={`url(#${DIFFICULT_HATCH_ID})`}
                />
            )}
            {g.obscured.length > 0 && (
                <path
                    data-obscured=""
                    d={paths.obscured}
                    fill={GRID_COLORS.obscured}
                />
            )}
            {shade.dim.length > 0 && (
                <path data-light="dim" d={paths.dim} fill={GRID_COLORS.dim} />
            )}
            {shade.dark.length > 0 && (
                <path
                    data-light="darkness"
                    d={paths.dark}
                    fill={GRID_COLORS.darkness}
                />
            )}
            {layerKeys.length > 0 && (
                <g data-hazard-layer="">
                    <g className="battle-map-ember">
                        <path
                            d={paths.hazardFill}
                            fill={GRID_COLORS.hazardEmber}
                        />
                        <path
                            d={paths.hazardOutline}
                            fill="none"
                            stroke={GRID_COLORS.hazardEmberOutline}
                            strokeWidth={2}
                            vectorEffect="non-scaling-stroke"
                        />
                    </g>
                    <g className="battle-map-flame">
                        {flames.map((k) => {
                            const c = cellCenter(parseCellKey(k), grid);

                            return (
                                <use
                                    key={k}
                                    data-hazard-flame={k}
                                    href={`#${FLAME_ID}`}
                                    x={c.x - FLAME_SIZE / 2}
                                    y={c.y - FLAME_SIZE / 2}
                                    width={FLAME_SIZE}
                                    height={FLAME_SIZE}
                                    transform={
                                        rotated
                                            ? `rotate(-90 ${c.x} ${c.y})`
                                            : undefined
                                    }
                                />
                            );
                        })}
                    </g>
                </g>
            )}
            {paths.blocked && (
                <>
                    <path
                        data-blocked=""
                        d={paths.blocked}
                        fill={GRID_COLORS.blocked}
                    />
                    <path
                        d={paths.blocked}
                        fill={`url(#${BLOCKED_HATCH_ID})`}
                    />
                </>
            )}
        </g>
    );
});
