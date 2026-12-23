'use client';

import { useTranslations } from 'next-intl';
import { VolumeX } from 'lucide-react';

import { AUDIO_SKIN } from './hud-skin';

import { HudButton } from '@/components/hud';
import { usePlayerAudio } from '@/lib/hooks/audio';
import { unlockSoundboard } from '@/lib/hooks/soundboard';
import { cn } from '@/lib/utils';

export function UnlockSoundButton({ className }: { className?: string }) {
    const t = useTranslations('music');

    const { sound } = usePlayerAudio();

    return (
        <HudButton
            type="button"
            aria-label={t('player.unlock')}
            title={t('player.unlock')}
            className={cn(AUDIO_SKIN.sound, className)}
            onClick={() => {
                sound.unlock();
                void unlockSoundboard();
            }}
        >
            <VolumeX aria-hidden className="size-4" />
        </HudButton>
    );
}
