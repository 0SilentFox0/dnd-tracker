import { describe, expect, it } from 'vitest';

import { draftSectionAvailability } from '../draft-availability';

const ctx = {
    refsReady: true,
    raceChoices: 0,
    classMode: true,
    classPicked: false,
    hasSkills: true,
};

describe('draft section availability', () => {
    it('shows choices and skills only when there is something to fill', () => {
        expect(draftSectionAvailability(ctx)).toEqual({
            choices: false,
            skills: false,
        });
        expect(draftSectionAvailability({ ...ctx, raceChoices: 2 })).toEqual({
            choices: true,
            skills: false,
        });
        expect(draftSectionAvailability({ ...ctx, classPicked: true })).toEqual({
            choices: true,
            skills: true,
        });
        expect(
            draftSectionAvailability({ ...ctx, classPicked: true, refsReady: false })
        ).toEqual({ choices: false, skills: false });
        expect(
            draftSectionAvailability({ ...ctx, classPicked: true, hasSkills: false })
        ).toEqual({ choices: true, skills: false });
    });
});
