import { describe, expect, it } from 'vitest';

import {
    draftTabErrors,
    draftTabIds,
    firstErrorTab,
    nextDraftTab,
} from '../draft-tabs';

const none = {
    noRaces: false,
    raceMissing: false,
    classMissing: false,
    scoresInvalid: false,
    choicesIncomplete: false,
};

describe('draft tabs', () => {
    it('lists only the available tabs in order', () => {
        expect(draftTabIds({ choices: false, skills: false })).toEqual([
            'basic',
            'scores',
            'story',
        ]);
        expect(draftTabIds({ choices: true, skills: true })).toEqual([
            'basic',
            'scores',
            'choices',
            'skills',
            'story',
        ]);
    });

    it('next tab is null on the last one', () => {
        const ids = draftTabIds({ choices: true, skills: false });

        expect(nextDraftTab(ids, 'basic')).toBe('scores');
        expect(nextDraftTab(ids, 'scores')).toBe('choices');
        expect(nextDraftTab(ids, 'story')).toBeNull();
    });

    it('maps flags to tabs and picks the first erroring one', () => {
        const ids = draftTabIds({ choices: true, skills: false });

        expect(firstErrorTab(ids, draftTabErrors(none))).toBeNull();
        expect(
            firstErrorTab(
                ids,
                draftTabErrors({ ...none, scoresInvalid: true, choicesIncomplete: true })
            )
        ).toBe('scores');
        expect(
            firstErrorTab(ids, draftTabErrors({ ...none, classMissing: true }))
        ).toBe('basic');
    });
});
