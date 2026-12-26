'use client';

import {
    type ComponentType,
    memo,
    useCallback,
    useEffect,
    useState,
} from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { BattleToast } from './banners/BattleToast';
import { BattleStartIntro } from './intro/BattleStartIntro';
import { NoticeStackContext } from './layout/MapStrip';
import { MobileBattleLayout } from './layout/MobileBattleLayout';
import { DialogBoundary, FxBoundary, PromptBoundary } from './BattleBoundaries';
import { BattlePlayerViewToggle } from './BattlePlayerViewToggle';

import { BattleAudioProvider } from '@/components/battle/audio/BattleAudioProvider';
import { CounterWindowBanner } from '@/components/battle/counter/CounterWindowBanner';
import { CounterWindowDialog } from '@/components/battle/counter/CounterWindowDialog';
import { ReactionWindowDialog } from '@/components/battle/counter/ReactionWindowDialog';
import { BattlePreparationView } from '@/components/battle/overlays/BattlePreparationView';
import { CheckResultCard } from '@/components/battle/overlays/CheckResultCard';
import {
    useSystemBattleUi,
    useSystemFx,
} from '@/components/battle/use-system-battle-ui';
import { hudFontClassName } from '@/components/hud';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { BattleStatus, ParticipantSide } from '@/lib/constants/battle';
import {
    useBattleSceneActions,
    useBattleSceneChrome,
    useBattleSceneData,
    useBattleSceneStatus,
    useBattleStartIntro,
    useCounterNudge,
    useFxEnabled,
    useModeAutoSkip,
    usePrepRoster,
    useSpellBookPrefetch,
} from '@/lib/hooks/battle';
import {
    DESKTOP_QUERY,
    useMediaQuery,
    usePlayerViewKey,
} from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import type { BattlePreparationParticipant } from '@/types/battle';

type DesktopLayout = ComponentType<{ onComplete: () => void }>;

let desktopLayout: DesktopLayout | null = null;

let desktopLoad: Promise<void> | null = null;

// phones always use the mobile layout (in the entry chunk); the desktop one loads only on wide screens
function loadDesktopLayout() {
    desktopLoad ??= import('./layout/DesktopBattleLayout').then((m) => {
        desktopLayout = m.DesktopBattleLayout;
    });

    return desktopLoad;
}

if (typeof window !== 'undefined' && window.matchMedia?.(DESKTOP_QUERY).matches)
    void loadDesktopLayout();

function useDesktopLayout(wide: boolean): DesktopLayout | null {
    const [, setLoaded] = useState(desktopLayout !== null);

    useEffect(() => {
        if (wide && !desktopLayout)
            void loadDesktopLayout().then(() => setLoaded(true));
    }, [wide]);

    return wide ? desktopLayout : null;
}

const CompleteBattleDialog = dynamic(
    () =>
        import('@/components/battle/dm/CompleteBattleDialog').then(
            (m) => m.CompleteBattleDialog
        ),
    { ssr: false }
);

const BattleResultScreen = dynamic(
    () =>
        import('@/components/battle/overlays/BattleResultScreen').then(
            (m) => m.BattleResultScreen
        ),
    { ssr: false }
);

const DmRevivePrompt = dynamic(
    () =>
        import('@/components/battle/dm/DmRevivePrompt').then(
            (m) => m.DmRevivePrompt
        ),
    { ssr: false }
);

const PlanPendingCard = dynamic(
    () =>
        import('@/components/battle/plan/PlanPendingCard').then(
            (m) => m.PlanPendingCard
        ),
    { ssr: false }
);

const BattleFxLayer = dynamic(
    () => import('@/components/fx/BattleFxLayer').then((m) => m.BattleFxLayer),
    { ssr: false }
);

const sideCount = (
    participants: BattlePreparationParticipant[],
    side: string
) =>
    participants
        .filter((p) => p.side === side)
        .reduce((s, p) => s + (p.quantity ?? 1), 0);

const onFieldCount = (participants: BattlePreparationParticipant[]) =>
    participants.reduce(
        (s, p) =>
            s + (p.quantity ?? 1) - Math.min(p.reserved ?? 0, p.quantity ?? 1),
        0
    );

/** Renders nothing: reads the pending state so that the screen does not have to. */
function ModeAutoSkip() {
    useModeAutoSkip();

    return null;
}

/** Apart from the dialogs: a crash of one must not stop the timer that ends the wait. */
function CounterNudge() {
    useCounterNudge();

    return null;
}

/** Dialogs the battle opens by itself. */
function BattlePrompts({ system = [] }: { system?: readonly ComponentType[] }) {
    return (
        <>
            <CounterNudge />
            {[
                CounterWindowDialog,
                ReactionWindowDialog,
                ...system,
            ].map((Dialog, i) => (
                <PromptBoundary key={i}>
                    <Dialog />
                </PromptBoundary>
            ))}
        </>
    );
}

