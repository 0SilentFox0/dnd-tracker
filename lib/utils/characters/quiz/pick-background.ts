import type { BackgroundData } from '@/types/backgrounds';
import type { CharacterFormData } from '@/types/characters';

export function pickBackground(
    prev: CharacterFormData,
    backgroundId: string,
    picked: BackgroundData | undefined
): CharacterFormData {
    return {
        ...prev,
        basicInfo: { ...prev.basicInfo, background: picked?.name ?? '' },
        choices: {
            ...prev.choices,
            raceChoices: prev.choices?.raceChoices ?? {},
            feats: prev.choices?.feats ?? [],
            backgroundId,
            backgroundChoices: {},
            backgroundFeatPicks: {},
        },
    };
}
