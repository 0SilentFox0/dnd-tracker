'use client';

import { memo, type Ref, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';

import { DialogBoundary, MapBoundary } from '../BattleBoundaries';
import { AudioBlock } from './grid/AudioBlock';
import {
    type HudHost,
    HudSlotTargetsContext,
    type HudSlotValue,
} from './grid/hud-slot-context';
import { HudGrid } from './grid/HudGrid';
import { LogBlock } from './grid/LogBlock';
import { PartyBlock } from './grid/PartyBlock';
import { PublishSlot } from './grid/PublishSlot';
import { SlotHost } from './grid/SlotHost';
import { TimerBlock } from './grid/TimerBlock';
import { BattleCallBlock } from './BattleCallBlock';
import { BattleTopBar } from './BattleTopBar';
import { HudBlock, HudRestoreButton } from './HudBlock';
import { INITIATIVE_WIDTH_CLASS } from './initiative-width';
import {
    SceneDrawers,
    SceneNotices,
    SceneProviders,
    SceneTopButtons,
} from './SceneShared';

import { AudioDock } from '@/components/audio/AudioDock';
import { SideDot } from '@/components/battle/hud';
import { TokenBubble } from '@/components/battle/map/bubble/TokenBubble';
import { BattleMapPanel } from '@/components/battle/map/panels/BattleMapPanel';
import { MapPreviewSlotContext } from '@/components/battle/map/panels/MapToolsSlot';
import { HeroCluster } from '@/components/battle/participants/hero/HeroCluster';
import { InitiativeTrack } from '@/components/battle/participants/InitiativeTrack';
import { ParticipantList } from '@/components/battle/participants/ParticipantList';
import { TurnDock } from '@/components/battle/turn/dock/TurnDock';
import { ParticipantSide } from '@/lib/constants/battle';
import {
    type SceneDrawerKey,
    toggleHudBlock,
    useBattleSceneChrome,
    useBattleSceneData,
    useBattleSceneIntents,
    useBattleViewMode,
    useDesktopHud,
    useHudGrid,
    useHudHotkey,
    useSceneChrome,
    useTrackReorder,
} from '@/lib/hooks/battle';
import { useUiLayoutSync } from '@/lib/hooks/battle-interface';

const ActionResultCard = dynamic(
    () =>
        import('@/components/battle/overlays/ActionResultCard').then(
            (m) => m.ActionResultCard
        ),
    { ssr: false }
);

const DmPanel = dynamic(
    () => import('@/components/battle/dm/DmPanel').then((m) => m.DmPanel),
    { ssr: false }
);

const H3 = ({
    side,
    children,
}: {
    side: ParticipantSide;
    children: React.ReactNode;
}) => (
    <h3 className="hud-sc flex h-8 items-center gap-2 border-b border-white/[.14] text-base font-bold tracking-[.1em] text-hud-soft">
        <SideDot side={side} />
        {children}
    </h3>
);

function BattleColumns() {
    const t = useTranslations('battle.sides');

    const {
        roster: { allies, enemies },
    } = useBattleSceneData();

    return (
        <>
            <div className="min-w-0">
                <H3 side={ParticipantSide.ALLY}>
                    {t('alliesCount', { count: allies.length })}
                </H3>
                <ParticipantList side={ParticipantSide.ALLY} className="px-0" />
            </div>
            <div className="min-w-0">
                <H3 side={ParticipantSide.ENEMY}>
                    {t('enemiesCount', { count: enemies.length })}
                </H3>
                <ParticipantList
                    side={ParticipantSide.ENEMY}
                    className="px-0"
                />
            </div>
        </>
    );
}

function useSlotTargets() {
    const [tools, setTools] = useState<HudHost | null>(null);

    const [palette, setPalette] = useState<HudHost | null>(null);

    const [dm, setDm] = useState<HudHost | null>(null);

    const [check, setCheck] = useState<HTMLDivElement | null>(null);

    const [turn, setTurn] = useState<HudSlotValue | null>(null);

    const targets = useMemo(
        () => ({ tools, palette, dm, check, turn }),
        [tools, palette, dm, check, turn]
    );

    return { targets, setTools, setPalette, setDm, setCheck, setTurn };
}

function DesktopActionColumn({
    bindColumn,
    setResultSlot,
    bindDock,
    showAudio,
}: {
    bindColumn: Ref<HTMLDivElement>;
    setResultSlot: Ref<HTMLDivElement>;
    bindDock: Ref<HTMLDivElement>;
    showAudio: boolean;
}) {
    return (
        <div
            ref={bindColumn}
            className="pointer-events-none absolute right-[calc(0.75rem+var(--hud-dock-side-w,0px))] bottom-3 z-20 flex w-[min(760px,calc(100%-24px-var(--hud-dock-side-w,0px)))] flex-col items-end gap-2"
        >
            <div
                ref={setResultSlot}
                className="pointer-events-auto w-[min(370px,100%)] empty:hidden"
            />
            {showAudio && (
                <div className="pointer-events-auto flex justify-end empty:hidden">
                    <AudioDock placement="corner" />
                </div>
            )}
            <HudBlock
                block="dock"
                edge="bottom"
                align="end"
                className="relative"
                detachedButton="top-0 right-1 -translate-y-full"
            >
                <div
                    ref={bindDock}
                    className="pointer-events-none flex flex-col items-end gap-2 *:pointer-events-auto"
                />
            </HudBlock>
        </div>
    );
}

export const DesktopBattleLayout = memo(function DesktopBattleLayout({
    onComplete,
}: {
    onComplete: () => void;
}) {
    const {
        battle,
        battleId,
        campaignId,
        select,
        roster: { hero, reserve },
        viewer: { isDM, readOnly },
    } = useBattleSceneData();

    const { intents } = useBattleSceneIntents();

    const { log, selectedId } = useBattleSceneChrome();

    const onReorder = useTrackReorder();

    useHudHotkey();

    const [storedMode, setViewMode] = useBattleViewMode(battleId);

    const viewMode = intents.mapAim || intents.mapPick ? 'map' : storedMode;

    const {
        mapBusy,
        setMapBusy,
        resultSlot,
        setResultSlot,
        slots,
        bindDock,
        topButtonsRef,
    } = useSceneChrome();

    const [previewSlot, setPreviewSlot] = useState<HTMLDivElement | null>(null);

    const dmActive = isDM && !readOnly;

    const { rootRef, bindColumn, drawers, sideOpen, sideWidth, dmWidth } =
        useDesktopHud(log, reserve.length, dmActive);

    useUiLayoutSync(campaignId, battleId);

    const onMap = !!battle.map && viewMode === 'map';

    const { rootRef: stageRef, grid } = useHudGrid(
        campaignId,
        dmActive ? 'dm' : 'player',
        onMap
    );

    const { targets, setTools, setPalette, setDm, setCheck, setTurn } =
        useSlotTargets();

    const gridTargets = useMemo(
        () => grid && { ...targets, timer: !!grid.hud.placed.timer },
        [targets, grid]
    );

    // a log that has a block of its own folds instead of opening the sheet
    const menuDrawers = grid?.hud.placed.log
        ? {
              ...drawers,
              toggle: (key: SceneDrawerKey) =>
                  key === 'log' ? toggleHudBlock('log') : drawers.toggle(key),
          }
        : drawers;

    const tBlocks = useTranslations('battleInterface.blocks');

    const gridBlocks = grid && {
        topbar: <BattleTopBar className="pointer-events-auto" />,
        menu: (
            <SceneTopButtons
                ref={topButtonsRef}
                className="pointer-events-auto flex gap-1.5"
                settings={{ view: { mode: viewMode, set: setViewMode } }}
                drawers={menuDrawers}
            />
        ),
        initiative: (
            <HudBlock
                block="initiative"
                edge="top"
                align="center"
                name={tBlocks('initiative')}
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
                detachedButton="top-0 left-[150px] aria-[expanded=false]:-top-3 aria-[expanded=false]:left-[84px]"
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
                    className="relative"
                    detachedButton="top-0 right-1 -translate-y-full"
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
        <SceneProviders slots={slots} resultSlot={resultSlot}>
            <HudSlotTargetsContext value={gridTargets}>
            <div
                ref={rootRef}
                style={
                    {
                        '--hud-side-w': `${sideWidth}px`,
                        '--hud-dm-w': `${grid ? 0 : dmWidth}px`,
                        // The DM drawer stops above the action column instead of pushing it aside.
                        '--hud-dock-side-w': sideOpen ? '340px' : '0px',
                        ...(grid?.sheet.top !== undefined && {
                            '--hud-sheet-top': `${grid.sheet.top}px`,
                        }),
                        ...(grid?.sheet.bottom !== undefined && {
                            '--hud-sheet-bottom': `${grid.sheet.bottom}px`,
                        }),
                    } as React.CSSProperties
                }
                className="scene-full relative flex flex-col overflow-hidden"
            >
                <div ref={stageRef} className="relative min-h-0 flex-1">
                    {onMap ? (
                        <main className="absolute inset-0">
                            <MapPreviewSlotContext.Provider value={previewSlot}>
                                <MapBoundary
                                    onShowList={() => setViewMode('columns')}
                                >
                                    <BattleMapPanel
                                        onBusyChange={setMapBusy}
                                    />
                                </MapBoundary>
                            </MapPreviewSlotContext.Provider>
                        </main>
                    ) : (
                        <main
                            data-participant-scroll
                            className="absolute inset-0 grid grid-cols-2 content-start gap-6 overflow-y-auto pt-28 pr-6 pb-40 pl-6 [&:has(~[data-call-corner])]:pl-20"
                        >
                            <BattleColumns />
                        </main>
                    )}
                    {!grid && <BattleTopBar />}
                    {!grid && (
                        <HudBlock
                            block="initiative"
                            edge="top"
                            align="center"
                            className={`pointer-events-none absolute top-2 left-1/2 z-20 ${INITIATIVE_WIDTH_CLASS} -translate-x-1/2`}
                        >
                            <div className="pointer-events-auto mx-auto w-fit max-w-full">
                                <InitiativeTrack onReorder={onReorder} />
                            </div>
                        </HudBlock>
                    )}
                    <SceneNotices />
                    <DialogBoundary
                        open={selectedId}
                        onClose={() => select(null)}
                    >
                        <TokenBubble mapBusy={mapBusy} />
                    </DialogBoundary>
                    {!grid && hero && (
                        <HudBlock
                            block="hero"
                            edge="bottom"
                            align="end"
                            className="pointer-events-none absolute bottom-3 left-3 z-20"
                            detachedButton="top-0 left-[150px] aria-[expanded=false]:-top-3 aria-[expanded=false]:left-[84px]"
                        >
                            <HeroCluster hero={hero} />
                        </HudBlock>
                    )}
                    <TurnDock />
                    <HudRestoreButton />
                    {!grid && (
                        <SceneTopButtons
                            ref={topButtonsRef}
                            className="pointer-events-none absolute top-2 right-3 z-50 flex gap-1.5"
                            settings={{
                                view: { mode: viewMode, set: setViewMode },
                            }}
                            drawers={drawers}
                            covered={sideOpen}
                        />
                    )}
                    {!grid && <BattleCallBlock />}
                    {!grid && (
                        <DesktopActionColumn
                            bindColumn={bindColumn}
                            setResultSlot={setResultSlot}
                            bindDock={bindDock}
                            showAudio={!dmActive}
                        />
                    )}
                    {grid?.audioOff && <AudioDock placement="standby" />}
                    {grid && gridBlocks && (
                        <HudGrid
                            grid={grid}
                            blocks={gridBlocks}
                            bindCheck={setCheck}
                        />
                    )}
                </div>
                <ActionResultCard />
                {dmActive && (
                    <DmPanel
                        covered={!grid && sideOpen}
                        onComplete={onComplete}
                        previewHost={setPreviewSlot}
                    />
                )}
                <SceneDrawers drawers={drawers} />
            </div>
            </HudSlotTargetsContext>
        </SceneProviders>
    );
});
