'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown, Video, Volume2, VolumeX } from 'lucide-react';

import { DmAudioControls } from './DmAudioControls';
import { AUDIO_SKIN } from './hud-skin';
import { NowPlayingLabel } from './NowPlayingLabel';
import { UnlockSoundButton } from './UnlockSoundButton';

import { HudButton } from '@/components/hud';
import { Slider } from '@/components/ui/slider';
import { usePlayerAudio } from '@/lib/hooks/audio';
import { cn } from '@/lib/utils';

export function AudioPlayerPanel({
    view,
    children,
}: {
    // noVideo: the dock owns no player, so a video toggle would be dead; noUnlock: unlock lives elsewhere
    view: {
        onCollapse?(): void;
        capped?: boolean;
        full?: boolean;
        noVideo?: boolean;
        noUnlock?: boolean;
    };
    children?: ReactNode;
}) {
    const t = useTranslations('music');

    const { state, sound, prefs, dm, youtube } = usePlayerAudio();

    const muteLabel = prefs.muted ? t('player.muteOn') : t('player.muteOff');

    return (
        <section
            aria-label={t('player.label')}
            className={cn(
                view.full
                    ? 'w-full text-sm text-hud-bone'
                    : 'w-56 rounded-lg border border-hud-rule bg-gradient-to-b from-hud-panel-2 to-hud-panel p-3 text-xs text-hud-bone shadow-lg',
                view.capped &&
                    'max-h-[50dvh] min-h-0 overflow-y-auto overscroll-contain pt-0'
            )}
        >
            <header
                data-audio-header
                className={cn(
                    'flex items-center gap-2',
                    view.capped && 'sticky top-0 z-10 bg-black pt-2'
                )}
            >
                <NowPlayingLabel
                    title={state?.track?.title ?? t('player.silence')}
                    className="min-w-0 flex-1"
                />
                {state?.trackId && !state.playing && (
                    <span className="text-hud-muted">{t('player.paused')}</span>
                )}
                {state?.track?.kind === 'youtube' && !view.noVideo && (
                    <HudButton
                        type="button"
                        aria-pressed={prefs.video.shown}
                        onClick={() => prefs.video.set(!prefs.video.shown)}
                        className={cn(
                            'flex items-center gap-1 rounded-sm px-1 hover:text-hud-bone',
                            prefs.video.shown
                                ? 'text-hud-accent-fg'
                                : 'text-hud-muted'
                        )}
                    >
                        <Video className="size-3.5" />
                        {t('player.video')}
                    </HudButton>
                )}
                {view.onCollapse && (
                    <HudButton
                        type="button"
                        data-tour="music.collapse"
                        aria-label={t('player.collapse')}
                        onClick={view.onCollapse}
                        className="flex size-8 items-center justify-center text-hud-muted hover:text-hud-bone"
                    >
                        <ChevronDown className="size-4" />
                    </HudButton>
                )}
            </header>
            {(sound.unlocked || !view.noUnlock) && (
                <div className="mt-2 flex items-center gap-2">
                    {sound.unlocked ? (
                        <HudButton
                            type="button"
                            aria-label={muteLabel}
                            title={muteLabel}
                            aria-pressed={prefs.muted}
                            onClick={prefs.toggleMute}
                            className={cn(
                                AUDIO_SKIN.sound,
                                !prefs.muted && AUDIO_SKIN.soundOn
                            )}
                        >
                            {prefs.muted ? (
                                <VolumeX className="size-4" />
                            ) : (
                                <Volume2 className="size-4" />
                            )}
                        </HudButton>
                    ) : (
                        <UnlockSoundButton />
                    )}
                    <Slider
                        aria-label={t('player.volume')}
                        min={0}
                        max={1}
                        step={0.05}
                        value={prefs.volume}
                        onValueChange={(v) => prefs.setVolume(v)}
                        className="flex-1 accent-hud-accent"
                    />
                </div>
            )}
            {sound.failed && (
                <p role="alert" className="mt-1 text-[var(--enemy)]">
                    {t('player.trackUnavailable')}
                </p>
            )}
            {view.noVideo && youtube.needsTap && (
                <p className="mt-1 text-hud-muted">{t('player.tapPlayer')}</p>
            )}
            {view.noVideo && youtube.failed && (
                <p role="alert" className="mt-1 text-[var(--enemy)]">
                    {t('player.videoUnavailable')}
                </p>
            )}
            {children}
            {dm && <DmAudioControls dm={dm} framed={view.full} />}
        </section>
    );
}
