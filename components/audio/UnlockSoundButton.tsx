'use client';

import { useTranslations } from 'next-intl';
import { Music } from 'lucide-react';

import { AUDIO_SKIN } from './hud-skin';

import { HudButton } from '@/components/hud';
import { usePlayerAudio } from '@/lib/hooks/audio';
import { unlockSoundboard } from '@/lib/hooks/soundboard';
import { cn } from '@/lib/utils';

export function UnlockSoundButton({
    className,
    framed = false,
}: {
    className?: string;
    framed?: boolean;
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
                    : 'h-8 bg-[var(--enemy,#9c2a1d)] text-sm text-[#fffaf0]',
                className
            )}
            onClick={() => {
                sound.unlock();
                void unlockSoundboard();
            }}
        >
            {framed && <Music className="size-5" />}
            {t('player.unlock')}
        </HudButton>
    );
}
