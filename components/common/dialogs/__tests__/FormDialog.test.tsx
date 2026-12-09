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

    it('does not submit an enclosing form through the portal', () => {
        const outer = vi.fn((e: React.FormEvent) => e.preventDefault());

        const onSubmit = vi.fn();

        render(
            <form onSubmit={outer}>
                <FormDialog
                    dialog={{ open: true, onOpenChange: vi.fn(), title: 'T' }}
                    submit={{ label: 'Go' }}
                    onSubmit={onSubmit}
                >
                    <input aria-label="f" />
                </FormDialog>
            </form>
        );

        fireEvent.submit(
            screen.getByLabelText('f').closest('form') as HTMLFormElement
        );

        expect(onSubmit).toHaveBeenCalledTimes(1);
        expect(outer).not.toHaveBeenCalled();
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

    it('shows a hint linked to the disabled submit button', () => {
        renderDialog({
            submit: { label: 'Go', canSubmit: false, hint: 'Need name' },
        });

        const button = screen.getByText('Go').closest('button') as HTMLElement;

        expect(button.hasAttribute('disabled')).toBe(true);
        expect(screen.getByText('Need name').id).toBe(
            button.getAttribute('aria-describedby')
        );
    });

    it('shows no hint when the form can be submitted', () => {
        renderDialog({ submit: { label: 'Go', hint: 'Need name' } });

        expect(screen.queryByText('Need name')).toBeNull();
    });

    it('shows no hint when none is passed even if not submittable', () => {
        renderDialog({ submit: { label: 'Go', canSubmit: false } });

        expect(
            screen
                .getByText('Go')
                .closest('button')
                ?.hasAttribute('aria-describedby')
        ).toBe(false);
    });
});
