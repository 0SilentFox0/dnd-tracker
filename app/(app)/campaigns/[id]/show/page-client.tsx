'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { LogOut, Presentation } from 'lucide-react';

import { AudioDock } from '@/components/audio/AudioDock';
import { AudioPlayerProvider } from '@/components/audio/AudioPlayerProvider';
import { PlayerViewToggle } from '@/components/common/shell/PlayerViewToggle';
import { DiceRoller } from '@/components/dice/DiceRoller';
import { HudPill } from '@/components/hud/page';
import { FullscreenButton } from '@/components/show/stage/FullscreenButton';
import { ShowBattleCall } from '@/components/show/stage/ShowBattleCall';
import { ShowControlPanel } from '@/components/show/stage/ShowControlPanel';
import { ShowStage } from '@/components/show/stage/ShowStage';
import { SoundboardPanel } from '@/components/soundboard/SoundboardPanel';
import { useNotify, usePlayerView, usePlayerViewKey } from '@/lib/hooks/common';
import {
    usePusherShowSync,
    useShowAudioHost,
    useShowControl,
    useShowKeys,
    useShowState,
} from '@/lib/hooks/show';

export function ShowPageClient({
    campaignId,
    isDM,
    userId,
}: {
    campaignId: string;
    isDM: boolean;
    userId: string;
}) {
    const t = useTranslations('show');

    const notify = useNotify();

    usePusherShowSync(campaignId);

    const { show } = useShowState(campaignId);

    const control = useShowControl(campaignId, notify);

    const playerView = usePlayerView(
        isDM ? { kind: 'show', id: campaignId } : null
    );

    usePlayerViewKey(playerView.toggle, isDM);

    const readOnly = isDM && playerView.enabled;

    const effectiveDM = isDM && !readOnly;

    useShowKeys(effectiveDM ? control : null);

    const host = useShowAudioHost({
        campaignId,
        isDM: effectiveDM,
        silent: readOnly,
        onFailure: notify,
    });

    return (
        <AudioPlayerProvider host={host}>
            <div className="flex min-h-[calc(100dvh-var(--app-header-h)-var(--rail-bottom-active,0px))] flex-col">
                <div className="relative min-h-[60dvh] flex-1">
                    <ShowStage
                        show={show}
                        campaignId={campaignId}
                        isDM={effectiveDM}
                        readOnly={readOnly}
                        userId={userId}
                    />
                    {show?.battle && (
                        <ShowBattleCall
                            campaignId={campaignId}
                            battle={show.battle}
                            playerView={readOnly}
                        />
                    )}
                    <div className="absolute top-3 right-3 z-20 flex gap-2">
                        {!isDM && <DiceRoller />}
                        {isDM && (
                            <PlayerViewToggle
                                enabled={playerView.enabled}
                                onToggle={playerView.toggle}
                                labels={{
                                    on: t('playerView.on'),
                                    off: t('playerView.off'),
                                }}
                                className="rounded-sm bg-black/50"
                            />
                        )}
                        <FullscreenButton />
                    </div>
                    <div className="absolute top-3 left-3 z-30 flex items-center gap-2">
                        <AudioDock placement="corner" />
                        {!isDM && (
                            <>
                                <HudPill
                                    tone="accent"
                                    icon={<Presentation />}
                                    className="h-8 bg-black/50"
                                >
                                    {t('modeBadge')}
                                </HudPill>
                                <Link
                                    href={`/campaigns/${campaignId}`}
                                    className="hud-body inline-flex h-8 items-center gap-1 rounded-sm bg-black/50 px-3 text-sm font-semibold text-hud-bone hover:bg-black/70"
                                >
                                    <LogOut className="size-4" />
                                    {t('exit')}
                                </Link>
                            </>
                        )}
                    </div>
                </div>
                {effectiveDM && (
                    <div className="px-4 pt-2">
                        <SoundboardPanel campaignId={campaignId} />
                    </div>
                )}
                {effectiveDM && (
                    <ShowControlPanel
                        campaignId={campaignId}
                        show={show}
                        control={control}
                    />
                )}
            </div>
        </AudioPlayerProvider>
    );
}
