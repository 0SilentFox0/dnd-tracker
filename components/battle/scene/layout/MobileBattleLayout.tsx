'use client';

import dynamic from 'next/dynamic';

import { BattleTopBar } from './BattleTopBar';
import { HudBlock } from './HudBlock';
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
import { InitiativeTrack } from '@/components/battle/participants/InitiativeTrack';
import { ParticipantList } from '@/components/battle/participants/ParticipantList';
import { TurnDock } from '@/components/battle/turn/dock/TurnDock';
import { ParticipantSide } from '@/lib/constants/battle';
import {
    MAP_TAB,
    useBattleSceneChrome,
    useBattleSceneData,
    useBattleSceneIntents,
    useMobileBattleTabs,
    useSceneChrome,
    useSceneDrawers,
    useTrackReorder,
} from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';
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

export function MobileBattleLayout({
    onComplete,
}: {
    onComplete?: () => void;
}) {
    const {
        battle,
        viewer: { isDM, readOnly },
        turn: { isMyTurn },
        roster: { hero },
    } = useBattleSceneData();

    const { intents } = useBattleSceneIntents();

    const { log } = useBattleSceneChrome();

    const onReorder = useTrackReorder();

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

    const dmActive = isDM && !readOnly;

    const turnKey =
        hero && isMyTurn ? myTurnKey(hero, battle.currentRound) : null;

    return (
        <SceneProviders slots={slots} resultSlot={resultSlot}>
            <div className="scene-full relative overflow-hidden">
                <div className="absolute inset-0">
                    {mapView ? (
                        <main className="absolute inset-0">
                            <BattleMapPanel phone onBusyChange={setMapBusy} />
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
                        <HudBlock
                            ignoreAll
                            block="initiative"
                            edge="top"
                            detachedButton="relative mt-1 shrink-0"
                            className={cn(
                                'absolute bottom-0 left-0 items-start',
                                dmActive ? 'top-[5.75rem]' : 'top-[2.5rem]'
                            )}
                        >
                            <div className="flex min-h-0 items-start">
                                <InitiativeTrack
                                    compact
                                    vertical
                                    onReorder={onReorder}
                                />
                            </div>
                        </HudBlock>
                    </div>
                    <SceneNotices />
                    <TokenBubble mapBusy={mapBusy} />
                    {!dmActive && (
                        <AudioDock placement="strip" collapseOn={turnKey} />
                    )}
                    <SceneTopButtons
                        ref={topButtonsRef}
                        className="pointer-events-none absolute top-0.5 right-2 z-30 flex gap-1.5"
                        phone
                        settings={{ tabs: { value: tab, set: setTab } }}
                        drawers={drawers}
                    />
                    <div
                        ref={setResultSlot}
                        className="pointer-events-none absolute inset-x-0 bottom-24 z-20 flex flex-col items-center *:pointer-events-auto"
                    />
                </div>
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end gap-2 px-2 pt-2 pb-1 *:pointer-events-auto">
                    {hero && (
                        <HudBlock
                            ignoreAll
                            block="hero"
                            edge="left"
                            className="items-end gap-1"
                        >
                            <HeroCluster hero={hero} phone />
                        </HudBlock>
                    )}
                    <HudBlock
                        ignoreAll
                        block="dock"
                        edge="bottom"
                        align="end"
                        className="min-w-0 flex-1"
                    >
                        <div
                            ref={bindDock}
                            className="flex min-w-0 flex-col items-end"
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
}
