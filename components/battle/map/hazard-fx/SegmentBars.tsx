'use client';

import { gridMetrics, gridOf, parseCellKey, UNIT } from '@/lib/utils/battle/grid';
import type { BattleMapConfig } from '@/types/battle-grid';

export function SegmentBars({
    map,
    cellPx,
}: {
    map: BattleMapConfig;
    cellPx: number;
}) {
    const segments = Object.entries(map.wallSegments ?? {});

    if (segments.length === 0) return null;

    const metrics = gridMetrics(gridOf(map));

    const k = cellPx / UNIT;

    return (
        <>
            {segments.map(([id, seg]) => {
                const r = metrics.cellRect(parseCellKey(seg.cells[0]));

                return (
                    <span
                        key={id}
                        data-segment-bar={id}
                        title={`${seg.hp}/${seg.maxHp}`}
                        className="pointer-events-none absolute z-[1] h-1 overflow-hidden rounded-sm bg-black/70"
                        style={{
                            left: r.x * k,
                            top: r.y * k,
                            width: cellPx * 0.9,
                        }}
                    >
                        <span
                            className="block h-full bg-hud-hp"
                            style={{
                                width: `${Math.max(0, (seg.hp / seg.maxHp) * 100)}%`,
                            }}
                        />
                    </span>
                );
            })}
        </>
    );
}
