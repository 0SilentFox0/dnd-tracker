import type {
    ChoiceOwnerVisit,
    ChoiceWalkState,
    WalkRefs,
} from '@/lib/utils/characters/choices/owners';

/** A system whose heroes pick only from their species: no classes, backgrounds or feats of their own */
export const D6POOL_ALT_OWNERS = (
    state: ChoiceWalkState,
    { race: species }: WalkRefs,
    { level }: { level: number }
): readonly ChoiceOwnerVisit[] =>
    species
        ? [
              {
                  choiceOwner: 'race',
                  defs: species.choices,
                  picks: state.raceChoices,
                  level,
                  columns: [],
                  path: 'raceChoices',
                  legacyPath: 'species',
              },
          ]
        : [];
