import { actionRulesOf } from '@/lib/utils/battle/economy/rules';
import { MAIN_BUDGET, MINOR_BUDGET } from '@/lib/utils/rules/action-budgets/ids';
import { translateDefaultAttacks } from '@/lib/utils/rules/defaults';
import { restKindsOf } from '@/lib/utils/rules/rest-kinds';
import type { SectionBook } from '@/lib/utils/rules/sections';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

const defaultAttacksBook: SectionBook = (t, _values, rules) => {
    const names = translateDefaultAttacks(rules.defaultAttacks, (key) =>
        t(`rules.${key}`)
    );

    return {
        title: t('ruleBook.core.attacks.title'),
        gist: t('ruleBook.core.attacks.gist'),
        steps: [
            t('ruleBook.core.attacks.melee', { name: names.meleeName }),
            names.rangedEnabled === false
                ? t('ruleBook.core.attacks.noRanged')
                : t('ruleBook.core.attacks.ranged', { name: names.rangedName }),
        ],
    };
};

const actionBudgetsBook: SectionBook = (t, _values, rules) => {
    const own = rules.actionBudgets;

    // a base whose turn cannot be changed ignores the section
    if (actionRulesOf(rules) !== own) return null;

    const budgetName = (id: string) => {
        const index = own.budgets.findIndex((b) => b.id === id);

        if (own.budgets[index]?.name) return own.budgets[index].name;

        if (id === MAIN_BUDGET) return t('actionBudgets.budget.main');

        return id === MINOR_BUDGET
            ? t('actionBudgets.budget.minor')
            : t('actionBudgets.budget.extra', { n: index + 1 });
    };

    const useName = (use: string) => {
        const ownKey = `actionBudgets.uses.${use}`;

        if (t.has(ownKey)) return t(ownKey);

        const known = ruleSystemOf(rules).combat.actionUses?.find(
            (u) => u.use === use
        );

        return known ? t(known.label) : use;
    };

    const costs = Object.entries(own.costs).flatMap(([use, cost]) =>
        cost
            ? [
                  t('ruleBook.core.budgets.cost', {
                      use: useName(use),
                      amount: cost.amount,
                      budget: budgetName(cost.budget),
                  }),
              ]
            : []
    );

    return {
        title: t('ruleBook.core.budgets.title'),
        gist: t('ruleBook.core.budgets.gist'),
        when: t('ruleBook.core.budgets.when'),
        steps: [
            ...own.budgets.map((b) =>
                t('ruleBook.core.budgets.perTurn', {
                    name: budgetName(b.id),
                    amount: b.perTurn,
                })
            ),
            ...own.limits.map((l) =>
                t('ruleBook.core.budgets.limit', {
                    use: useName(l.use),
                    amount: l.perTurn,
                })
            ),
        ],
        ...(costs.length > 0 && { exact: costs }),
    };
};

const spellIngredientsBook: SectionBook = (t, _values, rules) => {
    const { enabled, autoPay } = rules.spellIngredients;

    if (!enabled) return null;

    return {
        title: t('ruleBook.core.ingredients.title'),
        gist: t('ruleBook.core.ingredients.gist'),
        when: t('ruleBook.core.ingredients.when'),
        steps: [
            t('ruleBook.core.ingredients.have'),
            t(`ruleBook.core.ingredients.${autoPay ? 'autoPay' : 'missing'}`),
            ...(rules.outOfCombat.persistResources
                ? []
                : [t('ruleBook.core.ingredients.returned')]),
        ],
    };
};

const outOfCombatBook: SectionBook = (t, _values, rules) => {
    if (!rules.outOfCombat.persistResources) return null;

    const { kinds, shared } = restKindsOf(rules);

    const results = kinds.map((kind) => ({
        label: t(`ruleBook.core.rest.${kind}.label`),
        text: shared
            ? t('ruleBook.core.rest.mana')
            : t(`ruleBook.core.rest.${kind}.text`),
    }));

    return {
        title: t('ruleBook.core.rest.title'),
        gist: t('ruleBook.core.rest.gist'),
        when: t('ruleBook.core.rest.when'),
        ...(results.length > 0 && { results }),
        ...(results.length === 0 &&
            ruleSystemOf(rules).rest.onSession && {
                steps: [t('ruleBook.core.rest.session')],
            }),
    };
};

/**
 * Cards of the core sections. Not in `CORE_SECTIONS`: they ask the rule system, and the sections
 * are read by the schema, which everything imports.
 */
export const CORE_BOOKS: Readonly<Record<string, SectionBook>> = {
    defaultAttacks: defaultAttacksBook,
    actionBudgets: actionBudgetsBook,
    spellIngredients: spellIngredientsBook,
    outOfCombat: outOfCombatBook,
};
