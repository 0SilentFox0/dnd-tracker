import { describe, expect, it } from 'vitest';

import { skillCards } from '../cards';

const scores = {
    strength: 15,
    dexterity: 12,
    constitution: 14,
    intelligence: 10,
    wisdom: 12,
    charisma: 8,
};

describe('skillCards', () => {
    it('groups all 18 skills under their ability, constitution has none', () => {
        const cards = skillCards({
            view: null,
            scores,
            saves: { fromClass: [] },
        });

        expect(cards.map((c) => c.skills.length)).toEqual([1, 3, 0, 5, 5, 4]);
        expect(cards.map((c) => c.mod)).toEqual([2, 1, 2, 0, 1, -1]);
    });

    it('adds proficiency to class and hand-set saves only', () => {
        const [str, dex, con] = skillCards({
            view: { rows: [], proficiency: 2 },
            scores,
            saves: { manual: { dexterity: true }, fromClass: ['strength'] },
        });

        expect(str.save).toEqual({
            bonus: 4,
            proficient: true,
            fromClass: true,
        });
        expect(dex.save).toEqual({
            bonus: 3,
            proficient: true,
            fromClass: false,
        });
        expect(con.save).toEqual({
            bonus: 2,
            proficient: false,
            fromClass: false,
        });
    });

    it('shows hand-set skills without a proficiency bonus when there is no ledger', () => {
        const [str] = skillCards({
            view: null,
            scores,
            manual: { athletics: true },
            saves: { fromClass: [] },
        });

        expect(str.skills[0]).toMatchObject({ level: 1, bonus: 2 });
    });
});