function BattlePrepScreen() {
    const tTop = useTranslations('battle.topBar');

    const {
        battle,
        viewer: { isDM },
    } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const { pending } = useBattleSceneStatus();

    const roster = usePrepRoster(battle.campaignId, battle.participants, isDM);

    return (
        <div
            className={cn(
                'battle-hud battle-prep scene-full overflow-y-auto',
                hudFontClassName
            )}
        >
            <div className="z-50 h-0">
                <BattlePlayerViewToggle className="absolute top-3 right-3" />
                <Link
                    href={`/campaigns/${battle.campaignId}`}
                    className="hud-sc absolute top-3 left-3 flex h-10 items-center text-sm text-hud-soft hover:text-hud-ink"
                >
                    {tTop('toCampaign')}
                </Link>
                <div className="fixed inset-x-4 top-16 mx-auto max-w-md">
                    <BattleToast />
                </div>
            </div>
            {isDM && (
                <OnboardingHint
                    id="dm.battle-scene"
                    className="mx-auto mt-3 max-w-md"
                />
            )}
            <BattlePreparationView
                alliesCount={sideCount(
                    battle.participants,
                    ParticipantSide.ALLY
                )}
                enemiesCount={sideCount(
                    battle.participants,
                    ParticipantSide.ENEMY
                )}
                isDM={isDM}
                onStartBattle={() => actions.start.mutate({})}
                start={{
                    pending: pending.has('start'),
                    allowed: onFieldCount(battle.participants) > 0,
                }}
                roster={roster}
                rosterPending={isDM && !roster}
            />
        </div>
    );
}

export const BattleScreen = memo(function BattleScreen() {
    const {
        battle,
        viewer: { isDM, readOnly },
        turn: { isMyTurn },
        roster: { hero },
    } = useBattleSceneData();

    const { playerView } = useBattleSceneChrome();

    usePlayerViewKey(playerView.toggle, playerView.available);

    const { notices: systemNotices, dialogs: systemDialogs } =
        useSystemBattleUi();

    // first HTML is the mobile layout so phones see no swap after hydration
    const fx = useSystemFx();

    const wide = useMediaQuery(DESKTOP_QUERY);

    const Desktop = useDesktopLayout(wide);

    const [completeOpen, setCompleteOpen] = useState(false);

    const onComplete = useCallback(() => setCompleteOpen(true), []);

    useEffect(() => {
        if (readOnly) setCompleteOpen(false);
    }, [readOnly]);

    const [notices, setNotices] = useState<HTMLElement | null>(null);

    useSpellBookPrefetch();

    const intro = useBattleStartIntro();

    const { userEnabled: fxOn } = useFxEnabled();

    useEffect(() => {
        if (!fxOn) return;

        import('@/components/fx/preload')
            .then((m) => m.preloadFx())
            .catch(() => undefined);
    }, [fxOn]);

    // one provider for both branches: its <audio> survives "Start battle"
    return (
        <BattleAudioProvider>
            <ModeAutoSkip />
            {battle.status === BattleStatus.PREPARED ? (
                <BattlePrepScreen />
            ) : (
                <div className={cn('battle-hud', hudFontClassName)}>
                    <NoticeStackContext value={notices}>
                        {Desktop ? (
                            <Desktop onComplete={onComplete} />
                        ) : (
                            <MobileBattleLayout onComplete={onComplete} />
                        )}
                    </NoticeStackContext>
                    {battle.status === BattleStatus.COMPLETED && (
                        <BattleResultScreen />
                    )}
                    <div
                        ref={setNotices}
                        data-notice-stack
                        className={cn(
                            'pointer-events-none fixed inset-x-4 z-50 mx-auto flex max-w-md flex-col gap-2 *:pointer-events-auto',
                            // a refusal must be seen over the dialog that asked for the action
                            'has-data-battle-toast:z-[60]',
                            Desktop ? 'top-[116px]' : 'top-[148px]'
                        )}
                    >
                        <BattleToast />
                        <CounterWindowBanner />
                        {systemNotices?.map((Notice, i) => (
                            <Notice key={i} />
                        ))}
                        {!isDM && hero && !isMyTurn && (
                            <OnboardingHint id="player.battle" />
                        )}
                    </div>
                    {isDM && (
                        <div className="pointer-events-none fixed inset-x-4 bottom-[calc(1rem+var(--float-bottom,0px))] z-50 mx-auto flex max-w-md flex-col gap-2 *:pointer-events-auto">
                            <PlanPendingCard
                                campaignId={battle.campaignId}
                                battleId={battle.id}
                            />
                            <DmRevivePrompt />
                        </div>
                    )}
                    <NoticeStackContext value={notices}>
                        <BattlePrompts system={systemDialogs} />
                    </NoticeStackContext>
                    {isDM && (
                        <DialogBoundary
                            open={completeOpen}
                            onClose={() => setCompleteOpen(false)}
                        >
                            <CompleteBattleDialog
                                open={completeOpen}
                                onOpenChange={setCompleteOpen}
                            />
                        </DialogBoundary>
                    )}
                    <FxBoundary>
                        <CheckResultCard />
                    </FxBoundary>
                    <FxBoundary>
                        <BattleFxLayer fx={fx} />
                    </FxBoundary>
                    {intro.playing && (
                        <BattleStartIntro
                            finish={intro.finish}
                            summary={intro.summary}
                        />
                    )}
                </div>
            )}
        </BattleAudioProvider>
    );
});
