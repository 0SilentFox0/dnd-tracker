import { isImageSrc } from '@/lib/utils/common/image-url';
import type { CharacterFormData } from '@/types/characters';
import type { HeroPreview, PreviewScore } from '@/types/characters/quiz';

/** The hero's own photo, or the race art while there is none */
export const heroPortrait = (
    own: string | undefined,
    raceArt: string | null | undefined
): string | undefined =>
    own && isImageSrc(own) ? own : (raceArt ?? undefined);

export const buildHeroPreview = (
    { name, race, class: className, background }: CharacterFormData['basicInfo'],
    scores: PreviewScore[] = []
): HeroPreview => ({
    name: name ?? '',
    race: race ?? '',
    className: className ?? '',
    background: background ?? '',
    scores,
});
