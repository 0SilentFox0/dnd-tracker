// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ writable: true }));

vi.mock('@/lib/hooks/common', async (importActual) => ({
    ...(await importActual<typeof import('@/lib/hooks/common')>()),
    useCanEditContent: () => h.writable,
}));

import { FeatRow } from '@/components/feats/FeatRow';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import type { FeatEntry } from '@/types/content/feats';

const feat = (over: Partial<FeatEntry> = {}): FeatEntry => ({
    id: 'f1',
    name: 'Grappler',
    icon: null,
    type: 'general',
    prerequisite: { level: 4 },
    repeatable: true,
    description: 'Hold tight',
    abilities: [],
    choices: [],
    ...over,
});

describe('FeatRow', () => {
    beforeEach(() => {
        h.writable = true;
    });
    afterEach(cleanup);

    it('renders title, type eyebrow, description and chips', () => {
        renderWithConfirm(<FeatRow feat={feat()} campaignId="c1" />);
        expect(screen.getByText('Grappler')).toBeInTheDocument();
        expect(screen.getByText('feats.types.general')).toBeInTheDocument();
        expect(screen.getByText('Hold tight')).toBeInTheDocument();
        expect(screen.getByText('feats.card.repeatable')).toBeInTheDocument();
        expect(screen.getByText(/feats.card.level/)).toBeInTheDocument();
    });

    it('shows the description without markdown marks', () => {
        renderWithConfirm(
            <FeatRow
                feat={feat({ description: '**Hold** tight' })}
                campaignId="c1"
            />
        );
        expect(screen.getByText('Hold tight')).toBeInTheDocument();
    });

    it('links Edit to the feat page', () => {
        renderWithConfirm(<FeatRow feat={feat()} campaignId="camp-1" />);
        expect(
            screen.getByRole('link', { name: 'common.actions.edit' })
        ).toHaveAttribute('href', '/campaigns/camp-1/dm/feats/f1');
    });

    it('shows the actions menu only when a delete handler is given', () => {
        const { unmount } = renderWithConfirm(
            <FeatRow feat={feat()} campaignId="c1" onDelete={vi.fn()} />
        );

        expect(screen.getAllByRole('button')).toHaveLength(1);
        unmount();
        renderWithConfirm(<FeatRow feat={feat()} campaignId="c1" />);
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('offers Open instead of Edit and no menu for read-only viewers', () => {
        h.writable = false;
        renderWithConfirm(
            <FeatRow feat={feat()} campaignId="c1" onDelete={vi.fn()} />
        );
        expect(
            screen.getByRole('link', { name: 'common.actions.open' })
        ).toHaveAttribute('href', '/campaigns/c1/dm/feats/f1');
        expect(
            screen.queryByRole('link', { name: 'common.actions.edit' })
        ).toBeNull();
        expect(screen.queryByRole('button')).toBeNull();
    });
});
