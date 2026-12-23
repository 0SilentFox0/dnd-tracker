import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import type { CharacterFormData, DraftInput } from '@/types/characters';
import type { HeroPreview } from '@/types/quiz';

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
    opts: { className?: string; display?: Partial<Record<string, string | number>> }
): HeroPreview => {
    const { display = {} } = opts;

    const text = (key: string, fallback: string) =>
        display[key] !== undefined ? String(display[key]) : fallback;

    return {
        name: text('name', draft.name),
        race: text('race', draft.race),
        className: text('class', opts.className ?? draft.class),
        background: text('background', draft.background ?? ''),
        scores: ABILITY_KEYS.map((key: AbilityKey) => {
            const value = Number(display[key] ?? draft[key]);

            return { key, value, mod: getAbilityModifier(value) };
        }),
    };
};
