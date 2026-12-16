'use client';

import { AudioPlayerProvider } from '@/components/audio/AudioPlayerProvider';
import { PlayerStageChrome } from '@/components/show/stage/chrome/PlayerStageChrome';
import { ShowBattleCall } from '@/components/show/stage/ShowBattleCall';
import { ShowControlPanel } from '@/components/show/stage/ShowControlPanel';
import { ShowStage } from '@/components/show/stage/ShowStage';
import { SoundboardPanel } from '@/components/soundboard/SoundboardPanel';
import {
    useNotify,
    usePlayerView,
    usePlayerViewKey,
} from '@/lib/hooks/common';
import {
    usePusherShowSync,
    useShowAudioHost,
    useShowControl,
    useShowKeys,
    useShowState,
} from '@/lib/hooks/show';
import { cn } from '@/lib/utils';

export function ShowPageClient({
    campaignId,
    isDM,
    userId,
}: {
    campaignId: string;
    isDM: boolean;
    userId: string;
}) {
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

    const immersive = !isDM;

    useShowKeys(effectiveDM ? control : null);

    const host = useShowAudioHost({
        campaignId,
        isDM: effectiveDM,
        silent: readOnly,
        onFailure: notify,
    });

    return (
        <AudioPlayerProvider host={host}>
            <div
                data-immersive-stage={immersive || undefined}
                className={cn(
                    'flex flex-col',
                    immersive
                        ? 'h-dvh'
                        : 'min-h-[calc(100dvh-var(--app-header-h)-var(--rail-bottom-active,0px))]'
                )}
            >
                <div
                    data-show-stage-host
                    className="relative min-h-[60dvh] flex-1 bg-[var(--palette-art-shadow)]"
                >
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
                    <PlayerStageChrome
                        campaignId={campaignId}
                        isDM={isDM}
                        playerView={playerView}
                    />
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
