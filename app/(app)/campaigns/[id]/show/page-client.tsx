'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import '@/components/hud/tool/hud-tool.css';
import { AudioPlayerProvider } from '@/components/audio/AudioPlayerProvider';
import { HUD_FRAME_PANEL } from '@/components/hud';
import { PlayerStageChrome } from '@/components/show/stage/chrome/PlayerStageChrome';
import { LiveInkSurface } from '@/components/show/stage/live/LiveInkSurface';
import { ShowControlBar } from '@/components/show/stage/rail/ShowControlBar';
import { ShowControlRail } from '@/components/show/stage/rail/ShowControlRail';
import { ShowBattleCall } from '@/components/show/stage/ShowBattleCall';
import { ShowStage } from '@/components/show/stage/ShowStage';
import { SideSheet } from '@/components/ui/side-sheet';
import {
    useMediaQuery,
    useNotify,
    usePlayerView,
    usePlayerViewKey,
} from '@/lib/hooks/common';
import {
    usePusherShowSync,
    useShowAudioHost,
    useShowControl,
    useShowHostMode,
    useShowKeys,
    useShowLiveDesk,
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
    const t = useTranslations('show');

    const notify = useNotify();

    const hostMode = useShowHostMode();

    const wide = useMediaQuery('(min-width: 1280px)');

    const [sheetOpen, setSheetOpen] = useState(false);

    const [chromeIdle, setChromeIdle] = useState(false);

    const { show } = useShowState(campaignId);

    const control = useShowControl(campaignId, notify);

    const playerView = usePlayerView(
        isDM ? { kind: 'show', id: campaignId } : null
    );

    usePlayerViewKey(playerView.toggle, isDM);

    const readOnly = isDM && playerView.enabled;

    const effectiveDM = isDM && !readOnly;

    const desk = useShowLiveDesk({
        campaignId,
        show,
        dm: effectiveDM,
        readDeck: isDM,
        notify,
    });

    usePusherShowSync(campaignId, true, desk.onEphemeral);

    const stage = useMemo(
        () =>
            (desk.stage || desk.surface) && {
                stored: [],
                ink: desk.ink,
                strike: null,
                ...desk.stage,
                surface: desk.surface && <LiveInkSurface ink={desk.surface} />,
            },
        [desk.stage, desk.surface, desk.ink]
    );

    const immersive = !isDM;

    useShowKeys(effectiveDM ? control : null, {
        KeyH: hostMode.toggle,
        ...desk.keys,
    });

    const consoleOn = effectiveDM && hostMode.mode === 'host';

    const railOn = consoleOn && wide;

    const host = useShowAudioHost({
        campaignId,
        isDM: effectiveDM,
        silent: readOnly,
        readLibrary: isDM,
        onFailure: notify,
    });

    return (
        <AudioPlayerProvider host={host}>
            <div
                data-immersive-stage={immersive || undefined}
                data-show-layout
                className={cn(
                    immersive
                        ? 'flex min-h-0 flex-1 flex-col'
                        : 'grid h-[calc(100dvh-var(--shell-header-h)-var(--rail-bottom-active,0px))] grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-3 p-3 transition-[grid-template-columns] duration-200 motion-reduce:transition-none',
                    railOn &&
                        'grid-cols-[minmax(0,1fr)_380px] min-[1600px]:grid-cols-[minmax(0,1fr)_420px] min-[2200px]:grid-cols-[minmax(0,1fr)_480px]'
                )}
            >
                <div
                    className={cn(
                        'flex min-h-0 min-w-0 flex-col',
                        immersive ? 'flex-1' : 'gap-3'
                    )}
                >
                    <div
                        data-show-stage-host
                        data-idle={chromeIdle || undefined}
                        className={cn(
                            'relative min-h-0 flex-1 overflow-hidden bg-black',
                            !immersive && 'rounded-lg max-lg:min-h-[50dvh]'
                        )}
                    >
                        <ShowStage
                            show={show}
                            campaignId={campaignId}
                            isDM={effectiveDM}
                            readOnly={readOnly}
                            userId={userId}
                            live={stage || undefined}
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
                            hostMode={wide ? hostMode : undefined}
                            onIdleChange={setChromeIdle}
                        />
                    </div>
                    {consoleOn && (
                        <ShowControlBar
                            campaignId={campaignId}
                            show={show}
                            control={control}
                            compact={!wide}
                            onOpenPanel={() => setSheetOpen(true)}
                            live={desk.bar}
                        />
                    )}
                </div>
                {railOn && (
                    <aside
                        data-show-console
                        className={cn(
                            HUD_FRAME_PANEL,
                            'flex min-h-0 flex-col self-stretch'
                        )}
                    >
                        <div className="min-h-0 flex-1 p-3">
                            <ShowControlRail
                                campaignId={campaignId}
                                show={show}
                                control={control}
                                layout="rail"
                                live={desk.panel}
                            />
                        </div>
                    </aside>
                )}
                {consoleOn && !wide && (
                    <SideSheet
                        open={sheetOpen}
                        onOpenChange={setSheetOpen}
                        title={t('rail.title')}
                        className="right-0 w-[min(92vw,420px)]"
                    >
                        <ShowControlRail
                            campaignId={campaignId}
                            show={show}
                            control={control}
                            layout="sheet"
                            live={desk.panel}
                        />
                    </SideSheet>
                )}
            </div>
        </AudioPlayerProvider>
    );
}
