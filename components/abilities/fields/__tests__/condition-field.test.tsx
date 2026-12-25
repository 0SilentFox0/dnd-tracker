// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConditionField } from '../ConditionField';

import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

afterEach(cleanup);

const meta = { name: 'if', input: 'condition' as const, label: 'Condition' };

describe('ConditionField', () => {
    it('editing the amount of hpAtMost reports the whole condition', async () => {
        const onChange = vi.fn();

        await renderWithIntl(
            <QueryClientProvider client={new QueryClient()}>
                <ConditionField
                    id="f"
                    value={{ type: 'hpAtMost', who: 'eventTarget', amount: 10 }}
                    onChange={onChange}
                    meta={meta}
                />
            </QueryClientProvider>,
            {
                locale: 'en',
                namespaces: [
                    'common',
                    'abilities',
                    'abilityEditor',
                    'abilityRegistry',
                    'gameTerms',
                ],
            }
        );

        fireEvent.change(screen.getByRole('spinbutton'), {
            target: { value: '20' },
        });

        expect(onChange).toHaveBeenCalledWith({
            type: 'hpAtMost',
            who: 'eventTarget',
            amount: 20,
        });
    });
});
