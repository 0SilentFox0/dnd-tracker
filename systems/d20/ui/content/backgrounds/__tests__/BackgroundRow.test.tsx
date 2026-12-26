// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ writable: true }));

vi.mock('@/lib/hooks/common', async (importActual) => ({
    ...(await importActual<typeof import('@/lib/hooks/common')>()),
    useCanEditContent: () => h.writable,
}));

import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import type { BackgroundData } from '@/systems/d20/types/backgrounds';
import { BackgroundRow } from '@/systems/d20/ui/content/backgrounds/BackgroundRow';

const background = (over: Partial<BackgroundData> = {}): BackgroundData => ({
    id: 'b1',
    name: 'Acolyte',
    icon: null,
    description: 'Served a temple',
    choices: [],
    skillProficiencies: [],
    toolProficiencies: [],
    originFeatId: null,
    equipmentText: null,
    ...over,
});

describe('BackgroundRow', () => {
    beforeEach(() => {
        h.writable = true;
    });
    afterEach(cleanup);

    it('renders name and description', () => {
        renderWithConfirm(
            <BackgroundRow background={background()} campaignId="c1" />
        );
        expect(screen.getByText('Acolyte')).toBeInTheDocument();
        expect(screen.getByText('Served a temple')).toBeInTheDocument();
    });

    it('shows choice chips with the overflow counter', () => {
        const choices = ['a', 'b', 'c'].map((id) => ({
            id,
            label: `L${id}`,
            count: 1,
        })) as BackgroundData['choices'];

        renderWithConfirm(
            <BackgroundRow
                background={background({ choices })}
                campaignId="c1"
            />
        );
        expect(screen.getByText('La')).toBeInTheDocument();
        expect(
            screen.getByText(/backgrounds.card.choicesMore/)
        ).toBeInTheDocument();
    });

    it('links Edit to the background page', () => {
        renderWithConfirm(
            <BackgroundRow background={background()} campaignId="camp-1" />
        );
        expect(
            screen.getByRole('link', { name: 'common.actions.edit' })
        ).toHaveAttribute('href', '/campaigns/camp-1/dm/backgrounds/b1');
    });

    it('offers Open instead of Edit and no menu for read-only viewers', () => {
        h.writable = false;
        renderWithConfirm(
            <BackgroundRow
                background={background()}
                campaignId="c1"
                onDelete={vi.fn()}
            />
        );
        expect(
            screen.getByRole('link', { name: 'common.actions.open' })
        ).toHaveAttribute('href', '/campaigns/c1/dm/backgrounds/b1');
        expect(
            screen.queryByRole('link', { name: 'common.actions.edit' })
        ).toBeNull();
        expect(screen.queryByRole('button')).toBeNull();
    });
});
