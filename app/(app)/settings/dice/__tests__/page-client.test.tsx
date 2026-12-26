// @vitest-environment happy-dom
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DiceStyleClient } from '../page-client';

import { CLASSIC_DICE_STYLE } from '@/lib/constants/media/dice-style';

const save = vi.fn(async () => undefined);

const guard = vi.hoisted(() => vi.fn());

vi.mock('@/lib/hooks/common', async (importActual) => ({
    ...(await importActual<typeof import('@/lib/hooks/common')>()),
    useUnsavedChangesGuard: guard,
}));

vi.mock('@/components/dice/DiceStage', () => ({
    DiceStage: () => <div data-testid="stage" />,
}));
vi.mock('@/lib/hooks/billing', () => ({
    usePlanFeature: () => ({ allowed: true }),
}));
vi.mock('@/lib/hooks/account', async (importActual) => ({
    ...(await importActual<typeof import('@/lib/hooks/account')>()),
    useDiceStyle: () => ({
        style: CLASSIC_DICE_STYLE,
        saved: null,
        isLoading: false,
    }),
    useSaveDiceStyle: () => ({ save, isPending: false, error: null }),
    useResetDiceStyle: () => ({ reset: vi.fn(), isPending: false }),
    useDiceImageUpload: () => ({ upload: vi.fn(), pending: false }),
}));

afterEach(cleanup);

const pressed = (name: RegExp) =>
    screen.getByRole('button', { name }).getAttribute('aria-pressed');

describe('DiceStyleClient', () => {
    it('renders presets, material and colour inputs', () => {
        render(<DiceStyleClient />);

        expect(
            screen.getAllByRole('button', { name: /presets\./ })
        ).toHaveLength(12);
        expect(screen.getAllByRole('radio')).toHaveLength(7);
        expect(screen.getAllByLabelText(/colors\.face/)).not.toHaveLength(0);
        expect(screen.getByLabelText('diceStyle.colors.ink')).toBeTruthy();
    });

    it('asks before leaving only while the look is unsaved', () => {
        render(<DiceStyleClient />);
        expect(guard).toHaveBeenLastCalledWith(false);

        fireEvent.change(screen.getByLabelText('diceStyle.colors.ink'), {
            target: { value: '#123456' },
        });
        expect(guard).toHaveBeenLastCalledWith(true);
    });

    it('marks a picked preset as pressed', () => {
        render(<DiceStyleClient />);

        fireEvent.click(
            screen.getByRole('button', { name: /presets\.obsidian/ })
        );

        expect(pressed(/presets\.obsidian/)).toBe('true');
        expect(pressed(/presets\.classic/)).toBe('false');
    });

    it('switches to Custom on a colour change, enables Save and saves the draft', () => {
        render(<DiceStyleClient />);

        const saveButton = screen.getByRole('button', {
            name: 'diceStyle.actions.save',
        });

        expect(saveButton).toHaveProperty('disabled', true);

        fireEvent.change(screen.getByLabelText('diceStyle.colors.ink'), {
            target: { value: '#123456' },
        });

        expect(
            screen
                .getByText('diceStyle.presets.custom')
                .closest('[aria-current]')
        ).not.toBeNull();
        expect(saveButton).toHaveProperty('disabled', false);

        fireEvent.click(saveButton);

        expect(save).toHaveBeenCalledWith(
            expect.objectContaining({ preset: null, ink: '#123456' })
        );
    });

    it('shows «saved» after a successful save and disables the button again', async () => {
        render(<DiceStyleClient />);

        fireEvent.change(screen.getByLabelText('diceStyle.colors.ink'), {
            target: { value: '#654321' },
        });
        fireEvent.click(
            screen.getByRole('button', { name: 'diceStyle.actions.save' })
        );

        const saved = await screen.findByRole('button', {
            name: 'common.actions.saved',
        });

        expect(saved).toHaveProperty('disabled', false);
        await waitFor(
            () =>
                expect(
                    screen.getByRole('button', {
                        name: 'diceStyle.actions.save',
                    })
                ).toHaveProperty('disabled', true),
            { timeout: 3500 }
        );
    });
});
