// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { sheetFixture } from '@/components/character-profile/__tests__/sheet-fixture';
import { PendingChoicesBadge } from '@/systems/d20/ui/hero/level-up/PendingChoicesBadge';
import type { CharacterSheet } from '@/types/characters/sheet';

const current = vi.hoisted(() => ({
    sheet: null as unknown as CharacterSheet,
}));

vi.mock('@/components/character-profile/ProfileContext', () => ({
    useProfile: () => ({
        campaignId: 'c1',
        characterId: 'h1',
        sheet: current.sheet,
        canEdit: true,
    }),
}));
vi.mock('next/dynamic', () => ({
    default: () => (props: { open: boolean }) =>
        props.open ? <div data-testid="choices-dialog" /> : null,
}));

const sheetWith = (canEdit: boolean): CharacterSheet => ({
    ...sheetFixture,
    choices: {
        pending: 2,
        canEdit,
        lineage: null,
        feats: [],
        options: [],
        spellSources: {},
        expertise: [],
    },
});

const pick = () =>
    screen.queryByRole('button', { name: 'characterProfile.choices.pick' });

describe('PendingChoicesBadge', () => {
    afterEach(cleanup);

    it('renders nothing without open picks', () => {
        current.sheet = sheetFixture;

        const { container } = render(<PendingChoicesBadge />);

        expect(container).toBeEmptyDOMElement();
    });

    it('counts the open picks and opens the dialog', () => {
        current.sheet = sheetWith(true);
        render(<PendingChoicesBadge />);

        expect(
            screen.getByText('characterProfile.choices.pending {"pending":2}')
        ).toBeTruthy();
        fireEvent.click(pick()!);

        expect(screen.getByTestId('choices-dialog')).toBeTruthy();
    });

    it('offers no button to a viewer who cannot edit choices', () => {
        current.sheet = sheetWith(false);
        render(<PendingChoicesBadge />);

        expect(pick()).toBeNull();
    });
});
