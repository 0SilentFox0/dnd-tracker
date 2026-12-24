import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import type { DraftInput } from '@/types/characters';
import type { HeroPreview } from '@/types/quiz';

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
