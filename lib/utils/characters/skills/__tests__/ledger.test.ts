import { describe, expect, it } from 'vitest';

import { skillBudget, skillLedger, type SkillLedgerInput } from '../ledger';

import { VOCAB_SKILLS } from '@/lib/utils/rules/systems/skill-keys';

const scores = {
    strength: 10,
    dexterity: 10,
    constitution: 10,
    intelligence: 10,
    wisdom: 14,
    charisma: 10,
};

const base: SkillLedgerInput = {
    skills: VOCAB_SKILLS,
    scores,
    proficiency: 2,
    background: [],
    classPicked: [],
    racePicked: [],
    expertise: [],
    manual: {},
    halfProficiency: false,
};

const row = (i: Partial<SkillLedgerInput>, skill = 'perception') =>
    skillLedger({ ...base, ...i }).find((r) => r.skill === skill)!;

describe('skillLedger', () => {
    it('empty sources give level 0 and bonus = mod', () => {
        const rows = skillLedger(base);

        expect(rows).toHaveLength(18);
        expect(rows.every((r) => r.level === 0 && r.bonus === r.mod)).toBe(
            true
        );
    });

    it('proficiency adds the bonus and reads the live modifier', () => {
        expect(row({ background: ['perception'] }).bonus).toBe(4);
        expect(
            row({
                background: ['perception'],
                scores: { ...scores, wisdom: 18 },
            }).bonus
        ).toBe(6);
    });

    it('expertise on a proficient skill doubles', () => {
        const r = row({
            classPicked: ['perception'],
            expertise: ['perception'],
        });

        expect(r.level).toBe(2);
        expect(r.bonus).toBe(6);
    });

    it('expertise without proficiency does not raise the level', () => {
        expect(row({ expertise: ['perception'] }).level).toBe(0);
    });

    it.each([
        [3, 1],
        [2, 1],
        [4, 2],
    ])('half with prof %i gives +%i', (proficiency, add) => {
        const r = row({ halfProficiency: true, proficiency });

        expect(r.level).toBe(0.5);
        expect(r.bonus).toBe(2 + add);
        expect(r.sources).toEqual([{ kind: 'half' }]);
    });

    it('half never lowers proficiency', () => {
        const r = row({ halfProficiency: true, racePicked: ['perception'] });

        expect(r.level).toBe(1);
        expect(r.bonus).toBe(4);
    });

    it('manual 2 without sources is expertise', () => {
        const r = row({ manual: { perception: 2 } });

        expect(r.level).toBe(2);
        expect(r.sources).toEqual([{ kind: 'manual' }]);
    });

    it('does not list a manual source that is not above the derived level', () => {
        const r = row({
            background: ['perception'],
            manual: { perception: 1 },
        });

        expect(r.sources).toEqual([{ kind: 'background' }]);
    });

    it('legacy boolean manual counts as proficiency', () => {
        expect(row({ manual: { perception: true } }).level).toBe(1);
    });
});

describe('skillBudget', () => {
    it('omits rows with allowed 0', () => {
        const rows = skillBudget({
            background: ['arcana', 'history'],
            backgroundAllowed: 2,
            classPicked: [],
            classAllowed: 2,
            racePicked: [],
            raceAllowed: 0,
        });

        expect(rows).toEqual([
            { source: 'background', picked: 2, allowed: 2 },
            { source: 'class', picked: 0, allowed: 2 },
        ]);
    });
});
