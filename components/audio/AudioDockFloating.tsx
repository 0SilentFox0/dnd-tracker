import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { AudioPlayerPanel } from './AudioPlayerPanel';
import { NowPlayingLabel } from './NowPlayingLabel';
import { UnlockSoundButton } from './UnlockSoundButton';

import { HudButton } from '@/components/hud';
import { cn } from '@/lib/utils';
import type { AudioDockView } from '@/types/audio';

export function AudioDockFloating({
    placement,
    track,
    expansion: { expanded, set },
    options: { video, unlock },
    youtube,
}: AudioDockView & {
    placement: 'corner' | 'strip' | 'inline';
    options: { video: boolean; unlock: boolean };
    youtube: ReactNode;
}) {
    const t = useTranslations('music');

    const inline = placement === 'inline';

    const strip = placement === 'strip';

    return (
        <div
            data-battle-audio={placement}
            data-tour="music.dock"
            className={cn(
                strip &&
                    'pointer-events-none absolute inset-x-2 top-[2.75rem] bottom-2 z-40 flex flex-col items-start justify-start'
            )}
        >
            <div
                className={cn(
                    strip && 'pointer-events-auto flex min-h-0 flex-col'
                )}
            >
                <div
                    data-audio-panel={expanded ? 'open' : 'collapsed'}
                    aria-hidden={!expanded || undefined}
                    inert={!expanded}
                    className={cn(
                        !expanded ? 'sr-only' : strip && 'flex min-h-0 flex-col'
                    )}
                >
                    <AudioPlayerPanel
                        view={{
                            onCollapse: inline
                                ? undefined
                                : () => set(false),
                            capped: strip,
                            full: inline,
                            noVideo: !video,
                            noUnlock: !unlock,
                        }}
                    >
                        {youtube}
                    </AudioPlayerPanel>
                </div>
                {!expanded && (
                    <div className="flex items-center gap-1.5">
                        {track?.locked && (
                            <UnlockSoundButton className="size-8 rounded-full bg-black/85 shadow-lg" />
                        )}
                        <HudButton
                            type="button"
                            data-tour="music.expand"
                            aria-label={t('player.expand', {
                                title: track?.title ?? t('player.label'),
                            })}
                            onClick={() => set(true)}
                            className="flex h-8 max-w-48 items-center gap-1.5 rounded-full border border-hud-rule bg-black/85 px-3 text-xs text-hud-bone shadow-lg"
                        >
                            <NowPlayingLabel
                                title={track?.title ?? t('player.label')}
                            />
                        </HudButton>
                    </div>
                )}
            </div>
        </div>
    );
}
