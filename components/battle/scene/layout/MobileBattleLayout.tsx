'use client';

import { memo } from 'react';
import dynamic from 'next/dynamic';

import { DialogBoundary, MapBoundary } from '../BattleBoundaries';
import { BattleTopBar } from './BattleTopBar';
import { HudBlock } from './HudBlock';
import { InitiativeSheet } from './InitiativeSheet';
import {
    SceneDrawers,
    SceneNotices,
    SceneProviders,
    SceneTopButtons,
} from './SceneShared';

import { AudioDock } from '@/components/audio/AudioDock';
import { TokenBubble } from '@/components/battle/map/bubble/TokenBubble';
import { BattleMapPanel } from '@/components/battle/map/panels/BattleMapPanel';
import { HeroCluster } from '@/components/battle/participants/hero/HeroCluster';
import { ParticipantList } from '@/components/battle/participants/ParticipantList';
import { TurnDock } from '@/components/battle/turn/dock/TurnDock';
import { ParticipantSide } from '@/lib/constants/battle';
import {
    MAP_TAB,
    useBattleSceneChrome,
    useBattleSceneData,
    useBattleSceneIntents,
    useHudBlock,
    useMobileBattleTabs,
    useSceneChrome,
    useSceneDrawers,
    useTrackReorder,
} from '@/lib/hooks/battle';
import { useUiLayoutSync } from '@/lib/hooks/battle-interface';
import { useCallDockSlot } from '@/lib/hooks/call';
import { myTurnKey } from '@/lib/utils/battle/view';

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

const BAR =
    'pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end gap-2 px-2 pt-2 pb-[max(0.25rem,env(safe-area-inset-bottom))] *:pointer-events-auto';

export const MobileBattleLayout = memo(function MobileBattleLayout({
    onComplete,
}: {
    onComplete?: () => void;
}) {
    const {
        battle,
        battleId,
        campaignId,
        select,
        viewer: { isDM, readOnly },
        turn: { isMyTurn },
        roster: { hero },
    } = useBattleSceneData();

    const { intents } = useBattleSceneIntents();

    const { log, selectedId } = useBattleSceneChrome();

    const onReorder = useTrackReorder();

    useUiLayoutSync(campaignId, battleId);

    const hasMap = !!battle.map;

    const { tab, set: setTab } = useMobileBattleTabs({
        hasMap,
        mapAim: !!(intents.mapAim || intents.mapPick),
    });

    const mapView = hasMap && tab === MAP_TAB;

    const {
        mapBusy,
        setMapBusy,
        resultSlot,
        setResultSlot,
        slots,
        bindDock,
        topButtonsRef,
    } = useSceneChrome();

    const drawers = useSceneDrawers(log);

    useCallDockSlot('none');

    const dmActive = isDM && !readOnly;

    const { collapsed: heroCollapsed } = useHudBlock('hero');

    const turnKey =
        hero && isMyTurn ? myTurnKey(hero, battle.currentRound) : null;

    return (
        <SceneProviders slots={slots} resultSlot={resultSlot}>
            <div className="scene-full relative overflow-hidden">
                <div className="absolute inset-0">
                    {mapView ? (
                        <main className="absolute inset-0">
                            <MapBoundary
                                onShowList={() => setTab(ParticipantSide.ENEMY)}
                            >
                                <BattleMapPanel
                                    phone
                                    onBusyChange={setMapBusy}
                                />
                            </MapBoundary>
                        </main>
                    ) : (
                        <main
                            data-participant-scroll
                            className="absolute inset-0 z-0 overflow-y-auto pt-40"
                        >
                            <ParticipantList
                                side={
                                    tab === MAP_TAB ? ParticipantSide.ALLY : tab
                                }
                            />
                        </main>
                    )}
                    <BattleTopBar />
                    <div className="pointer-events-none absolute inset-x-2 top-1 bottom-[7.5rem] z-20">
                        <InitiativeSheet
                            onReorder={onReorder}
                            className="absolute top-[3.25rem] left-0 pointer-coarse:min-h-10 pointer-coarse:min-w-10"
                        />
                    </div>
                    <SceneNotices />
                    <DialogBoundary
                        open={selectedId}
                        onClose={() => select(null)}
                    >
                        <TokenBubble mapBusy={mapBusy} />
                    </DialogBoundary>
                    {!dmActive && (
                        <AudioDock placement="strip" collapseOn={turnKey} />
                    )}
                    <SceneTopButtons
                        ref={topButtonsRef}
                        className="pointer-events-none absolute top-0.5 right-2 z-30 flex gap-1.5 *:pointer-events-auto"
                        phone
                        settings={{ tabs: { value: tab, set: setTab } }}
                        drawers={drawers}
                    />
                    <div
                        ref={setResultSlot}
                        className="pointer-events-none absolute inset-x-0 bottom-24 z-20 flex flex-col items-center *:pointer-events-auto"
                    />
                </div>
                <div data-float-bar={hero ? 'dock' : undefined} className={BAR}>
                    {hero && (
                        <HudBlock
                            ignoreAll
                            block="hero"
                            edge="left"
                            className="relative min-h-6 items-end gap-1"
                            detachedButton={
                                heroCollapsed
                                    ? 'bottom-0 left-0'
                                    : 'top-0 left-[70px]'
                            }
                        >
                            <HeroCluster hero={hero} phone />
                        </HudBlock>
                    )}
                    <HudBlock
                        ignoreAll
                        block="dock"
                        edge="bottom"
                        align="end"
                        className="relative min-w-0 flex-1"
                        detachedButton="top-0 right-1 -translate-y-full"
                    >
                        <div
                            ref={bindDock}
                            className="flex min-w-0 flex-col items-end gap-2"
                        />
                    </HudBlock>
                </div>
                <TurnDock />
                <ActionResultCard />
                {dmActive && <DmPanel phone onComplete={onComplete} />}
                <SceneDrawers drawers={drawers} />
            </div>
        </SceneProviders>
    );
});
