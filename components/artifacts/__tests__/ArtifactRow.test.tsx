// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ writable: true }));

vi.mock('@/lib/hooks/common', async (importActual) => ({
    ...(await importActual<typeof import('@/lib/hooks/common')>()),
    useCanEditContent: () => h.writable,
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import { ArtifactRow } from '@/components/artifacts/ArtifactRow';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import type { ArtifactCardData } from '@/types/content/artifacts';

const artifact = (over: Partial<ArtifactCardData> = {}): ArtifactCardData => ({
    id: 'a1',
    name: 'Star Blade',
    slot: 'weapon',
    rarity: 'rare',
    icon: null,
    description: 'Glows faintly',
    abilitySummary: [],
    artifactSet: { name: 'Dawn' },
    ...over,
});

const renderRow = (a = artifact()) =>
    renderWithConfirm(
        <QueryClientProvider client={new QueryClient()}>
            <ArtifactRow campaignId="c1" artifact={a} />
        </QueryClientProvider>
    );

describe('ArtifactRow', () => {
    beforeEach(() => {
        h.writable = true;
    });
    afterEach(cleanup);

    it('renders name, set eyebrow, description and rarity', () => {
        renderRow();
        expect(screen.getByText('Star Blade')).toBeInTheDocument();
        expect(screen.getByText(/artifacts.card.set/)).toBeInTheDocument();
        expect(screen.getByText('Glows faintly')).toBeInTheDocument();
        expect(screen.getByText('artifacts.rarity.rare')).toBeInTheDocument();
    });

    it('links Edit to the artifact page', () => {
        renderRow();
        expect(
            screen.getByRole('link', { name: 'common.actions.edit' })
        ).toHaveAttribute('href', '/campaigns/c1/dm/artifacts/a1');
    });

    it('shows a static slot pill and an Open link for read-only viewers', () => {
        h.writable = false;
        renderRow();
        expect(screen.getByText('artifacts.slots.weapon')).toBeInTheDocument();
        expect(
            screen.getByRole('link', { name: 'common.actions.open' })
        ).toHaveAttribute('href', '/campaigns/c1/dm/artifacts/a1');
        expect(screen.queryByRole('button')).toBeNull();
        expect(screen.queryByRole('combobox')).toBeNull();
    });
});
