// @vitest-environment happy-dom
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SpellGroupForm } from '../SpellGroupForm';

import '@/components/ui/__tests__/match-media';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';

const mutate = vi.fn();

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('@/lib/hooks/spells/useSpells', () => ({
    useUpdateSpellGroup: () => ({ mutateAsync: mutate, isPending: false }),
}));

describe('SpellGroupForm', () => {
    it('sends name, colour and icon and mirrors them in the preview', () => {
        renderWithConfirm(
            <SpellGroupForm
                campaignId="c1"
                group={{ id: 'g1', name: 'Місяць', color: null, icon: null }}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'moon' }));
        fireEvent.change(screen.getByLabelText('spells.groupForm.color'), {
            target: { value: '#123456' },
        });
        fireEvent.change(screen.getByLabelText(/spells.groupForm.name/), {
            target: { value: 'Тінь' },
        });

        expect(
            screen.getByRole('heading', { name: 'Тінь' })
        ).toBeInTheDocument();

        fireEvent.click(
            screen.getByRole('button', { name: 'common.actions.save' })
        );

        expect(mutate).toHaveBeenCalledWith({
            groupId: 'g1',
            name: 'Тінь',
            color: '#123456',
            icon: 'moon',
            _base: expect.any(Object),
        });
    });
});
