// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SaveEndsField } from '../SaveEndsField';

import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

afterEach(cleanup);

const meta = { name: 'saveEnds', input: 'saveEnds' as const, label: 'Save' };

const mount = async (value: Parameters<typeof SaveEndsField>[0]['value']) => {
    const onChange = vi.fn();

    await renderWithIntl(
        <SaveEndsField id="f" value={value} onChange={onChange} meta={meta} />,
        {
            locale: 'en',
            namespaces: [
                'common',
                'abilityEditor',
                'abilityRegistry',
                'gameTerms',
            ],
        }
    );

    return onChange;
};

describe('SaveEndsField', () => {
    it('enabling the counter adds the default tally', async () => {
        const onChange = await mount({ ability: 'constitution' });

        fireEvent.click(screen.getByRole('checkbox'));

        expect(onChange).toHaveBeenCalledWith({
            ability: 'constitution',
            tally: { successes: 3, failures: 3 },
        });
    });

    it('disabling the counter drops the tally', async () => {
        const onChange = await mount({
            ability: 'constitution',
            tally: { successes: 3, failures: 3 },
        });

        fireEvent.click(screen.getByRole('checkbox'));

        expect(onChange).toHaveBeenCalledWith({ ability: 'constitution' });
    });

    it('disabling the counter keeps when the save is rolled', async () => {
        const onChange = await mount({
            ability: 'constitution',
            tally: { successes: 3, failures: 3 },
            when: 'noSightOfSource',
            by: 'action',
        } as never);

        fireEvent.click(screen.getByRole('checkbox'));

        expect(onChange).toHaveBeenCalledWith({
            ability: 'constitution',
            when: 'noSightOfSource',
            by: 'action',
        });
    });
});
