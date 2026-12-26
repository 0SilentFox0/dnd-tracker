// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ProfileLorePanel } from '../ProfileLorePanel';
import type { ProfileLabels } from '../types';

import type { RichDoc } from '@/types/campaign/scenario';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    usePathname: () => '/',
    useSearchParams: () => new URLSearchParams(),
}));

afterEach(cleanup);

const empty: RichDoc = { type: 'doc', content: [] };

const labels: ProfileLabels = {
    lore: 'Lore',
    facts: 'Facts',
    gallery: 'Gallery',
    edit: 'Edit',
    done: 'Done',
    emptyLore: 'No lore',
    emptyFacts: 'No facts',
    tags: 'Tags',
};

const edit = {
    onChange: vi.fn(),
    image: { upload: vi.fn(), uploading: false },
};

const renderPanel = (props: Parameters<typeof ProfileLorePanel>[0]) =>
    render(
        <QueryClientProvider client={new QueryClient()}>
            <ProfileLorePanel {...props} />
        </QueryClientProvider>
    );

describe('ProfileLorePanel', () => {
    it('has no toggle without edit', () => {
        renderPanel({ campaignId: 'c', lore: empty, labels });

        expect(screen.queryByRole('button')).toBeNull();
        expect(screen.getByText('No lore')).toBeTruthy();
    });

    it('shows the placeholder and a toggle that opens the editor', () => {
        renderPanel({ campaignId: 'c', lore: empty, labels, edit });

        expect(screen.getByText('No lore')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Edit' }));

        expect(
            screen
                .getByRole('button', { name: 'Done' })
                .getAttribute('aria-pressed')
        ).toBe('true');
        expect(screen.queryByText('No lore')).toBeNull();
    });
});
