'use client';

import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { LibrarySound, SoundPreset } from '@/types/media/soundboard';

export function useSoundLabel(sound: LibrarySound): string {
    const t = useTranslator();

    // a sound added from a link is saved without a name
    return sound.name ?? t(sound.nameKey ?? 'soundboard.upload.defaultName');
}

// starter presets arrive as translation keys, user presets as plain names
export function usePresetName(): (preset: Pick<SoundPreset, 'name'>) => string {
    const t = useTranslator();

    return (preset) =>
        preset.name.startsWith('soundboard.') ? t(preset.name) : preset.name;
}
