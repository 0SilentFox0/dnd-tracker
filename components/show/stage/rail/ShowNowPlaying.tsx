'use client';

import { useTranslations } from 'next-intl';
import { Pause, Play } from 'lucide-react';

import { UnlockSoundButton } from '@/components/audio/UnlockSoundButton';
import { HudToolTile } from '@/components/hud/tool/HudToolTile';
import { usePlayerAudio } from '@/lib/hooks/audio';

export function ShowNowPlaying() {
    const t = useTranslations('music');

    const { state, sound, dm } = usePlayerAudio();

    const track = state?.track;

    if (!track) return null;

    const playing = !!state?.playing;

    return (
        <div
            data-show-now-playing
            className="flex h-10 min-w-0 items-center gap-2 [--hud-cell:36px]"
        >
            {dm && (
                <HudToolTile
                    variant="compact"
                    icon={playing ? Pause : Play}
                    label={{ name: playing ? t('dm.pause') : t('dm.play') }}
                    state={{ disabled: dm.control.pending }}
                    onClick={() =>
                        dm.control.send(
                            playing ? { action: 'pause' } : { action: 'resume' }
                        )
                    }
                />
            )}
            <span
                className="min-w-0 flex-1 truncate text-sm text-hud-muted"
                title={track.title}
            >
                {track.title}
            </span>
            {!sound.unlocked && <UnlockSoundButton variant="outline" className="shrink-0 px-2" />}
        </div>
    );
}
