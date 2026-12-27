// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { BudgetPips } from '../BudgetPips';

afterEach(cleanup);

const pips = (el: HTMLElement, state: string) =>
    el.querySelectorAll(`[data-pip="${state}"]`).length;

describe('BudgetPips', () => {
    it('draws a pip per unit, the spent ones hollow', () => {
        const { container } = render(
            <BudgetPips left={2} max={3} color="#d3b060" />
        );

        expect(pips(container, 'left')).toBe(2);
        expect(pips(container, 'spent')).toBe(1);
    });

    it('writes a number above five', () => {
        const { container } = render(
            <BudgetPips left={4} max={7} color="#d3b060" />
        );

        expect(container.textContent).toBe('4/7');
        expect(pips(container, 'left')).toBe(0);
    });
});
