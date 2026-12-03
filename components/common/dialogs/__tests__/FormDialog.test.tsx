// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FormDialog } from '@/components/common/dialogs/FormDialog';

afterEach(cleanup);

const renderDialog = (
    props: Partial<Parameters<typeof FormDialog>[0]> = {}
) => {
    const onSubmit = vi.fn();

    const onOpenChange = vi.fn();

    render(
        <FormDialog
            dialog={{ open: true, onOpenChange, title: 'Title' }}
            submit={{ label: 'Go' }}
            cancel={{ label: 'Cancel' }}
            onSubmit={onSubmit}
            {...props}
        >
            <input aria-label="f" />
        </FormDialog>
    );

    return { onSubmit, onOpenChange };
};

describe('FormDialog', () => {
    it('renders title and fields and submits the form', () => {
        const { onSubmit } = renderDialog();

        expect(screen.getByText('Title')).toBeTruthy();

        fireEvent.submit(
            screen.getByLabelText('f').closest('form') as HTMLFormElement
        );

        expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    it('cancel closes the dialog', () => {
        const { onOpenChange } = renderDialog();

        fireEvent.click(screen.getByText('Cancel'));

        expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('disables submit while pending or not submittable', () => {
        renderDialog({ submit: { label: 'Go', pending: true } });

        expect((screen.getByText('Go') as HTMLButtonElement).disabled).toBe(
            true
        );
    });

    it('disables submit when not submittable', () => {
        renderDialog({ submit: { label: 'Go', canSubmit: false } });

        expect((screen.getByText('Go') as HTMLButtonElement).disabled).toBe(
            true
        );
    });

    it('omits cancel without a label', () => {
        renderDialog({ cancel: undefined });

        expect(screen.queryByText('Cancel')).toBeNull();
    });

    it('renders beforeForm and footer slots', () => {
        renderDialog({
            slots: {
                beforeForm: <p>before</p>,
                footer: <button type="button">extra</button>,
            },
        });

        expect(screen.getByText('before')).toBeTruthy();

        expect(screen.getByText('extra')).toBeTruthy();
    });
});
