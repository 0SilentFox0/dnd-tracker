// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ExperienceDialog } from '../ExperienceDialog';

import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import type { CharacterListItem } from '@/types/characters';

vi.mock('@/lib/hooks/characters', async (orig) => ({
    ...(await orig<object>()),
    useAwardXp: () => ({ mutateOk: vi.fn(), isPending: false }),
}));

const hero = { id: 'a', name: 'Lira', experience: 0 } as CharacterListItem;

afterEach(cleanup);

describe('ExperienceDialog amount', () => {
    it.each([
        ['10abc', true],
        ['1.5', true],
        ['', true],
        ['-20', false],
        [' 30 ', false],
    ])('%j disables the button: %s', (value, disabled) => {
        mockMatchMedia(false);
        renderWithConfirm(
            <ExperienceDialog
                campaignId="c"
                characters={[hero]}
                open
                onOpenChange={() => {}}
            />
        );

        fireEvent.change(screen.getByLabelText('rest.xpDialog.amount'), {
            target: { value },
        });

        expect(
            (
                screen.getByRole('button', {
                    name: 'rest.xpDialog.submit',
                }) as HTMLButtonElement
            ).disabled
        ).toBe(disabled);
    });
});
