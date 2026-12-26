'use client';

import { type ReactNode, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import './world-hud-grid.css';
import {
    type HudHost,
    HudTargetsContext,
} from '@/components/common/hud-grid/hud-slot-context';
import { HudGrid } from '@/components/common/hud-grid/HudGrid';
import { SlotHost } from '@/components/common/hud-grid/SlotHost';
import { WORLD_HUD } from '@/lib/constants/campaign/world-hud';
import type { WorldGrid } from '@/lib/hooks/world';
import type { WorldBlockId } from '@/types/campaign/world-interface';

const IDS = WORLD_HUD.priority;

type Hosts = Partial<Record<WorldBlockId, HudHost | null>>;

/**
 * Draws the slots over the map area and hands them to the blocks. Always mounted around the area:
 * without a grid it changes nothing.
 */
export function WorldHud({
    grid,
    onDemandClose,
    children,
}: {
    grid: WorldGrid | null;
    onDemandClose(id: 'places' | 'work'): void;
    children: ReactNode;
}) {
    const t = useTranslations('worldInterface');

    const [hosts, setHosts] = useState<Hosts>({});

    const [binds] = useState(
        () =>
            Object.fromEntries(
                IDS.map((id) => [
                    id,
                    (host: HudHost | null) =>
                        setHosts((all) => ({ ...all, [id]: host })),
                ])
            ) as Record<WorldBlockId, (host: HudHost | null) => void>
    );

    const drawn = useMemo(
        () =>
            grid
                ? [
                      ...new Set<WorldBlockId>([
                          ...(Object.keys(grid.placed) as WorldBlockId[]),
                          ...grid.listed,
                          ...(grid.demand ? [grid.demand] : []),
                      ]),
                  ]
                : [],
        [grid]
    );

    const blocks = Object.fromEntries(
        drawn.map((id) => [id, <SlotHost key={id} bind={binds[id]} />])
    );

    // blocks move in one step, once every slot has its host: a gap would drop what they hold
    const [live, setLive] = useState(false);

    const ready = drawn.length > 0 && drawn.every((id) => hosts[id]);

    if (grid && ready && !live) setLive(true);

    if (!grid && live) setLive(false);

    const demand = grid?.demand;

    return (
        <HudTargetsContext value={grid && (live || ready) ? hosts : null}>
            {children}
            {grid && (
                <HudGrid<WorldBlockId>
                    ids={IDS}
                    placed={grid.placed}
                    blocks={blocks}
                    panels={{
                        listed: grid.listed,
                        host: 'crumbs',
                        overlay: grid.overlay,
                        nameOf: (id) => t(`blocks.${id}`),
                        labels: {
                            button: t('panels.button'),
                            close: t('panels.close'),
                        },
                        demand: demand
                            ? {
                                  id: demand,
                                  close: () => onDemandClose(demand),
                              }
                            : null,
                    }}
                />
            )}
        </HudTargetsContext>
    );
}
