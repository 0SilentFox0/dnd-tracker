import { describe, expect, it } from 'vitest';

import { skillLevelsInput } from '../input';
import { proficientSkills, readSkillLevels, skillLevelOf } from '../level';

describe('skillLevelOf', () => {
    it('reads legacy booleans', () => {
        expect(skillLevelOf(true)).toBe(1);
        expect(skillLevelOf(false)).toBeNull();
        expect(skillLevelOf(undefined)).toBeNull();
    });

    it('keeps valid numeric levels and drops 0', () => {
        expect(skillLevelOf(0.5)).toBe(0.5);
        expect(skillLevelOf(1)).toBe(1);
        expect(skillLevelOf(2)).toBe(2);
        expect(skillLevelOf(0)).toBeNull();
    });

    it('rejects invalid values', () => {
        for (const bad of [3, -1, 'x', null, [], {}, NaN])
            expect(skillLevelOf(bad)).toBeNull();
    });
});

describe('readSkillLevels', () => {
    it('ignores unknown keys and non-records', () => {
        expect(
            readSkillLevels({ stealth: 2, arcana: true, bogus: 1, history: 0 })
        ).toEqual({ stealth: 2, arcana: 1 });
        expect(readSkillLevels(null)).toEqual({});
        expect(readSkillLevels([true])).toEqual({});
    });
});

describe('proficientSkills', () => {
    it('lists levels of 1 and above only', () =>
        expect(
            proficientSkills({ stealth: 0.5, arcana: true, history: 2 }).sort()
        ).toEqual(['arcana', 'history']));
});

describe('skillLevelsInput', () => {
    it('accepts legacy booleans and numbers and stores numbers', () =>
        expect(
            skillLevelsInput.parse({
                stealth: true,
                arcana: false,
                history: 0,
                athletics: 0.5,
                perception: 2,
            })
        ).toEqual({ stealth: 1, athletics: 0.5, perception: 2 }));

    it('drops unknown keys instead of storing them', () =>
        expect(skillLevelsInput.parse({ foo: true, stealth: 1 })).toEqual({
            stealth: 1,
        }));

    it('rejects other numbers', () =>
        expect(skillLevelsInput.safeParse({ stealth: 3 }).success).toBe(false));
});
