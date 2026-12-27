import { describe, expect, it } from 'vitest';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { spendOwnAction } from '@/lib/utils/battle/economy/access';
import { ATTACK_COST } from '@/lib/utils/battle/economy/costs';
import { dockBudgets } from '@/lib/utils/battle/view/dock/dock-status';
import { tileCosts } from '@/lib/utils/battle/view/dock/tile-economy';
import { turnExhausted } from '@/lib/utils/battle/view/dock/turn-exhausted';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ACTION_BUDGETS_DEFAULTS } from '@/lib/utils/rules/action-budgets/defaults';
import type { Ruleset } from '@/lib/utils/rules/schema';

const [main, minor] = ACTION_BUDGETS_DEFAULTS.budgets;

const rules: Ruleset = {
    ...DEFAULT_RULES,
    actionBudgets: {
        ...ACTION_BUDGETS_DEFAULTS,
        mode: 'own',
        budgets: [{ ...main, perTurn: 3 }, minor],
        costs: { attack: { budget: 'main', amount: 2 } },
    },
};

const scene = { rules, spells: [], round: 1, bonusAction: true };

const fresh = () => createMockParticipant();

const attacked = () => spendOwnAction(fresh(), ATTACK_COST, rules);

describe('the turn panel with action budgets', () => {
    it('counts what is left of each budget', () => {
        expect(dockBudgets(fresh(), rules)).toMatchObject([
            { id: 'main', left: 3, max: 3 },
            { id: 'minor', left: 1, max: 1 },
        ]);
        expect(dockBudgets(attacked(), rules)?.[0]).toMatchObject({
            left: 1,
            max: 3,
        });
    });

    it('has no budgets and no prices for the system turn', () => {
        expect(dockBudgets(fresh(), DEFAULT_RULES)).toBeUndefined();
        expect(
            tileCosts(fresh(), { ...scene, rules: DEFAULT_RULES })
        ).toBeUndefined();
    });

    it('turns a tile off with the reason when the price is above what is left', () => {
        expect(tileCosts(fresh(), scene)?.attack).toEqual({
            blocked: false,
            price: textRef('battle.dock.price', { n: 2 }),
            reason: undefined,
        });
        expect(tileCosts(attacked(), scene)?.attack).toMatchObject({
            blocked: true,
            reason: textRef('battle.refusal.notEnoughActions', {
                need: 2,
                left: 1,
            }),
        });
    });

    it('keeps the turn open while something can still be bought', () => {
        const left = (coreActions: boolean, bonusAction = false) =>
            turnExhausted(attacked(), [], rules, { coreActions, bonusAction });

        // one action left buys a Dash, not an attack
        expect(left(true)).toBe(false);
        expect(left(false)).toBe(true);
        // the bonus action still swaps gear
        expect(left(false, true)).toBe(false);
        expect(turnExhausted(fresh(), [], rules)).toBe(false);
    });
});

describe('the auto end of turn and free acts', () => {
    const free: Ruleset = {
        ...rules,
        actions: { ...rules.actions, enabled: true },
        actionBudgets: {
            ...rules.actionBudgets,
            costs: { 'action:help': { budget: 'main', amount: 0 } },
        },
    };

    it('does not wait for a core action that costs nothing', () => {
        const spent = {
            ...fresh(),
            battleData: {
                ...fresh().battleData,
                actionBudget: { spent: { main: 3, minor: 1 } },
            },
        };

        expect(turnExhausted(spent, [], free, { coreActions: true })).toBe(
            true
        );
    });
});
