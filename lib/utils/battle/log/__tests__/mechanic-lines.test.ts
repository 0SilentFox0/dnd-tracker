import { describe, expect, it } from 'vitest';

import { namedStrike } from '../mechanic-lines';

import '@/lib/test/install-systems';
import { withoutSecretNumbers } from '@/lib/utils/battle/view/redaction/log-secrets';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { mechanicVeil } from '@/lib/utils/rules/mechanics/veil';
import { crossedThresholds } from '@/lib/utils/rules/scales/conflicts';
import { buildStarter } from '@/lib/utils/rules/scales/starters';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleAction } from '@/types/battle/actions';
import type { LogLine, TextArg, TextRef } from '@/types/text';

const scale = {
    ...buildStarter('fatigue', (key) => key, new Set()),
    visibleTo: 'dm' as const,
};

const rules: Ruleset = { ...DEFAULT_RULES, scales: { list: [scale] } };

const ability = (scaleId?: string) =>
    ({
        key: 'mechanic:m:m',
        name: 'Road',
        source: { type: 'mechanic', id: 'm' },
        trigger: { event: 'turnStart' },
        effects: scaleId
            ? [{ kind: 'changeScale', scale: scaleId, op: 'add', amount: 1 }]
            : [],
    }) as never;

const read = (message: string, params: Record<string, TextArg>) =>
    withoutSecretNumbers(
        { actorId: 'x' } as BattleAction,
        [],
        () => false
    ).line({ message, params } as LogLine) as TextRef;

describe('mechanicVeil', () => {
    it('follows the scales the mechanic works with', () => {
        expect(mechanicVeil(rules, ability())).toBe('all');
        expect(mechanicVeil(rules, ability(scale.id))).toBe('dm');
        expect(mechanicVeil(rules, undefined)).toBe('dm');
    });
});

describe('namedStrike', () => {
    it('puts the mechanic above the lines of the strike', () => {
        const action = { actorName: 'Maya', resultText: 'hit' } as BattleAction;

        const named = namedStrike(action, 'freeStruckBy', {
            rules,
            owner: undefined,
            ability: { key: 'k', name: 'Road', label: undefined },
        });

        expect(named.log).toHaveLength(2);
        expect(named.log?.[0]).toMatchObject({
            message: 'abilityText.log.freeStruckBy',
            params: { ability: 'Road', name: 'Maya', veil: 'dm' },
        });
    });
});

describe('the name of a ready mechanic', () => {
    it('stays a ref, translated where it is read', () => {
        const label = { message: 'rules.readyMechanics.opportunity.name' };

        const named = namedStrike(
            { actorName: 'Maya', resultText: '' } as BattleAction,
            'struckBy',
            {
                rules,
                owner: undefined,
                ability: { key: 'k', name: 'x', label },
            }
        );

        expect(named.log?.[0]).toMatchObject({ params: { ability: label } });
    });
});

describe('crossedThresholds', () => {
    const marks = {
        thresholds: [
            { when: 'atLeast' as const, value: 2 },
            { when: 'atLeast' as const, value: 4 },
        ],
    };

    it('tells both ways and two thresholds at once', () => {
        expect(crossedThresholds(marks, 0, 5).on).toHaveLength(2);
        expect(crossedThresholds(marks, 5, 3).off).toEqual([marks.thresholds[1]]);
        expect(crossedThresholds(marks, 2, 3)).toEqual({ on: [], off: [] });
    });
});

describe('what a player reads of a hidden scale', () => {
    const change = {
        ability: 'Road',
        target: 'Maya',
        scale: 'Doom',
        from: 2,
        to: 3,
    };

    it('names neither the scale nor the mechanic', () => {
        const line = read('abilityText.log.changeScaleBy', {
            ...change,
            veil: 'dm',
            byVeil: 'dm',
        });

        expect(line).toEqual({
            message: 'abilityText.log.stateChanged',
            params: { target: 'Maya' },
        });
    });

    it('drops only the mechanic of another hidden scale', () => {
        const line = read('abilityText.log.changeScaleBy', {
            ...change,
            veil: 'all',
            byVeil: 'dm',
        });

        expect(line.message).toBe('abilityText.log.changeScale');
        expect(line.params).toMatchObject({ from: 2, to: 3 });
        expect(line.params).not.toHaveProperty('ability');
    });

    it('says of a threshold only that the state changed', () => {
        const line = read('abilityText.log.thresholdOn', {
            target: 'Maya',
            threshold: 'Tired',
            veil: 'dm',
        });

        expect(line).toEqual({
            message: 'abilityText.log.stateChanged',
            params: { target: 'Maya', veil: 'dm' },
        });
    });

    it.each([
        ['struckBy', { name: 'Maya', ability: 'Road' }],
        ['freeStruckBy', { name: 'Maya', ability: 'Road' }],
    ])('%s hides its name', (key, params) => {
        const line = read(`abilityText.log.${key}`, { ...params, veil: 'dm' });

        expect(line.message).toBe(`abilityText.log.${key}Hidden`);
        expect(JSON.stringify(line)).not.toMatch(/Tired|Road/);
    });
});
