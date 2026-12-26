import { previewScores } from './preview-scores';

import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import type { DraftInput } from '@/types/characters';
import type { HeroPreview } from '@/types/characters/quiz';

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
        scores: previewScores(
            Object.fromEntries(
                ABILITY_KEYS.map((key) => [
                    key,
                    Number(display[key] ?? draft[key]),
                ])
            ) as Record<AbilityKey, number>
        ),
    };
};
