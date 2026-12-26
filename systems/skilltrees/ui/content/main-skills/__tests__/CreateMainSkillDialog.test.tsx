// @vitest-environment happy-dom
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CreateMainSkillDialog } from '../CreateMainSkillDialog';

const create = vi.fn();

const refresh = vi.fn();

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));

vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useNotify: () => vi.fn(),
}));

vi.mock('@/lib/hooks/systems-kit', () => ({
    useSpellGroups: () => ({ data: [] }),
}));

vi.mock('@/systems/skilltrees/hooks', () => ({
    useCreateMainSkill: () => ({ mutateAsync: create, isPending: false }),
}));

vi.mock('../MainSkillFormFields', () => ({
    MainSkillFormFields: ({
        onChange,
    }: {
        onChange: (patch: { name: string }) => void;
    }) => (
        <button type="button" onClick={() => onChange({ name: 'Fire' })}>
            name it
        </button>
    ),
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

describe('CreateMainSkillDialog', () => {
    it('leaves a reopened dialog open when the earlier create answers', async () => {
        let done: () => void = () => undefined;

        create.mockReturnValue(
            new Promise<void>((resolve) => (done = resolve))
        );

        const onOpenChange = vi.fn();

        const dialog = (open: boolean) => (
            <CreateMainSkillDialog
                open={open}
                onOpenChange={onOpenChange}
                campaignId="c1"
            />
        );

        const { rerender } = render(dialog(true));

        fireEvent.click(screen.getByText('name it'));
        fireEvent.click(screen.getByText('submit'));

        rerender(dialog(false));
        rerender(dialog(true));

        await act(async () => done());

        expect(onOpenChange).not.toHaveBeenCalled();
    });
});
