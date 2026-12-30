'use client';

import { DmPreview } from './dm-preview';
import { HeroPreview } from './hero-preview';
import { PalettePreview } from './palette-preview';

import { TurnTimerBar } from '@/components/battle/hud';
import { BattleLog } from '@/components/battle/log/BattleLog';
import { MapCameraControls } from '@/components/battle/map/camera/MapCameraControls';
import { InitiativeTrack } from '@/components/battle/participants/InitiativeTrack';
import { ParticipantList } from '@/components/battle/participants/ParticipantList';
import { RoundBadge } from '@/components/battle/scene/layout/BattleTopBar';
import { InitiativeFit } from '@/components/battle/scene/layout/InitiativeFit';
import { SceneTopButtons } from '@/components/battle/scene/layout/SceneShared';
import { DockPlate } from '@/components/battle/turn/dock/DockPlate';
import { ActionButtonDefs } from '@/components/hud';
import { CallSample } from '@/components/interface-editor/stage/CallSample';
import { ParticipantSide } from '@/lib/constants/battle';
import { useBattleSceneData, useHudBlock } from '@/lib/hooks/battle';
import { dockBudgets } from '@/lib/utils/battle/view/dock/dock-status';
import type { HudBlockId } from '@/types/battle/interface';

const noop = () => {};

function Dock() {
    const { collapsed } = useHudBlock('dock', true);

    const {
        battle: { rules },
        roster: { hero },
    } = useBattleSceneData();

    return (
        <>
            {/* the gradients of the hexagon; in battle the action dock mounts them */}
            <ActionButtonDefs />
            <DockPlate
                status={{
                    actionUsed: false,
                    bonusAvailable: true,
                    reactionAvailable: true,
                    exhausted: false,
                    budgets: hero ? dockBudgets(hero, rules) : undefined,
                }}
                economy={{ bonusAction: true, reaction: true }}
                move={{ used: 10, max: 30 }}
                compact={collapsed}
                keepEnd
                on={{ actions: noop, end: noop }}
            />
        </>
    );
}

/** Static stand-ins: nothing here loads or sends; a block with no entry is drawn as a frame */
export const PREVIEW_CONTENT: Partial<
    Record<HudBlockId, (copy: boolean) => React.ReactNode>
> = {
    topbar: () => <RoundBadge />,
    menu: () => (
        <SceneTopButtons
            ref={null}
            className="pointer-events-auto flex gap-1.5"
            settings={{}}
            drawers={{ toggle: noop, active: null }}
        />
    ),
    initiative: (copy) => (
        <InitiativeFit>
            <InitiativeTrack copy={copy} />
        </InitiativeFit>
    ),
    hero: () => <HeroPreview />,
    dm: () => <DmPreview />,
    palette: () => <PalettePreview />,
    // the battle puts the button in the slot's top left corner
    call: () => (
        <div className="flex size-full items-start">
            <CallSample />
        </div>
    ),
    dock: () => <Dock />,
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
