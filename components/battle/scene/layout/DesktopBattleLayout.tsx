'use client';

import { memo, type Ref, useState } from 'react';
import dynamic from 'next/dynamic';

import { DialogBoundary } from '../BattleBoundaries';
import { DesktopHudGrid, useHudSlotBindings } from './grid/DesktopHudGrid';
import { HudSlotTargetsContext } from './grid/hud-slot-context';
import { BattleCallBlock } from './BattleCallBlock';
import { BattleTopBar } from './BattleTopBar';
import { DesktopMain } from './DesktopMain';
import { FloatingHero, FloatingInitiative } from './FloatingBlocks';
import { HudBlock, HudRestoreButton } from './HudBlock';
import {
    SceneDrawers,
    SceneNotices,
    SceneProviders,
    SceneTopButtons,
} from './SceneShared';

import { AudioDock } from '@/components/audio/AudioDock';
import { TokenBubble } from '@/components/battle/map/bubble/TokenBubble';
import { TurnDock } from '@/components/battle/turn/dock/TurnDock';
import {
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
import { battleChannelName } from '@/lib/pusher/channels';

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

function stageVars(
    sheet: { top?: number; bottom?: number; clear?: number } | undefined,
    widths: { sideWidth: number; dmWidth: number; sideOpen: boolean }
) {
    return {
        '--hud-side-w': `${widths.sideWidth}px`,
        '--hud-dm-w': `${widths.dmWidth}px`,
        // The DM drawer stops above the action column instead of pushing it aside.
        '--hud-dock-side-w': widths.sideOpen ? '340px' : '0px',
        ...(sheet?.top !== undefined && {
            '--hud-sheet-top': `${sheet.top}px`,
        }),
        ...(sheet?.bottom !== undefined && {
            '--hud-sheet-bottom': `${sheet.bottom}px`,
        }),
        ...(sheet?.clear !== undefined && {
            '--hud-sheet-clear': `${sheet.clear}px`,
        }),
    } as React.CSSProperties;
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
        roster: { reserve },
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

    useUiLayoutSync(campaignId, battleChannelName(battleId));

    const onMap = !!battle.map && viewMode === 'map';

    const { rootRef: stageRef, grid } = useHudGrid(
        campaignId,
        dmActive ? 'dm' : 'player',
        onMap
    );

    const { targets, bind } = useHudSlotBindings(grid);

    return (
        <SceneProviders slots={slots} resultSlot={resultSlot}>
            <HudSlotTargetsContext value={targets}>
            <div
                ref={rootRef}
                style={stageVars(grid?.sheet, {
                    sideWidth,
                    dmWidth: grid ? 0 : dmWidth,
                    sideOpen,
                })}
                className="scene-full relative flex flex-col overflow-hidden"
            >
                <div ref={stageRef} className="relative min-h-0 flex-1">
                    <DesktopMain
                        onMap={onMap}
                        preview={{ slot: previewSlot }}
                        onShowList={() => setViewMode('columns')}
                        onBusyChange={setMapBusy}
                    />
                    {!grid && <BattleTopBar />}
                    {!grid && <FloatingInitiative onReorder={onReorder} />}
                    <SceneNotices />
                    <DialogBoundary
                        open={selectedId}
                        onClose={() => select(null)}
                    >
                        <TokenBubble mapBusy={mapBusy} />
                    </DialogBoundary>
                    {!grid && <FloatingHero />}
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
                    {grid && (
                        <DesktopHudGrid
                            grid={grid}
                            slots={{ ...bind, setResultSlot, bindDock }}
                            menu={{
                                anchor: topButtonsRef,
                                view: { mode: viewMode, set: setViewMode },
                                drawers,
                            }}
                            onReorder={onReorder}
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
