// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { CareerSkillPicker } from '@/systems/wfrpcareers/ui/careers/CareerSkillPicker';

enableRealIntl();
vi.mock('@/components/ui/select-field', async () => ({
    SelectField: (await import('@/components/ui/__tests__/select-field-mock'))
        .SelectField,
}));

const select = (index: number, value: string) =>
    fireEvent.change(screen.getAllByRole('combobox')[index], {
        target: { value },
    });

const addButton = () => screen.getByRole('button');

describe('CareerSkillPicker', () => {
    afterEach(cleanup);

    it('adds a grouped skill with any specialisation or a chosen one', () => {
        const onAdd = vi.fn();

        render(<CareerSkillPicker onAdd={onAdd} />);
        expect(addButton()).toBeDisabled();
        select(0, 'melee');
        fireEvent.click(addButton());
        select(0, 'melee');
        select(1, 'basic');
        fireEvent.click(addButton());
        expect(onAdd.mock.calls).toEqual([['melee'], ['melee:basic']]);
        expect(addButton()).toBeDisabled();
    });

    it('a typed specialisation has to be a slug and leaves with its skill', () => {
        const onAdd = vi.fn();

        render(<CareerSkillPicker onAdd={onAdd} />);
        select(0, 'lore');
        fireEvent.change(screen.getByRole('textbox'), {
            target: { value: 'two words' },
        });
        expect(addButton()).toBeDisabled();
        select(0, 'heal');
        expect(screen.queryByRole('textbox')).toBeNull();
        fireEvent.click(addButton());
        expect(onAdd.mock.calls).toEqual([['heal']]);
    });
});
