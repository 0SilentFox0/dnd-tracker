'use client';

import { TurnTimerBar } from '@/components/battle/hud';
import { BattleLog } from '@/components/battle/log/BattleLog';
import { MapCameraControls } from '@/components/battle/map/camera/MapCameraControls';
import { HeroCluster } from '@/components/battle/participants/hero/HeroCluster';
import { InitiativeTrack } from '@/components/battle/participants/InitiativeTrack';
import { ParticipantList } from '@/components/battle/participants/ParticipantList';
import { RoundBadge } from '@/components/battle/scene/layout/BattleTopBar';
import { DockPlate } from '@/components/battle/turn/dock/DockPlate';
import { ParticipantSide } from '@/lib/constants/battle';
import { useBattleSceneData } from '@/lib/hooks/battle';
import type { HudBlockId, HudSize } from '@/types/battle/interface';

/** Below this width the turn block drops to its compact form */
const COMPACT_DOCK_PX = 440;

const noop = () => {};

function Hero() {
    const {
        roster: { hero },
    } = useBattleSceneData();

    return hero && <HeroCluster hero={hero} />;
}

/** Blocks that need requests, devices or actions have no entry and are drawn as a frame */
export const PREVIEW_CONTENT: Partial<
    Record<HudBlockId, (px: HudSize) => React.ReactNode>
> = {
    topbar: () => <RoundBadge />,
    initiative: () => <InitiativeTrack />,
    hero: () => <Hero />,
    dock: (px) => (
        <DockPlate
            status={{
                actionUsed: false,
                bonusAvailable: true,
                reactionAvailable: true,
                exhausted: false,
            }}
            economy={{ bonusAction: true, reaction: true }}
            move={{ used: 10, max: 30 }}
            compact={px.w < COMPACT_DOCK_PX}
            on={{ actions: noop, end: noop }}
        />
    ),
    tools: () => (
        <MapCameraControls
            zoom={1}
            canRecenter={false}
            userMoved={false}
            phone={false}
            onZoomIn={noop}
            onZoomOut={noop}
            onRecenter={noop}
        />
    ),
    timer: () => (
        <div className="ds-panel w-full px-3 pb-2">
            <TurnTimerBar />
        </div>
    ),
    party: () => (
        <div className="ds-panel size-full overflow-hidden">
            <ParticipantList side={ParticipantSide.ALLY} />
        </div>
    ),
    log: () => (
        <div className="ds-panel flex size-full flex-col overflow-hidden">
            <BattleLog />
        </div>
    ),
};
