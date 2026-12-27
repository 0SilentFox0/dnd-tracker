import { describe, expect, it } from 'vitest';

import {
    ACTION_BUDGETS_DEFAULTS,
    nextBudget,
} from '../defaults';
import { ACTION_BUDGET_PRESETS } from '../presets';
import { ActionBudgetsShape } from '../schema';

import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { mergeRules, parseRules } from '@/lib/utils/rules/schema';

const read = (actionBudgets: unknown) =>
    parseRules({ system: { key: 'dnd5e' }, actionBudgets }).actionBudgets;

const own = ACTION_BUDGET_PRESETS[0].rules;

const patched = (actionBudgets: Record<string, unknown>) =>
    mergeRules(DEFAULT_RULES, { actionBudgets });

const budget = (id: string, perTurn: number) => ({
    id,
    name: '',
    color: own.budgets[0].color,
    perTurn,
});

describe('actionBudgets section', () => {
    it('reads a missing and an empty section as the default', () => {
        expect(read(undefined)).toEqual(ACTION_BUDGETS_DEFAULTS);
        expect(read({})).toEqual(ACTION_BUDGETS_DEFAULTS);
    });

    it('the presets are valid', () => {
        for (const { rules } of ACTION_BUDGET_PRESETS)
            expect(ActionBudgetsShape.parse(rules)).toEqual(rules);
    });

    it('a broken price does not lose the budgets or the other prices', () => {
        const section = read({
            ...own,
            costs: {
                move: { budget: 'main', amount: 1 },
                attack: { budget: 'main', amount: 0 },
                spell: { budget: 'main', amount: 'two' },
                ability: { budget: 'gone', amount: 1 },
                nonsense: { budget: 'main', amount: 1 },
            },
        });

        expect(section.mode).toBe('own');
        expect(section.budgets).toEqual(own.budgets);
        expect(section.costs).toEqual({ move: { budget: 'main', amount: 1 } });
    });

    it('refuses a free second attack on write', () => {
        const costs = { secondAttack: { budget: 'minor', amount: 0 } };

        expect(patched({ ...own, costs }).ok).toBe(false);
    });

    it('reads a stored free second attack as 1', () => {
        const move = { budget: 'main', amount: 1 };

        const section = read({
            ...own,
            costs: {
                move,
                secondAttack: { budget: 'main', amount: 0 },
            },
        });

        expect(section.budgets).toEqual(own.budgets);
        expect(section.costs).toEqual({
            move,
            secondAttack: { budget: 'main', amount: 1 },
        });
    });

    it('adds the bonus budget back before a new one', () => {
        const added = nextBudget([budget('main', 1)]);

        expect(added).toMatchObject({ id: 'minor', perTurn: 1 });
        expect(nextBudget([budget('main', 1), added]).id).toBe('budget3');
    });

    it('a broken budget or limit is dropped alone', () => {
        const section = read({
            ...own,
            budgets: [...own.budgets, budget('rage', 10)],
            limits: [
                { use: 'spell', perTurn: 1 },
                { use: 'attack', perTurn: 0 },
            ],
        });

        expect(section.budgets).toEqual(own.budgets);
        expect(section.limits).toEqual([{ use: 'spell', perTurn: 1 }]);
    });

    it('without the main budget the whole section is the system one', () => {
        expect(read({ ...own, budgets: [budget('minor', 1)] })).toEqual(
            ACTION_BUDGETS_DEFAULTS
        );
        expect(read({ ...own, budgets: [budget('main', 0)] })).toEqual(
            ACTION_BUDGETS_DEFAULTS
        );
    });

    it.each([
        ['a fifth budget', { budgets: ['main', 'a', 'b', 'c', 'd'] }],
        ['no main budget', { budgets: ['minor'] }],
    ])('refuses %s on write', (_, { budgets }) => {
        expect(patched({ budgets: budgets.map((id) => budget(id, 1)) }).ok).toBe(
            false
        );
    });

    it.each([
        ['perTurn 10', { budgets: [budget('main', 10)] }],
        ['a free attack', { costs: { attack: { budget: 'main', amount: 0 } } }],
        ['a free spell', { costs: { spell: { budget: 'main', amount: 0 } } }],
    ])('refuses %s on write', (_, patch) => {
        expect(patched(patch).ok).toBe(false);
    });

    it('a write drops a price on a budget that does not exist', () => {
        const result = patched({
            costs: {
                move: { budget: 'main', amount: 1 },
                item: { budget: 'gone', amount: 1 },
            },
        });

        expect(result.ok && result.rules.actionBudgets.costs).toEqual({
            move: { budget: 'main', amount: 1 },
        });
    });
});
