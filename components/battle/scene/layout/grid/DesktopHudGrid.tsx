'use client';

import { type Ref, type RefObject, useMemo, useState } from 'react';

import { BattleCallBlock } from '../BattleCallBlock';
import { BattleTopBar } from '../BattleTopBar';
import { HudBlock } from '../HudBlock';
import { InitiativeFit } from '../InitiativeFit';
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

    const timer = !!(
        grid?.hud.placed.timer || grid?.hud.placed['timer~2']
    );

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

/** The turn controls, the roll result and the buttons docked under them */
function DockBlock({
    bind: { setTurn, setResultSlot, bindDock },
}: {
    bind: Pick<
        Parameters<typeof DesktopHudGrid>[0]['slots'],
        'setTurn' | 'setResultSlot' | 'bindDock'
    >;
}) {
    return (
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
    );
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

    const logBlock = (['log', 'log~2'] as const).find(
        (key) => grid.hud.placed[key]
    );

    // a log that has a block of its own folds instead of opening the sheet
    const menuDrawers = logBlock
        ? {
              ...drawers,
              toggle: (key: SceneDrawerKey) =>
                  key === 'log'
                      ? toggleHudBlock(logBlock)
                      : drawers.toggle(key),
          }
        : drawers;

    // the copy shows the same queue, but only the original reorders
    const initiativeBlock = (block: 'initiative' | 'initiative~2') => (
        <HudBlock
            block={block}
            edge="top"
            align="center"
            className="pointer-events-none max-h-full min-h-0 max-w-full"
        >
            <InitiativeFit>
                {block === 'initiative' ? (
                    <InitiativeTrack onReorder={onReorder} />
                ) : (
                    <InitiativeTrack copy onReorder={onReorder} />
                )}
            </InitiativeFit>
        </HudBlock>
    );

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
        initiative: initiativeBlock('initiative'),
        'initiative~2': initiativeBlock('initiative~2'),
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
            <DockBlock bind={{ setTurn, setResultSlot, bindDock }} />
        ),
        audio: !dmActive && <AudioBlock />,
        timer: <TimerBlock />,
        'timer~2': <TimerBlock />,
        party: <PartyBlock />,
        'party~2': <PartyBlock block="party~2" />,
        log: <LogBlock />,
        'log~2': <LogBlock block="log~2" />,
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
