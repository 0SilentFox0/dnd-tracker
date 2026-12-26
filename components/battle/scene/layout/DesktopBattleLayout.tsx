'use client';

import { memo, type Ref, useState } from 'react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';

import { DialogBoundary, MapBoundary } from '../BattleBoundaries';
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
    useBattleSceneChrome,
    useBattleSceneData,
    useBattleSceneIntents,
    useBattleViewMode,
    useDesktopHud,
    useHudHotkey,
    useSceneChrome,
    useTrackReorder,
} from '@/lib/hooks/battle';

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

    return (
        <SceneProviders slots={slots} resultSlot={resultSlot}>
            <div
                ref={rootRef}
                style={
                    {
                        '--hud-side-w': `${sideWidth}px`,
                        '--hud-dm-w': `${dmWidth}px`,
                        // The DM drawer stops above the action column instead of pushing it aside.
                        '--hud-dock-side-w': sideOpen ? '340px' : '0px',
                    } as React.CSSProperties
                }
                className="scene-full relative flex flex-col overflow-hidden"
            >
                <div className="relative min-h-0 flex-1">
                    {battle.map && viewMode === 'map' ? (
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
                    <BattleTopBar />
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
                    <SceneNotices />
                    <DialogBoundary
                        open={selectedId}
                        onClose={() => select(null)}
                    >
                        <TokenBubble mapBusy={mapBusy} />
                    </DialogBoundary>
                    {hero && (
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
                    <SceneTopButtons
                        ref={topButtonsRef}
                        className="pointer-events-none absolute top-2 right-3 z-50 flex gap-1.5"
                        settings={{
                            view: { mode: viewMode, set: setViewMode },
                        }}
                        drawers={drawers}
                        covered={sideOpen}
                    />
                    <BattleCallBlock />
                    <DesktopActionColumn
                        bindColumn={bindColumn}
                        setResultSlot={setResultSlot}
                        bindDock={bindDock}
                        showAudio={!dmActive}
                    />
                </div>
                <ActionResultCard />
                {dmActive && (
                    <DmPanel
                        covered={sideOpen}
                        onComplete={onComplete}
                        previewHost={setPreviewSlot}
                    />
                )}
                <SceneDrawers drawers={drawers} />
            </div>
        </SceneProviders>
    );
});
