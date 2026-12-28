import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { actionsPromptLine } from '@/lib/ai/context/actions-line';
import { actionAmountShown } from '@/lib/utils/rules/action-budgets/amount-shown';
import { actionBudgetConflicts } from '@/lib/utils/rules/action-budgets/conflicts';
import { budgetRow } from '@/lib/utils/rules/action-budgets/defaults';
import { ACTION_BUDGET_PRESETS } from '@/lib/utils/rules/action-budgets/presets';
import type { ActionBudgetsRules } from '@/lib/utils/rules/action-budgets/schema';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';
import type { ActionFacts } from '@/types/campaign/campaigns';

const base = parseRules({ system: { key: 'dnd5e' } });

const [threeActions] = ACTION_BUDGET_PRESETS;

const rulesWith = (
    patch: Partial<ActionBudgetsRules> = {},
    balance: Ruleset['encounters']['balance'] = 'fair'
): Ruleset => ({
    ...base,
    actionBudgets: { ...threeActions.rules, ...patch },
    encounters: { ...base.encounters, balance },
});

const none: ActionFacts = {
    multiattack: false,
    bonusContent: false,
    extraActions: false,
};

const codes = (rules: Ruleset, facts: Partial<ActionFacts> = {}) =>
    actionBudgetConflicts(rules, { ...none, ...facts }).map((c) => c.code);

const attack = (amount: number) => ({
    costs: { attack: { budget: 'main', amount } },
});

describe('actionBudgetConflicts', () => {
    it('the ready sets warn of nothing by themselves', () => {
        for (const preset of ACTION_BUDGET_PRESETS)
            expect(codes(rulesWith(preset.rules))).toEqual([]);
    });

    it('a system turn warns of nothing', () => {
        const rules = rulesWith({ mode: 'system', ...attack(5) }, 'xp');

        expect(codes(rules, { multiattack: true })).toEqual([]);
    });

    it('a price above its pool', () => {
        expect(codes(rulesWith(attack(4)))).toContain('overBudget');
    });

    it('a price on a pool that holds nothing per turn', () => {
        const rules = rulesWith({
            budgets: [
                { id: 'main', name: '', color: '', perTurn: 3 },
                { id: 'minor', name: '', color: '', perTurn: 0 },
            ],
            costs: { attack: { budget: 'minor', amount: 1 } },
        });

        expect(codes(rules)).toContain('emptyPool');
        expect(codes(rules)).not.toContain('overBudget');
    });

    it('a limit the actions cannot reach', () => {
        const rules = rulesWith({
            ...attack(2),
            limits: [{ use: 'attack', perTurn: 2 }],
        });

        expect(codes(rules)).toContain('limitUnreachable');
    });

    it('a recorded bonus action counts towards the limit', () => {
        const rules = rulesWith({ limits: [{ use: 'spell', perTurn: 4 }] });

        expect(codes(rules)).toEqual([]);
    });

    it('an attack dearer than the one action an ability gives', () => {
        const rules = rulesWith(attack(2));

        expect(codes(rules, { extraActions: true })).toEqual(['grantTooSmall']);
        expect(codes(rules)).toEqual([]);
    });

    it('several attacks over extra strikes', () => {
        expect(codes(rulesWith(), { multiattack: true })).toEqual([
            'manySwings',
        ]);
    });

    it('balance by experience', () => {
        expect(codes(rulesWith({}, 'xp'))).toEqual(['xpNotScaled']);
    });

    it('no bonus actions while the content has them', () => {
        const budgets = [budgetRow('main', 0, 3)];

        expect(
            codes(rulesWith({ budgets }), { bonusContent: true })
        ).toEqual(['bonusOff']);
        expect(
            codes(rulesWith({ budgets, recorded: 'replace' }), {
                bonusContent: true,
            })
        ).toEqual([]);
    });

    it('dash dearer than moving', () => {
        const rules = rulesWith({
            costs: {
                move: { budget: 'main', amount: 1 },
                'action:dash': { budget: 'main', amount: 2 },
            },
        });

        expect(codes(rules)).toEqual(['dashDearer']);
    });
});

describe('actionAmountShown', () => {
    it('only where a turn has several actions or the price is filled', () => {
        expect(actionAmountShown(base, undefined)).toBe(false);
        expect(actionAmountShown(base, 2)).toBe(true);
        expect(actionAmountShown(rulesWith(), undefined)).toBe(true);
        expect(actionAmountShown(undefined, undefined)).toBe(false);
    });
});

describe('actionsPromptLine', () => {
    it('is absent for a system turn and names the own one', () => {
        expect(actionsPromptLine(base)).toBeUndefined();
        expect(actionsPromptLine(rulesWith())).toContain(
            '3 main, 1 minor; move costs 1 main'
        );
    });
});
