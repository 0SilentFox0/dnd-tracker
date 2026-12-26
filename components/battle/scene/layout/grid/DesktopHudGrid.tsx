'use client';

import { type Ref, type RefObject, useMemo, useState } from 'react';

import { BattleCallBlock } from '../BattleCallBlock';
import { BattleTopBar } from '../BattleTopBar';
import { HudBlock } from '../HudBlock';
import { SceneTopButtons } from '../SceneShared';
import { AudioBlock } from './AudioBlock';
import type { HudHost, HudSlotValue } from './hud-slot-context';
import { HudGrid } from './HudGrid';
import { LogBlock } from './LogBlock';
import { PartyBlock } from './PartyBlock';
import { PublishSlot } from './PublishSlot';
import { TimerBlock } from './TimerBlock';

import { AudioDock } from '@/components/audio/AudioDock';
import { HeroCluster } from '@/components/battle/participants/hero/HeroCluster';
import { InitiativeTrack } from '@/components/battle/participants/InitiativeTrack';
import { SlotHost } from '@/components/common/hud-grid/SlotHost';
import {
    type SceneDrawerKey,
    toggleHudBlock,
    useBattleSceneData,
    type useHudGrid,
} from '@/lib/hooks/battle';

type Grid = NonNullable<ReturnType<typeof useHudGrid>['grid']>;

/** Hosts inside the grid for what is rendered elsewhere in the tree */
export function useHudSlotBindings(grid: Grid | null) {
    const [tools, setTools] = useState<HudHost | null>(null);

    const [palette, setPalette] = useState<HudHost | null>(null);

    const [dm, setDm] = useState<HudHost | null>(null);

    const [check, setCheck] = useState<HTMLDivElement | null>(null);

    const [turn, setTurn] = useState<HudSlotValue | null>(null);

    const timer = !!grid?.hud.placed.timer;

    const inGrid = !!grid;

    const targets = useMemo(
        () => (inGrid ? { tools, palette, dm, check, turn, timer } : null),
        [inGrid, tools, palette, dm, check, turn, timer]
    );

    return {
        targets,
        bind: { setTools, setPalette, setDm, setCheck, setTurn },
    };
}

export function DesktopHudGrid({
    grid,
    slots,
    menu,
    onReorder,
}: {
    grid: Grid;
    slots: ReturnType<typeof useHudSlotBindings>['bind'] & {
        setResultSlot: Ref<HTMLDivElement>;
        bindDock: Ref<HTMLDivElement>;
    };
    menu: Pick<Parameters<typeof SceneTopButtons>[0], 'drawers'> & {
        anchor: RefObject<HTMLDivElement | null>;
        view: NonNullable<
            Parameters<typeof SceneTopButtons>[0]['settings']
        >['view'];
    };
    onReorder: Parameters<typeof InitiativeTrack>[0]['onReorder'];
}) {
    const {
        roster: { hero },
        viewer: { isDM, readOnly },
    } = useBattleSceneData();

    const dmActive = isDM && !readOnly;

    const { drawers, anchor } = menu;

    const {
        setTools,
        setPalette,
        setDm,
        setCheck,
        setTurn,
        setResultSlot,
        bindDock,
    } = slots;

    // a log that has a block of its own folds instead of opening the sheet
    const menuDrawers = grid.hud.placed.log
        ? {
              ...drawers,
              toggle: (key: SceneDrawerKey) =>
                  key === 'log' ? toggleHudBlock('log') : drawers.toggle(key),
          }
        : drawers;

    const blocks = {
        topbar: <BattleTopBar className="pointer-events-auto" />,
        menu: (
            <SceneTopButtons
                ref={anchor}
                className="pointer-events-auto flex gap-1.5"
                settings={{ view: menu.view }}
                drawers={menuDrawers}
            />
        ),
        initiative: (
            <HudBlock
                block="initiative"
                edge="top"
                align="center"
                className="pointer-events-none max-h-full min-h-0 max-w-full"
            >
                <div className="pointer-events-auto mx-auto flex min-h-0 w-fit max-w-full flex-col">
                    <InitiativeTrack onReorder={onReorder} />
                </div>
            </HudBlock>
        ),
        hero: hero && (
            <HudBlock
                block="hero"
                edge="bottom"
                align="end"
                className="pointer-events-none relative"
                detachedButton="top-0 right-0"
            >
                <HeroCluster hero={hero} />
            </HudBlock>
        ),
        dock: (
            <div className="pointer-events-none flex w-full flex-col items-end gap-2">
                <PublishSlot bind={setTurn} />
                <div
                    ref={setResultSlot}
                    className="pointer-events-auto w-[min(370px,100%)] empty:hidden"
                />
                <HudBlock
                    block="dock"
                    edge="bottom"
                    align="end"
                    ignoreAll
                    className="relative flex-row items-end"
                    // a handle of its own column, so it never leaves the slot
                    detachedButton="static order-first mr-1 shrink-0 self-end"
                >
                    <div
                        ref={bindDock}
                        className="pointer-events-none flex flex-col items-end gap-2 *:pointer-events-auto"
                    />
                </HudBlock>
            </div>
        ),
        audio: !dmActive && <AudioBlock />,
        timer: <TimerBlock />,
        party: <PartyBlock />,
        log: <LogBlock />,
        tools: <SlotHost bind={setTools} />,
        palette: <SlotHost bind={setPalette} />,
        dm: dmActive && <SlotHost bind={setDm} />,
        call: <BattleCallBlock />,
    };

    return (
        <>
            {grid.audioOff && <AudioDock placement="standby" />}
            <HudGrid grid={grid} blocks={blocks} bindCheck={setCheck} />
        </>
    );
}
