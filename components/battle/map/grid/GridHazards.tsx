import {
    FLAME_ID,
    FLAME_SIZE,
    GRID_COLORS,
    TERRAIN_FILL,
    ZONE_FILL,
} from './grid-style';

import { cellCenter, type gridOf, parseCellKey } from '@/lib/utils/battle/grid';

interface HazardPaths {
    zone: string;
    damaging: string;
    timed: string;
    hazardFill: string;
    hazardOutline: string;
}

/** The still look of the hazards; `flat` is off when the animated layer draws them. */
export function HazardGround({
    groups,
    paths,
    flat,
}: {
    groups: { zone: string[]; damaging: string[]; timed: string[] };
    paths: HazardPaths;
    flat: boolean;
}) {
    const { zone, damaging, timed } = groups;

    if (!zone.length && !damaging.length && !timed.length) return null;

    return (
        <g data-terrain="hazard">
            {zone.length > 0 && <path d={paths.zone} fill={ZONE_FILL} />}
            {flat && damaging.length > 0 && (
                <path d={paths.damaging} fill={TERRAIN_FILL.hazard} />
            )}
            {flat && timed.length > 0 && (
                <path
                    data-hazard-timed=""
                    d={paths.timed}
                    fill={TERRAIN_FILL.hazard}
                />
            )}
            {flat && damaging.length + timed.length > 0 && (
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
    );
}

export function HazardLayer({
    paths,
    flames,
    grid,
    rotated,
}: {
    paths: HazardPaths;
    flames: string[];
    grid: ReturnType<typeof gridOf>;
    rotated: boolean;
}) {
    return (
        <g data-hazard-layer="">
            <g className="battle-map-ember">
                <path d={paths.hazardFill} fill={GRID_COLORS.hazardEmber} />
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
    );
}
