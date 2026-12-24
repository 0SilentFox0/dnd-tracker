// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { NumberOrFormulaInput } from '../NumberOrFormulaInput';

import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

afterEach(cleanup);

function Host({ optional }: { optional?: boolean }) {
    const [value, setValue] = useState<number | { formula: string } | undefined>(30);

    return (
        <>
            <NumberOrFormulaInput
                id="range"
                value={value}
                bounds={{ min: 5, max: 1000, step: 5 }}
                onChange={setValue}
                variables={[]}
                optional={optional}
            />
            <output data-testid="v">{JSON.stringify(value) ?? 'none'}</output>
        </>
    );
}

const input = () => screen.getByRole('textbox') as HTMLInputElement;

const stored = () => screen.getByTestId('v').textContent;

describe('NumberOrFormulaInput', () => {
    it('Enter does not send the old number', async () => {
        await renderWithIntl(<Host />);
        fireEvent.change(input(), { target: { value: '60' } });
        fireEvent.keyDown(input(), { key: 'Enter' });

        expect(stored()).toBe('60');
    });

    it('an emptied required field returns to its number, an optional one stays empty', async () => {
        await renderWithIntl(<Host />);
        fireEvent.change(input(), { target: { value: '' } });
        fireEvent.blur(input());
        expect(input().value).toBe('30');
        cleanup();

        await renderWithIntl(<Host optional />);
        fireEvent.change(input(), { target: { value: '' } });
        fireEvent.blur(input());
        expect(stored()).toBe('none');
    });
});
