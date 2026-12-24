import { buildDraftPreview } from './draft-preview';

import {
    type FeatureSources,
    heroFeatures,
} from '@/lib/utils/characters/quiz/features';
import { heroPortrait } from '@/lib/utils/characters/quiz/preview';
import type { DraftInput } from '@/types/characters';
import type { HeroFeature } from '@/types/quiz';

type PreviewRace = NonNullable<FeatureSources['race']> & {
    name: string;
    icon?: string | null;
};

interface PlayerPreviewInput {
    draft: DraftInput;
    /** values the roll animation shows now, `undefined` when nothing rolls */
    display?: Partial<Record<string, string | number>>;
    portraitSettled: boolean;
    races: readonly PreviewRace[];
    cls: FeatureSources['cls'];
    background: { name?: string; feat: FeatureSources['feat'] };
    shows: { lineage: boolean; background: boolean };
}

/** The hero card of the player quiz */
export function buildPlayerPreview({
    draft,
    display,
    portraitSettled,
    races,
    cls,
    background,
    shows,
}: PlayerPreviewInput) {
    const card = buildDraftPreview(draft, display);

    const avatar = display?.avatar;

    const race = races.find((r) => r.name === card.race);

    const facts: { kind: HeroFeature['source']; text: string }[] = [
        ...(shows.lineage ? [{ kind: 'race' as const, text: card.race }] : []),
        { kind: 'class', text: card.className },
        ...(shows.background
            ? [{ kind: 'background' as const, text: background.name ?? '' }]
            : []),
    ];

    return {
        card,
        portraitRolling: avatar !== undefined && !portraitSettled,
        portrait: heroPortrait(
            avatar !== undefined ? String(avatar) : draft.avatar,
            race?.icon
        ),
        facts,
        features: heroFeatures({ race, cls, feat: background.feat }),
    };
}
