import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { AudioPlayerPanel } from './AudioPlayerPanel';
import { NowPlayingLabel } from './NowPlayingLabel';
import { UnlockSoundButton } from './UnlockSoundButton';

import { HudButton } from '@/components/hud';
import { cn } from '@/lib/utils';
import type { AudioDockView } from '@/types/audio';

export function AudioDockBar({
    track,
    expansion: { expanded, set },
    youtube,
}: AudioDockView & { youtube: ReactNode }) {
    const t = useTranslations('music');

        return (
            <div
                data-battle-audio="bar"
                data-tour="music.dock"
                className="flex min-w-0 items-center gap-1"
            >
                {track?.locked && (
                    <UnlockSoundButton className="size-8" />
                )}
                <HudButton
                    type="button"
                    data-tour="music.expand"
                    aria-expanded={expanded}
                    aria-label={
                        expanded
                            ? t('player.collapse')
                            : t('player.expand', {
                                  title: track?.title ?? t('player.label'),
                              })
                    }
                    onClick={() => set(!expanded)}
                    className="flex h-8 max-w-48 min-w-0 items-center gap-1.5 rounded-sm px-2 text-sm text-hud-text hover:bg-hud-panel-2"
                >
                    <NowPlayingLabel
                        title={track?.title ?? t('player.label')}
                        className="max-sm:hidden"
                    />
                </HudButton>
                <div
                    data-audio-panel={expanded ? 'open' : 'collapsed'}
                    aria-hidden={!expanded || undefined}
                    inert={!expanded}
                    className={cn(
                        expanded ? 'absolute top-full left-0 z-30 mt-2' : 'sr-only'
                    )}
                >
                    <AudioPlayerPanel view={{}}>{youtube}</AudioPlayerPanel>
                </div>
            </div>
        );
}
