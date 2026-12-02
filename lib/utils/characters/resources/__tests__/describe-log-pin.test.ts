import { describe, expect, it } from 'vitest';

import { describeCharacterLog } from '@/lib/utils/characters/resources/describe-log';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const D20_RULES = RulesetSchema.parse({ system: { key: 'd20' } });

const CORE = [
    { kind: 'short_rest', data: {} },
    { kind: 'inspiration', data: { value: true } },
    { kind: 'advance', data: { kind: 'skill', key: 'a', from: 1, to: 2, cost: 5 } },
    { kind: 'xp', data: { amount: 5, total: 9 } },
] as const;

const WFRP = [
    {
        kind: 'test',
        data: {
            label: 'WS',
            roll: 30,
            reversed: true,
            target: 45,
            sl: 1,
            outcome: 'success',
            auto: null,
            difficulty: 'challenging',
        },
    },
    {
        kind: 'advance',
        data: { undo: true, kind: 'skill', key: 'a', from: 2, to: 1, cost: 5 },
    },
    { kind: 'career_set', data: { name: 'Burgher' } },
    { kind: 'career_advance', data: { tier: 2 } },
    { kind: 'downtime', data: { days: 7 } },
    { kind: 'downtime', data: { undo: true, days: 7 } },
    { kind: 'corruption', data: { undo: true } },
    {
        kind: 'corruption',
        data: {
            points: 2,
            total: 8,
            threshold: 6,
            mutation: true,
            reason: 'Warpstone',
            summary: {
                test: { roll: 80, target: 40, sl: -4, outcome: 'failure' },
                mutation: { text: { message: 'wfrpCorruption.mutations.x' } },
            },
        },
    },
    { kind: 'corruption', data: { points: 1, total: 1, threshold: 6 } },
] as const;

describe('describeCharacterLog pin', () => {
    it.each([...CORE, ...WFRP].map((e) => [e.kind, e] as const))(
        'wfrp rules: %s',
        (_k, e) => {
            expect(describeCharacterLog(e as never, WFRP_RULES)).toMatchSnapshot();
        }
    );

    it.each(CORE.map((e) => [e.kind, e] as const))(
        'd20 rules: %s',
        (_k, e) => {
            expect(describeCharacterLog(e as never, D20_RULES)).toMatchSnapshot();
        }
    );

    it('wfrp lines the same under d20 are not rendered by core', () => {
        expect(
            describeCharacterLog({ kind: 'career_set', data: {} } as never, D20_RULES)
        ).toEqual({ key: 'rest.log.system' });
    });
});
