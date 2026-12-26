import { describe, expect, it } from 'vitest';

import { D6POOL_ALT_OWNERS } from '@/lib/__tests__/fixtures/d6pool-alt/choice-owners';
import { featsById, spellsById } from '@/systems/d20/__tests__/rules/choices/fixtures';
import { walkOwners } from '@/systems/d20/rules/choices/engine';
import { pendingCount, pendingIssues } from '@/systems/d20/rules/choices/pending';
import { pruneOwnerPicks } from '@/systems/d20/rules/choices/prune';
import type { ChoicesState } from '@/systems/d20/types/choices';
import type { Choice, ChoiceRace } from '@/systems/d20/types/choices';
import type { Picks } from '@/types/characters/picks';

const option = (id: string, level = 1): Choice => ({
    id,
    label: id,
    level,
    count: 1,
    kind: 'option',
    options: [
        { id: 'dusk', name: 'Dusk', abilities: [] },
        { id: 'dawn', name: 'Dawn', abilities: [] },
    ],
});

const gift = (level = 1): Choice => ({
    id: 'gift',
    label: 'Gift',
    level,
    count: 1,
    kind: 'feat',
    featTypes: ['general'],
});

const mothfolk = (choices: Choice[]): ChoiceRace => ({
    id: 'sp-moth',
    name: 'Mothfolk',
    choices,
});

const refs = { featsById, spellsById };

const stateOf = (raceChoices: Picks): ChoicesState => ({
    raceChoices,
    feats: [],
    classes: [],
});

const ownersOf = (state: ChoicesState, choices: Choice[], level = 1) =>
    D6POOL_ALT_OWNERS(
        state,
        { race: mothfolk(choices), classesById: {}, featsById },
        { level }
    );

const GIFT_PICKED: Picks = {
    gift: [{ id: 'f-asi', picks: { asi: [{ id: 'strength' }] } }],
};

describe('a system whose only owner of choices is the species', () => {
    const choices = [option('wings'), gift(), option('late', 5)];

    it('walks its choices and those of a picked feat', () => {
        const visits = walkOwners(
            ownersOf(stateOf(GIFT_PICKED), choices),
            refs
        );

        expect(visits.map((v) => [v.path, v.open, v.target])).toEqual([
            ['raceChoices.wings', true, 1],
            ['raceChoices.gift', true, 1],
            ['raceChoices.gift.0.asi', true, 2],
            ['raceChoices.late', false, 1],
        ]);
        expect(visits.some((v) => 'maxSlotLevel' in v)).toBe(false);
    });

    it('a feat picked under a closed choice opens nothing', () => {
        const visits = walkOwners(
            ownersOf(stateOf(GIFT_PICKED), [gift(5)]),
            refs
        );

        expect(visits.map((v) => v.open)).toEqual([false, false]);
    });

    it('counts and names what is still open', () => {
        const visits = walkOwners(
            ownersOf(stateOf(GIFT_PICKED), choices),
            refs
        );

        expect(pendingCount(visits, refs)).toBe(2);
        expect(pendingIssues(visits, refs).map((i) => i.path)).toEqual([
            'raceChoices.wings',
            'raceChoices.gift.0.asi',
        ]);
    });

    it('drops unknown picks and, by level, the ones it has not reached', () => {
        const state = stateOf({
            wings: [{ id: 'ghost' }, { id: 'dusk' }],
            gone: [{ id: 'x' }],
            late: [{ id: 'dawn' }],
        });

        const owners = ownersOf(state, choices);

        const known = pruneOwnerPicks(state, owners, refs, { byLevel: false });

        expect(known.state.raceChoices).toEqual({
            wings: [{ id: 'dusk' }],
            late: [{ id: 'dawn' }],
        });
        expect(known.dropped).toBe(2);

        const reached = pruneOwnerPicks(state, owners, refs, { byLevel: true });

        expect(reached.state.raceChoices).toEqual({ wings: [{ id: 'dusk' }] });
        expect(reached.dropped).toBe(3);
    });

    it('picks without an owner: gone from the species, kept on a class that is not in the library', () => {
        const state: ChoicesState = {
            raceChoices: { wings: [{ id: 'dusk' }] },
            feats: [{ id: 'f-alert', source: 'dm' }],
            classes: [
                { classId: 'c', level: 1, choices: { a: [{ id: 'x' }] } },
            ],
        };

        expect(
            pruneOwnerPicks(state, [], refs, { byLevel: false })
        ).toEqual({
            state: { raceChoices: {}, feats: [], classes: state.classes },
            dropped: 2,
        });
    });
});
