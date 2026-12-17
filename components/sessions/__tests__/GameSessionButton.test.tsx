// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GameSessionButton } from '../GameSessionButton';

import * as api from '@/lib/api/sessions';
import { sessionKeys } from '@/lib/hooks/sessions';

vi.mock('@/lib/api/sessions');

const confirm = vi.hoisted(() => vi.fn());

vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<typeof import('@/lib/hooks/common')>()),
    useConfirm: () => confirm,
}));

const call = { configured: false, voice: false, video: false };

const view = {
    id: 's1',
    name: 'Session 1',
    startedAt: '2026-12-17T10:00:00Z',
    endedAt: null,
    endReason: null,
};

const renderButton = (
    session: { id: string; name: string; startedAt: string } | null
) => {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    client.setQueryData(sessionKeys.active('c1'), { session, call });

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    return render(<GameSessionButton campaignId="c1" />, { wrapper });
};

beforeEach(() => {
    vi.mocked(api.startSession).mockResolvedValue(view);
    vi.mocked(api.endSession).mockResolvedValue(view);
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('GameSessionButton', () => {
    it('starts a session with one click', async () => {
        renderButton(null);

        fireEvent.click(
            screen.getByRole('button', { name: /session\.button\.start/ })
        );

        await waitFor(() => expect(api.startSession).toHaveBeenCalledTimes(1));
        expect(api.startSession).toHaveBeenCalledWith('c1', {});
    });

    it('shows the live pill and asks before ending', async () => {
        confirm.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
        renderButton({
            id: 's1',
            name: 'Session 1',
            startedAt: view.startedAt,
        });

        expect(screen.getByText(/session\.button\.live/)).toBeTruthy();

        const end = screen.getByRole('button', {
            name: /session\.button\.end$/,
        });

        fireEvent.click(end);
        await waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
        expect(api.endSession).not.toHaveBeenCalled();

        fireEvent.click(end);
        await waitFor(() => expect(api.endSession).toHaveBeenCalledTimes(1));
        expect(api.endSession).toHaveBeenCalledWith('c1', 's1', undefined);
    });
});
