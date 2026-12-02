import { describe, expect, it } from 'vitest';

import {
    type Row,
    WFRP_ROW_KINDS,
    type WfrpData,
} from '../../systems/wfrp/common';
import { spellIssues } from '../../systems/wfrp/spells';
import { wfrpIssues } from '../../systems/wfrp/validate';

const featIssues = (effects: object[]): string => {
    const data = {
        ...Object.fromEntries(WFRP_ROW_KINDS.map((k) => [k, []])),
        raceProfiles: [],
        feats: [
            {
                name: 'Fixture Feat',
                abilities: [{ trigger: { event: 'passive' }, effects }],
            },
        ],
    } as unknown as WfrpData;

    return wfrpIssues(data).join('\n');
};

const power = {
    kind: 'dealDamage',
    amount: { spellRoll: 100 },
    damageType: 'magic',
};

const boon = (stat: string, withDuration = true) => ({
    kind: 'modifyStat',
    stat,
    flat: 10,
    target: { kind: 'ally' },
    ...(withDuration && { duration: { rounds: 3 } }),
});

const dart: Row = {
    name: 'Fixture Dart',
    level: 1,
    cost: 'action',
    description: 'A hissing dart of flame that leaves its mark smouldering.',
    casting: { magic: { cn: 4, kind: 'arcane', overcast: null, attribute: null } },
    targeting: { kind: 'enemy', range: 90 },
    dice: 1,
    spellEffects: [power],
    lists: ['School of Embers'],
};

const issues = (over: Partial<Row>): string =>
    spellIssues({ ...dart, ...over }).join('\n');

describe('spell effects', () => {
    it('one power plus two supports is accepted', () => {
        const row = {
            targeting: { kind: 'ally', range: 30 },
            spellEffects: [
                {
                    kind: 'heal',
                    amount: { spellRoll: 100 },
                },
                boon('wfrpS'),
                boon('wfrpT'),
            ],
        };

        expect(issues(row)).not.toContain('at most one');
        expect(issues(row)).not.toContain('does not fit');
    });

    it('two powers are rejected', () => {
        expect(issues({ spellEffects: [power, power] })).toContain(
            'at most one power'
        );
    });

    it('a characteristic boon needs a duration', () => {
        const base = {
            dice: 0,
            targeting: { kind: 'ally', range: 30 },
        };

        expect(issues({ ...base, spellEffects: [boon('wfrpS')] })).toBe('');
        expect(
            issues({ ...base, spellEffects: [boon('wfrpS', false)] })
        ).toContain('needs a duration');
    });

    it('a damage rider rides on a power and takes no duration', () => {
        const drain = {
            kind: 'maxHpBoost',
            reduce: true,
            fromDamageDealt: true,
            amount: { percentOf: 'eventDamage', value: 50 },
        };

        expect(
            issues({ spellEffects: [power, drain] })
        ).not.toContain('rider');
        expect(issues({ dice: 0, spellEffects: [drain] })).toContain(
            'rider needs'
        );
        expect(
            issues({
                spellEffects: [
                    power,
                    { ...drain, duration: { rounds: 2 } },
                ],
            })
        ).toContain('takes no duration');
    });

    it('a heal rider is told apart from a power heal', () => {
        const heal = {
            kind: 'heal',
            amount: { percentOf: 'eventDamage', value: 50 },
            target: 'self',
        };

        expect(issues({ spellEffects: [power, heal] })).not.toContain(
            'amount must be'
        );
        expect(
            issues({ spellEffects: [power, { ...heal, target: 'ally' }] })
        ).toContain('must target "self"');
    });

    it('a granted ability may carry a test mod', () => {
        const grant = {
            kind: 'grantAbility',
            target: { kind: 'ally' },
            duration: { rounds: 3 },
            ability: {
                effects: [{ kind: 'wfrpTestMod', test: 'lore', sl: 1 }],
            },
        };

        expect(
            issues({
                dice: 0,
                targeting: { kind: 'ally', range: 30 },
                spellEffects: [grant],
            })
        ).toBe('');
    });
});

describe('feat abilities', () => {
    it('accepts a test mod and a characteristic stat', () => {
        expect(
            featIssues([{ kind: 'wfrpTestMod', test: 'lore', sl: 1 }])
        ).toBe('');
        expect(
            featIssues([{ kind: 'modifyStat', stat: 'wfrpS', flat: 5 }])
        ).toBe('');
    });

    it('rejects a malformed test key', () => {
        expect(
            featIssues([{ kind: 'wfrpTestMod', test: 'Lore Law', sl: 1 }])
        ).toContain('acts on a wfrp hero');
    });
});
