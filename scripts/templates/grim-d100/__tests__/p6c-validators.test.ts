import { describe, expect, it } from 'vitest';

import {
    type Row,
    WFRP_ROW_KINDS,
    type WfrpData,
} from '../../systems/wfrp/common';
import { spellIssues } from '../../systems/wfrp/spells';
import { wfrpIssues } from '../../systems/wfrp/validate';

const base: Row = {
    name: 'Fixture Hex',
    level: 1,
    cost: 'action',
    description: 'A creeping hex that saps the will of its victim over time.',
    casting: { magic: { cn: 4, kind: 'arcane', overcast: null } },
    targeting: { kind: 'enemy', range: 90 },
    dice: 1,
    spellEffects: [
        { kind: 'dealDamage', amount: { spellRoll: 100 }, damageType: 'magic' },
    ],
    lists: ['School of Embers'],
};

const issues = (over: Partial<Row>): string =>
    spellIssues({ ...base, ...over }).join('\n');

const grant = (effect: object): Partial<Row> => ({
    dice: 0,
    targeting: { kind: 'self' },
    spellEffects: [
        {
            kind: 'grantAbility',
            target: 'self',
            duration: { rounds: 3 },
            ability: { trigger: { event: 'passive' }, effects: [effect] },
        },
    ],
});

describe('systemTest resolution', () => {
    it('accepts a known test and difficulty', () => {
        expect(
            issues({
                resolution: {
                    kind: 'systemTest',
                    test: 'cool',
                    difficulty: 'challenging',
                },
            })
        ).toBe('');
    });

    it('rejects an unknown test, difficulty and resolution kind', () => {
        expect(
            issues({ resolution: { kind: 'systemTest', test: 'bogus' } })
        ).toContain('"bogus" is not a wfrp test');
        expect(
            issues({
                resolution: {
                    kind: 'systemTest',
                    test: 'cool',
                    difficulty: 'nope',
                },
            })
        ).toContain('difficulty');
        expect(issues({ resolution: { kind: 'save' } })).toContain(
            'resolution kind'
        );
    });
});

describe('wfrpCastMod and wfrpFortune', () => {
    it('a grant may carry a valid wfrpCastMod only', () => {
        const cm = { kind: 'wfrpCastMod', direction: 'incoming', sl: -2 };

        expect(issues(grant(cm))).toBe('');
        expect(issues(grant({ ...cm, sl: 0 }))).toContain('not honoured');
    });

    it('a self fortune spell needs no duration; others are rejected', () => {
        const fortune = {
            kind: 'wfrpFortune',
            pool: 'fortune',
            gain: 1,
            perSl: 2,
        };

        const own = { dice: 0, targeting: { kind: 'self' } };

        expect(issues({ ...own, spellEffects: [fortune] })).toBe('');
        expect(
            issues({
                dice: 0,
                targeting: { kind: 'ally', range: 30 },
                spellEffects: [fortune],
            })
        ).toContain('does not fit a fortune spell');
        expect(
            issues({ ...own, spellEffects: [{ ...fortune, gain: 9 }] })
        ).toContain('not allowed');
    });

    it('an attribute list rejects a forbidden condition', () => {
        const magic = (attribute: object[]) => ({
            casting: {
                magic: { cn: 4, kind: 'arcane', overcast: null, attribute },
            },
        });

        expect(
            issues(
                magic([{ condition: 'stunned' }, { condition: 'unconscious' }])
            )
        ).toContain('"unconscious" is not allowed');
    });
});

describe('talents', () => {
    it('allow wfrpCastMod dispel', () => {
        const data = {
            ...Object.fromEntries(WFRP_ROW_KINDS.map((k) => [k, []])),
            raceProfiles: [],
            feats: [
                {
                    name: 'Fixture Feat',
                    abilities: [
                        {
                            trigger: { event: 'passive' },
                            effects: [
                                {
                                    kind: 'wfrpCastMod',
                                    direction: 'dispel',
                                    sl: 1,
                                },
                            ],
                        },
                    ],
                },
            ],
        } as unknown as WfrpData;

        expect(wfrpIssues(data).join('\n')).not.toContain('wfrpCastMod');
    });
});
