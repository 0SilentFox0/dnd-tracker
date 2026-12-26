// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CustomBackgroundDialog } from '../CustomBackgroundDialog';

const answers: Array<(background: { id: string }) => void> = [];

vi.mock('@/systems/d20/hooks/backgrounds/useBackgrounds', () => ({
    useCreateBackground: () => ({
        isPending: false,
        mutate: (
            _data: unknown,
            options: { onSuccess: (b: { id: string }) => void }
        ) => answers.push(options.onSuccess),
    }),
}));

vi.mock('@/systems/d20/ui/hero/choices/editor/BackgroundFields', () => ({
    SkillsField: () => null,
    ToolsField: () => null,
}));

vi.mock('@/components/common/dialogs/FormDialog', () => ({
    FormDialog: ({
        onSubmit,
        children,
    }: {
        onSubmit: () => void;
        children: React.ReactNode;
    }) => (
        <div>
            {children}
            <button type="button" onClick={onSubmit}>
                submit
            </button>
        </div>
    ),
}));

afterEach(cleanup);

describe('CustomBackgroundDialog', () => {
    it('does not select or close for a create the user cancelled', () => {
        const onOpenChange = vi.fn();

        const onCreated = vi.fn();

        const dialog = (open: boolean) => (
            <CustomBackgroundDialog
                open={open}
                onOpenChange={onOpenChange}
                campaignId="c1"
                onCreated={onCreated}
            />
        );

        const { rerender } = render(dialog(true));

        fireEvent.click(screen.getByText('submit'));

        rerender(dialog(false));
        rerender(dialog(true));

        answers[0]({ id: 'b1' });

        expect(onCreated).not.toHaveBeenCalled();
        expect(onOpenChange).not.toHaveBeenCalled();
    });
});
