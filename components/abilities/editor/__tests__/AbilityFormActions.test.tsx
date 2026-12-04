// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AbilityFormActions } from '../AbilityFormActions';

afterEach(cleanup);

const labels = { submit: 'Save', saving: 'Saving', cancel: 'Cancel' };

describe('AbilityFormActions', () => {
    it('cancel calls onClick and submit targets the form', () => {
        const onClick = vi.fn();

        render(
            <AbilityFormActions
                formId="f"
                cancel={{ onClick }}
                isSaving={false}
                abilities={{ valid: true, errors: 0 }}
                labels={labels}
            />
        );

        fireEvent.click(screen.getByText('Cancel'));

        expect(onClick).toHaveBeenCalled();
        expect(screen.getByText('Save')).toHaveAttribute('form', 'f');
    });

    it('cancel renders a link with href and invalid abilities disable submit', () => {
        render(
            <AbilityFormActions
                formId="f"
                cancel={{ href: '/back' }}
                isSaving={false}
                abilities={{ valid: false, errors: 2 }}
                labels={labels}
            />
        );

        expect(screen.getByText('Cancel').closest('a')).toHaveAttribute(
            'href',
            '/back'
        );
        expect(screen.getByRole('button', { name: /Save/ })).toBeDisabled();
    });

    it('shows the saving label and disables submit while saving', () => {
        render(
            <AbilityFormActions
                formId="f"
                cancel={{ onClick: vi.fn() }}
                isSaving
                abilities={{ valid: true, errors: 0 }}
                labels={labels}
            />
        );

        expect(screen.getByText('Saving')).toBeDisabled();
    });
});
