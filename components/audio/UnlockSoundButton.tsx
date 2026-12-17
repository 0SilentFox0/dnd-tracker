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
    variant = 'solid',
    labelClassName,
}: {
    className?: string;
    // outline: the show's gold call to action; solid stays the battle default
    variant?: 'solid' | 'framed' | 'outline';
    labelClassName?: string;
}) {
    const t = useTranslations('music');

    const { sound } = usePlayerAudio();

    return (
        <HudButton
            type="button"
            className={cn(
                'hud-sc flex items-center justify-center',
                variant === 'framed' && AUDIO_SKIN.unlock,
                variant === 'solid' &&
                    'h-8 bg-[var(--enemy,#9c2a1d)] text-sm text-[#fffaf0]',
                variant === 'outline' &&
                    'h-8 gap-1.5 rounded-sm border border-hud-accent/60 bg-transparent text-sm text-hud-accent hover:bg-hud-accent/10',
                className
            )}
            onClick={() => {
                sound.unlock();
                void unlockSoundboard();
            }}
        >
            {variant === 'framed' && <Music className="size-5" />}
            {variant === 'outline' && (
                <Volume2 aria-hidden className="size-4 shrink-0" />
            )}
            <span className={labelClassName}>{t('player.unlock')}</span>
        </HudButton>
    );
}
