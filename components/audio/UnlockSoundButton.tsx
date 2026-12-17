'use client';

import { useTranslations } from 'next-intl';
import { Music, Volume2 } from 'lucide-react';

import { AUDIO_SKIN } from './hud-skin';

import { HudButton } from '@/components/hud';
import { usePlayerAudio } from '@/lib/hooks/audio';
import { unlockSoundboard } from '@/lib/hooks/soundboard';
import { cn } from '@/lib/utils';

export function UnlockSoundButton({
    className,
    framed = false,
    labelClassName,
}: {
    className?: string;
    framed?: boolean;
    labelClassName?: string;
}) {
    const t = useTranslations('music');

    const { sound } = usePlayerAudio();

    return (
        <HudButton
            type="button"
            className={cn(
                'hud-sc flex items-center justify-center',
                framed
                    ? AUDIO_SKIN.unlock
                    : 'h-8 gap-1.5 rounded-md border border-hud-accent/60 bg-transparent text-sm text-hud-accent hover:bg-hud-accent/10',
                className
            )}
            onClick={() => {
                sound.unlock();
                void unlockSoundboard();
            }}
        >
            {framed ? (
                <Music className="size-5" />
            ) : (
                <Volume2 aria-hidden className="size-4 shrink-0" />
            )}
            <span className={labelClassName}>{t('player.unlock')}</span>
        </HudButton>
    );
}
