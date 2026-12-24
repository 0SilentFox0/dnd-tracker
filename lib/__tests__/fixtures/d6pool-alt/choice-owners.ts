import type { RuleSystemHeroBuild } from '@/lib/utils/rules/systems/types';

/** A system whose heroes pick only from their species: no classes, backgrounds or feats of their own */
export const D6POOL_ALT_OWNERS: RuleSystemHeroBuild['choiceOwners'] = (
    state,
    { race: species },
    { level }
) =>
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
