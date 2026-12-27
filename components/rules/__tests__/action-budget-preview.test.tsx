// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ActionBudgetPreview } from '../action-budgets/ActionBudgetPreview';

import '@/lib/test/install-systems';
import { ACTION_BUDGET_PRESETS } from '@/lib/utils/rules/action-budgets/presets';
import { parseRules } from '@/lib/utils/rules/schema';

const rules = {
    ...parseRules({ system: { key: 'dnd5e' } }),
    actionBudgets: ACTION_BUDGET_PRESETS[0].rules,
};

afterEach(cleanup);

const attack = () =>
    fireEvent.click(
        screen.getByRole('button', { name: /battle\.actions\.attack/ })
    );

describe('ActionBudgetPreview', () => {
    it('two attacks of three actions leave one, end turn gives all back', () => {
        render(<ActionBudgetPreview rules={rules} />);

        expect(screen.getByText('3/3')).toBeTruthy();

        attack();
        attack();

        expect(screen.getByText('1/3')).toBeTruthy();

        fireEvent.click(
            screen.getByRole('button', { name: /battle\.dock\.endTurn/ })
        );

        expect(screen.getByText('3/3')).toBeTruthy();
    });
});
