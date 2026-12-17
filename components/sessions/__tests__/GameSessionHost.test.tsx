// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GameSessionHost } from '../GameSessionHost';

import { sessionKeys } from '@/lib/hooks/sessions';
import type { SessionChangedEvent } from '@/types/sessions';

const sync = vi.hoisted(() => ({
    onChange: undefined as ((e: SessionChangedEvent) => void) | undefined,
}));

vi.mock('@/lib/hooks/sessions/use-session-changed-sync', () => ({
    useSessionChangedSync: (
        _id: string,
        onChange?: (e: SessionChangedEvent) => void
    ) => {
        sync.onChange = onChange;
    },
}));

const call = { configured: false, voice: false, video: false };

const active = {
    id: 's1',
    name: 'Session 1',
    startedAt: '2026-12-17T10:00:00Z',
};

const mount = (client: QueryClient) => {
    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    return {
        wrapper,
        ui: <GameSessionHost campaignId="c1" isDM={false} />,
    };
};

const clientWith = (session: typeof active | null) => {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    client.setQueryData(sessionKeys.active('c1'), { session, call });

    return client;
};

beforeEach(() => {
    sync.onChange = undefined;
    window.sessionStorage.clear();
    window.localStorage.clear();
});

afterEach(cleanup);

describe('GameSessionHost for a player', () => {
    it('toasts once for an active session on load, not again after rerender', () => {
        const { wrapper, ui } = mount(clientWith(active));

        const { rerender } = render(ui, { wrapper });

        expect(screen.getAllByText('session.notice.started')).toHaveLength(1);

        rerender(ui);

        expect(screen.getAllByText('session.notice.started')).toHaveLength(1);
    });

    it('toasts when the session appears through the event', () => {
        const client = clientWith(null);

        const { wrapper, ui } = mount(client);

        render(ui, { wrapper });

        expect(screen.queryByText('session.notice.started')).toBeNull();

        act(() => {
            client.setQueryData(sessionKeys.active('c1'), {
                session: active,
                call,
            });
        });

        expect(screen.getAllByText('session.notice.started')).toHaveLength(1);
    });

    it('does not toast again after a remount in the same browser session', () => {
        const first = mount(clientWith(active));

        render(first.ui, { wrapper: first.wrapper }).unmount();
        cleanup();

        const second = mount(clientWith(active));

        render(second.ui, { wrapper: second.wrapper });

        expect(screen.queryByText('session.notice.started')).toBeNull();
    });

    it('keeps a dismissed pill hidden on remount for the same session id', () => {
        const first = mount(clientWith(active));

        render(first.ui, { wrapper: first.wrapper });

        act(() =>
            screen
                .getByRole('button', { name: 'session.notice.dismiss' })
                .click()
        );

        expect(screen.queryByText('session.notice.live')).toBeNull();

        cleanup();

        const second = mount(clientWith(active));

        render(second.ui, { wrapper: second.wrapper });

        expect(screen.queryByText('session.notice.live')).toBeNull();
    });

    it('shows the ended toast and hides the pill on active false', () => {
        const client = clientWith(active);

        const { wrapper, ui } = mount(client);

        render(ui, { wrapper });

        expect(screen.getByText('session.notice.live')).toBeTruthy();

        act(() => {
            client.setQueryData(sessionKeys.active('c1'), {
                session: null,
                call,
            });
            sync.onChange?.({
                campaignId: 'c1',
                sessionId: 's1',
                active: false,
            });
        });

        expect(screen.getByText('session.notice.ended')).toBeTruthy();
        expect(screen.queryByText('session.notice.live')).toBeNull();
    });
});
