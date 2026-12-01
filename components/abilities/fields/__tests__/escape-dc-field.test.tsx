// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EscapeDcField } from '../EscapeDcField';

import { pickOption } from '@/components/ui/__tests__/radix-select';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

afterEach(cleanup);

const meta = { name: 'escapeDc', input: 'escapeDc' as const, label: 'Escape' };

const mount = (value: true | number | undefined, onChange = vi.fn()) =>
    renderWithIntl(
        <EscapeDcField id="f" value={value} onChange={onChange} meta={meta} />,
        { locale: 'en', namespaces: ['common', 'abilityEditor'] }
    ).then(() => onChange);

describe('EscapeDcField', () => {
    it('caster mode emits true', async () => {
        const onChange = await mount(undefined);

        await pickOption(screen.getByRole('combobox'), "Caster's spell DC");

        expect(onChange).toHaveBeenCalledWith(true);
    });

    it('fixed mode emits a number and edits it', async () => {
        const onChange = await mount(undefined);

        await pickOption(screen.getByRole('combobox'), 'Fixed DC');

        expect(onChange).toHaveBeenCalledWith(12);

        cleanup();

        const edit = await mount(12);

        fireEvent.change(screen.getByRole('spinbutton'), {
            target: { value: '14' },
        });

        expect(edit).toHaveBeenCalledWith(14);
    });

    it('none mode emits undefined', async () => {
        const onChange = await mount(true);

        await pickOption(screen.getByRole('combobox'), '—');

        expect(onChange).toHaveBeenCalledWith(undefined);
    });
});
