import { describe, expect, it } from 'vitest';

import { rebaseChoices } from '@/systems/d20/rules/choices/rebase';
import type { ChoicesState } from '@/systems/d20/types/choices';
import type { CharacterClassEntry } from '@/systems/d20/types/classes';

const state = (
    level: number,
    choices: CharacterClassEntry['choices'],
    race = 'wood'
): ChoicesState => ({
    raceChoices: { lineage: [{ id: race }] },
    feats: [],
    classes: [{ classId: 'wizard', level, choices }],
});

describe('rebaseChoices', () => {
    it('keeps the unsaved picks and takes the level and the picks of a level-up', () => {
        const from = state(2, { cantrips: [{ id: 'light' }] });

        const data = state(2, { cantrips: [{ id: 'mending' }] }, 'drow');

        const now = state(3, {
            cantrips: [{ id: 'light' }],
            school: [{ id: 'evocation' }],
        });

        expect(rebaseChoices({ from, data }, now)).toEqual(
            state(
                3,
                {
                    cantrips: [{ id: 'mending' }],
                    school: [{ id: 'evocation' }],
                },
                'drow'
            )
        );
    });

    it('follows the classes of the hero: a new one appears, a removed one goes', () => {
        const from = state(2, {});

        const data = state(2, { cantrips: [{ id: 'mending' }] });

        const now = {
            ...from,
            classes: [{ classId: 'cleric', level: 1 }],
        };

        expect(rebaseChoices({ from, data }, now).classes).toEqual(now.classes);
    });
});
