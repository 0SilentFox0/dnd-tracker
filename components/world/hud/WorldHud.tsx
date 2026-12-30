'use client';

import { type ReactNode, type Ref, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { WorldCallBlock, WorldCallPill } from './WorldCallBlock';

import './world-hud-grid.css';
import {
    type HudHost,
    HudTargetsContext,
} from '@/components/common/hud-grid/hud-slot-context';
import { HudGrid } from '@/components/common/hud-grid/HudGrid';
import { SlotHost } from '@/components/common/hud-grid/SlotHost';
import { WORLD_HUD } from '@/lib/constants/campaign/world-hud';
import type { WorldGrid } from '@/lib/hooks/world';
import { copyOf, keyName } from '@/lib/utils/common/hud-layout';
import type {
    WorldBlockId,
    WorldBlockKey,
} from '@/types/campaign/world-interface';

const IDS: WorldBlockKey[] = [
    ...WORLD_HUD.priority,
    ...WORLD_HUD.priority.filter((id) => WORLD_HUD.blocks[id].copy).map(copyOf),
];

type Hosts = Partial<Record<WorldBlockKey, HudHost | null>>;

/**
 * Draws the slots over the map area and hands them to the blocks. Always mounted around the area:
 * without a grid it changes nothing.
 */
export function WorldHud({
    grid,
    probeRef,
    onDemandClose,
    children,
}: {
    grid: WorldGrid | null;
    probeRef: Ref<HTMLDivElement> | null;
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
            ) as Record<WorldBlockKey, (host: HudHost | null) => void>
    );

    const drawn = useMemo(
        () =>
            grid
                ? [
                      ...new Set<WorldBlockKey>([
                          ...(Object.keys(grid.placed) as WorldBlockKey[]),
                          ...grid.listed,
                          ...(grid.demand ? [grid.demand] : []),
                      ]),
                  ]
                : [],
        [grid]
    );

    // the call draws itself in its slot; the rest is portaled in from the screen
    const hosted = drawn.filter((id) => id !== 'call');

    const blocks = Object.fromEntries(
        drawn.map((id) => [
            id,
            id === 'call' ? (
                <WorldCallBlock key={id} />
            ) : (
                <SlotHost key={id} bind={binds[id]} />
            ),
        ])
    );

    // the join pill never floats over a grid: without its own block it sits beside the map path
    if (!drawn.includes('call'))
        blocks.crumbs = (
            <>
                {blocks.crumbs}
                <WorldCallPill />
            </>
        );

    // blocks move in one step, once every slot has its host: a gap would drop what they hold
    const [live, setLive] = useState(false);

    const ready = hosted.length > 0 && hosted.every((id) => hosts[id]);

    if (grid && ready && !live) setLive(true);

    if (!grid && live) setLive(false);

    const demand = grid?.demand;

    const nameOf = (key: WorldBlockKey) =>
        keyName<WorldBlockId>(
            key,
            (id) => t(`blocks.${id}`),
            (name) => t('copyName', { name })
        );

    return (
        <HudTargetsContext value={grid && (live || ready) ? hosts : null}>
            {probeRef && (
                <div
                    ref={probeRef}
                    aria-hidden
                    className="pointer-events-none invisible absolute top-0 bottom-[var(--call-dock-h,0px)] left-0 w-px"
                />
            )}
            {children}
            {grid && (
                <HudGrid<WorldBlockKey>
                    ids={IDS}
                    placed={grid.placed}
                    blocks={blocks}
                    panels={{
                        listed: grid.listed,
                        host: 'crumbs',
                        overlay: grid.overlay,
                        nameOf,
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
