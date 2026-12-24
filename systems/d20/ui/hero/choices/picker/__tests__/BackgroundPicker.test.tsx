// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BackgroundPicker } from '@/systems/d20/ui/hero/choices/picker/BackgroundPicker';
import type { BackgroundData } from '@/types/backgrounds';

vi.mock('@/components/choices/picker/CustomBackgroundDialog', () => ({
    CustomBackgroundDialog: ({
        open,
        onCreated,
    }: {
        open: boolean;
        onCreated: (b: BackgroundData) => void;
    }) =>
        open ? (
            <button
                onClick={() => onCreated({ id: 'new-bg' } as BackgroundData)}
            >
                dialog-create
            </button>
        ) : null,
}));

const bg = (id: string): BackgroundData => ({
    id,
    name: id,
    icon: null,
    description: null,
    choices: [],
    skillProficiencies: [],
    toolProficiencies: [],
    originFeatId: null,
    equipmentText: null,
});

const many = ['a', 'b', 'c', 'd', 'e'].map(bg);

const CREATE = 'choices.wizard.background.custom.button';

describe('BackgroundPicker', () => {
    afterEach(cleanup);

    it('hides the create button without canCreate', () => {
        render(
            <BackgroundPicker
                backgrounds={many}
                feats={{}}
                value={null}
                onChange={vi.fn()}
            />
        );

        expect(screen.queryByText(CREATE)).toBeNull();
    });

    it('selects the created background', () => {
        const onChange = vi.fn();

        render(
            <BackgroundPicker
                backgrounds={many}
                feats={{}}
                value={null}
                onChange={onChange}
                create={{ campaignId: 'c1' }}
            />
        );

        fireEvent.click(screen.getByText(CREATE));

        fireEvent.click(screen.getByText('dialog-create'));

        expect(onChange).toHaveBeenCalledWith('new-bg');
    });

    it('shows the import hint with a link for the DM on an empty list', () => {
        render(
            <BackgroundPicker
                backgrounds={[]}
                feats={{}}
                value={null}
                onChange={vi.fn()}
                create={{ campaignId: 'c1' }}
            />
        );

        expect(
            screen
                .getByText('choices.wizard.background.custom.importLink')
                .closest('a')
                ?.getAttribute('href')
        ).toBe('/campaigns/c1/dm/compendium');
    });

    it('shows the import hint without a button or link for a player', () => {
        render(
            <BackgroundPicker
                backgrounds={[]}
                feats={{}}
                value={null}
                onChange={vi.fn()}
            />
        );

        expect(
            screen.getByText(
                'choices.wizard.background.custom.importHintPlayer'
            )
        ).toBeTruthy();

        expect(screen.queryByText(CREATE)).toBeNull();

        expect(screen.queryByRole('link')).toBeNull();
    });

    it('shows no hint when the list is long', () => {
        render(
            <BackgroundPicker
                backgrounds={many}
                feats={{}}
                value={null}
                onChange={vi.fn()}
            />
        );

        expect(
            screen.queryByText(
                'choices.wizard.background.custom.importHintPlayer'
            )
        ).toBeNull();
    });
});
