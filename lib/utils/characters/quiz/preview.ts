import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import { isImageSrc } from '@/lib/utils/common/image-url';
import type { CharacterFormData, DraftInput } from '@/types/characters';
import type { HeroPreview } from '@/types/quiz';

/** The hero's own photo, or the race art while there is none */
export const heroPortrait = (
    own: string | undefined,
    raceArt: string | null | undefined
): string | undefined =>
    own && isImageSrc(own) ? own : (raceArt ?? undefined);

export const buildHeroPreview = (
    data: CharacterFormData,
    opts: { classNames: Record<string, string> }
): HeroPreview => {
    const { basicInfo, abilityScores } = data;

    const classId = basicInfo.classes?.[0]?.classId;

    const className =
        (classId ? opts.classNames[classId] : undefined) ??
        basicInfo.class ??
        '';

    return {
        name: basicInfo.name ?? '',
        race: basicInfo.race ?? '',
        className,
        background: basicInfo.background ?? '',
        scores: ABILITY_KEYS.map((key: AbilityKey) => {
            const value = abilityScores[key];

            return { key, value, mod: getAbilityModifier(value) };
        }),
    };
};

export const buildDraftPreview = (
    draft: DraftInput,
    display: Partial<Record<string, string | number>> = {}
): HeroPreview => {
    const text = (key: string, fallback: string) =>
        display[key] !== undefined ? String(display[key]) : fallback;

    return {
        name: text('name', draft.name),
        race: text('race', draft.race),
        className: text('class', draft.class),
        background: text('background', draft.background ?? ''),
        scores: ABILITY_KEYS.map((key: AbilityKey) => {
            const value = Number(display[key] ?? draft[key]);

            return { key, value, mod: getAbilityModifier(value) };
        }),
    };
};
