'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Pause, Play, SkipBack, SkipForward, Square } from 'lucide-react';

import { DmPlaylist } from './DmPlaylist';
import { AUDIO_SKIN } from './hud-skin';
import { SeekBar } from './SeekBar';

import { HudIconButton } from '@/components/hud';
import { type PlayerAudioDm, usePlayerAudio } from '@/lib/hooks/audio';
import { cn } from '@/lib/utils';

function IconButton({
    label,
    onClick,
    disabled,
    primary = false,
    framed = false,
    children,
}: {
    label: string;
    onClick: () => void;
    disabled: boolean;
    primary?: boolean;
    framed?: boolean;
    children: ReactNode;
}) {
    return (
        <HudIconButton
            type="button"
            aria-label={label}
            title={label}
            onClick={onClick}
            disabled={disabled}
            size={primary ? 'md' : 'sm'}
            className={
                framed
                    ? primary
                        ? AUDIO_SKIN.transportPrimary
                        : AUDIO_SKIN.transport
                    : primary
                    ? 'rounded-full border border-hud-accent-fg/60 bg-hud-accent-fg/15 text-hud-accent-fg hover:bg-hud-accent-fg/25 disabled:opacity-50'
                    : 'rounded-full border border-hud-rule hover:border-hud-accent-fg/60 hover:text-hud-accent-fg disabled:opacity-50'
            }
        >
            {children}
        </HudIconButton>
    );
}

export function DmAudioControls({
    dm,
    framed = false,
}: {
    dm: PlayerAudioDm;
    framed?: boolean;
}) {
    const t = useTranslations('music');

    const { state } = usePlayerAudio();

    const { control, library } = dm;

    const { send, pending } = control;

    const hasTrack = !!state?.trackId;

    const playing = !!state?.playing;

    const empty = library.tracks.length === 0;

    return (
        <div className="mt-2 border-t border-hud-rule pt-3">
            <div
                data-tour="music.transport"
                className={cn(
                    'flex items-center justify-center',
                    framed ? 'gap-3' : 'gap-2'
                )}
            >
                <IconButton
                    label={t('dm.prev')}
                    onClick={() => send({ action: 'prev' })}
                    framed={framed}
                    disabled={pending || empty}
                >
                    <SkipBack className="size-4" />
                </IconButton>
                <IconButton
                    label={playing ? t('dm.pause') : t('dm.play')}
                    onClick={() =>
                        send(
                            playing
                                ? { action: 'pause' }
                                : hasTrack
                                  ? { action: 'resume' }
                                  : { action: 'next' }
                        )
                    }
                    framed={framed}
                    disabled={pending || (!hasTrack && empty)}
                    primary
                >
                    {playing ? (
                        <Pause className="size-4" />
                    ) : (
                        <Play className="size-4" />
                    )}
                </IconButton>
                <IconButton
                    label={t('dm.next')}
                    onClick={() => send({ action: 'next' })}
                    framed={framed}
                    disabled={pending || empty}
                >
                    <SkipForward className="size-4" />
                </IconButton>
                <IconButton
                    label={t('dm.stop')}
                    onClick={() => send({ action: 'stop' })}
                    framed={framed}
                    disabled={pending || !hasTrack}
                >
                    <Square className="size-4" />
                </IconButton>
            </div>
            <SeekBar
                disabled={pending}
                onSeek={(offsetSec) => send({ action: 'seek', offsetSec })}
            />
            {empty && !library.isLoading ? (
                <p className="mt-2 text-hud-muted">
                    {t.rich('dm.emptyLibrary', {
                        link: (chunks) => (
                            <Link href={dm.musicHref} className="underline">
                                {chunks}
                            </Link>
                        ),
                    })}
                </p>
            ) : (
                <DmPlaylist dm={dm} framed={framed} />
            )}
        </div>
    );
}
