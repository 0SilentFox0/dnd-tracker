// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { UnitLorePanel } from '../UnitLorePanel';

import type { RichDoc } from '@/types/scenario';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    usePathname: () => '/',
    useSearchParams: () => new URLSearchParams(),
}));

afterEach(cleanup);

const empty: RichDoc = { type: 'doc', content: [] };

const edit = {
    onChange: vi.fn(),
    image: { upload: vi.fn(), uploading: false },
};

const renderPanel = (props: Parameters<typeof UnitLorePanel>[0]) =>
    render(
        <QueryClientProvider client={new QueryClient()}>
            <UnitLorePanel {...props} />
        </QueryClientProvider>
    );

describe('UnitLorePanel', () => {
    it('has no toggle without edit', () => {
        renderPanel({ campaignId: 'c', lore: empty });

        expect(screen.queryByRole('button')).toBeNull();
        expect(screen.getByText('units.view.profile.emptyLore')).toBeTruthy();
    });

    it('shows the placeholder and a toggle that opens the editor', () => {
        renderPanel({ campaignId: 'c', lore: empty, edit });

        expect(screen.getByText('units.view.profile.emptyLore')).toBeTruthy();

        fireEvent.click(
            screen.getByRole('button', { name: 'units.view.profile.edit' })
        );

        expect(
            screen
                .getByRole('button', { name: 'units.view.profile.done' })
                .getAttribute('aria-pressed')
        ).toBe('true');
        expect(screen.queryByText('units.view.profile.emptyLore')).toBeNull();
    });
});
