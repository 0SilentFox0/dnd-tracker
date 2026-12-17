// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GameSessionPill } from '../GameSessionPill';

import { sessionKeys } from '@/lib/hooks/sessions';

vi.mock('@/lib/api/sessions');

afterEach(cleanup);

const renderPill = (session: { id: string; name: string; startedAt: string } | null) => {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    client.setQueryData(sessionKeys.active('c1'), {
        session,
        call: { configured: false, voice: false, video: false },
    });

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    return render(<GameSessionPill campaignId="c1" />, { wrapper });
};

describe('GameSessionPill', () => {
    it('shows the live timer while a session runs', () => {
        renderPill({
            id: 's1',
            name: 'S',
            startedAt: '2026-12-17T10:00:00Z',
        });

        expect(screen.getByText(/session\.button\.live/)).toBeTruthy();
    });

    it('renders nothing without a session', () => {
        const { container } = renderPill(null);

        expect(container.firstChild).toBeNull();
    });
});
