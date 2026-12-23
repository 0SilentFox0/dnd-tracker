import { describe, expect, it } from 'vitest';

import { draftTabAvailability } from '../draft-tabs';

const ctx = {
    refsReady: true,
    raceChoices: 0,
    classMode: true,
    classPicked: false,
    hasSkills: true,
};

describe('draft tab availability', () => {
    it('shows choices and skills only when there is something to fill', () => {
        expect(draftTabAvailability(ctx)).toEqual({
            choices: false,
            skills: false,
        });
        expect(draftTabAvailability({ ...ctx, raceChoices: 2 })).toEqual({
            choices: true,
            skills: false,
        });
        expect(draftTabAvailability({ ...ctx, classPicked: true })).toEqual({
            choices: true,
            skills: true,
        });
        expect(
            draftTabAvailability({ ...ctx, classPicked: true, refsReady: false })
        ).toEqual({ choices: false, skills: false });
        expect(
            draftTabAvailability({ ...ctx, classPicked: true, hasSkills: false })
        ).toEqual({ choices: true, skills: false });
    });
});
