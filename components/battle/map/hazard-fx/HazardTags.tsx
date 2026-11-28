'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { useFormatDuration } from '@/lib/i18n/use-duration';
import {
    cellKey,
    gridMetrics,
    gridOf,
    isDamagingCell,
    neighbors,
    parseCellKey,
    UNIT,
} from '@/lib/utils/battle/grid';
import type { BattleMapConfig, TerrainCell } from '@/types/battle-grid';

interface HazardTagsProps {
    map: BattleMapConfig;
    round: number;
    cellPx: number;
}

interface Region {
    anchor: string;
    cell: TerrainCell;
}

const signature = (c: TerrainCell) =>
    `${c.label ?? ''}|${c.damage?.dice ?? c.damage?.amount ?? ''}|${c.damage?.type ?? ''}|${c.untilRound ?? ''}`;

const shown = (c: TerrainCell) =>
    c.kind === 'hazard' && (isDamagingCell(c) || c.untilRound !== undefined);

export function hazardRegions(map: BattleMapConfig): Region[] {
    const terrain = map.terrain ?? {};

    const grid = gridOf(map);

    const seen = new Set<string>();

    const regions: Region[] = [];

    for (const [start, cell] of Object.entries(terrain)) {
        if (seen.has(start) || !shown(cell)) continue;

        const sig = signature(cell);

        let anchor = parseCellKey(start);

        const queue = [start];

        seen.add(start);

        while (queue.length) {
            const key = queue.pop() as string;

            const p = parseCellKey(key);

            if (p.y < anchor.y || (p.y === anchor.y && p.x < anchor.x))
                anchor = p;

            for (const n of neighbors(p, grid)) {
                const nk = cellKey(n);

                const next = terrain[nk];

                if (seen.has(nk) || !next || !shown(next)) continue;

                if (signature(next) !== sig) continue;

                seen.add(nk);
                queue.push(nk);
            }
        }

        regions.push({ anchor: cellKey(anchor), cell });
    }

    return regions;
}

export function HazardTags({ map, round, cellPx }: HazardTagsProps) {
    const t = useTranslations('battle.map');

    const tTypes = useTranslations('gameTerms.damageTypes');

    const formatDuration = useFormatDuration();

    const regions = useMemo(() => hazardRegions(map), [map]);

    const metrics = gridMetrics(gridOf(map));

    if (regions.length === 0) return null;

    const k = cellPx / UNIT;

    return (
        <>
            {regions.map(({ anchor, cell }) => {
                const r = metrics.cellRect(parseCellKey(anchor));

                const parts: string[] = [cell.label ?? t('hazardDefault')];

                const { damage } = cell;

                if (damage) {
                    const key = damage.type as Parameters<typeof tTypes>[0];

                    const type = tTypes.has(key) ? tTypes(key) : damage.type;

                    parts.push(
                        t('hazardTagDamage', {
                            amount: damage.dice ?? damage.amount ?? '',
                            type,
                        })
                    );
                }

                const base = parts.join(' · ');

                const text =
                    cell.untilRound === undefined
                        ? base
                        : t('hazardRoundsLeft', {
                              label: base,
                              rounds: formatDuration(
                                  Math.max(1, cell.untilRound - round + 1)
                              ),
                          });

                return (
                    <span
                        key={anchor}
                        data-hazard-tag={anchor}
                        className="pointer-events-none absolute z-[1] whitespace-nowrap rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-amber-200"
                        style={{ left: r.x * k, top: r.y * k }}
                    >
                        {text}
                    </span>
                );
            })}
        </>
    );
}
