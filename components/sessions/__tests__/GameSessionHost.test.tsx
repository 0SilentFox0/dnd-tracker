// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GameSessionHost } from '../GameSessionHost';

import { type CallControls, CallControlsContext } from '@/lib/hooks/call';
import { sessionKeys } from '@/lib/hooks/sessions';
import type { SessionChangedEvent } from '@/types/campaign/sessions';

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

let runs = 0;

beforeEach(() => {
    active.id = `s${++runs}`;
    sync.onChange = undefined;
    window.sessionStorage.clear();
    window.localStorage.clear();
});

afterEach(cleanup);

describe('GameSessionHost for a player', () => {
    it('toasts once for an active session on load, not again after rerender', () => {
        const { wrapper, ui } = mount(clientWith(active));

        const { rerender } = render(ui, { wrapper });

        expect(screen.getAllByText('common.sessionNotice.started')).toHaveLength(1);

        rerender(ui);

        expect(screen.getAllByText('common.sessionNotice.started')).toHaveLength(1);
    });

    it('toasts when the session appears through the event', async () => {
        const client = clientWith(null);

        const { wrapper, ui } = mount(client);

        render(ui, { wrapper });

        expect(screen.queryByText('common.sessionNotice.started')).toBeNull();

        act(() => {
            client.setQueryData(sessionKeys.active('c1'), {
                session: active,
                call,
            });
        });

        expect(
            await screen.findAllByText('common.sessionNotice.started')
        ).toHaveLength(1);
    });

    it('does not toast again after a remount in the same browser session', () => {
        const first = mount(clientWith(active));

        render(first.ui, { wrapper: first.wrapper }).unmount();
        cleanup();

        const second = mount(clientWith(active));

        render(second.ui, { wrapper: second.wrapper });

        expect(screen.queryByText('common.sessionNotice.started')).toBeNull();
    });

    it('keeps a dismissed pill hidden on remount for the same session id', () => {
        const first = mount(clientWith(active));

        render(first.ui, { wrapper: first.wrapper });

        act(() =>
            screen
                .getByRole('button', { name: 'common.sessionNotice.dismiss' })
                .click()
        );

        expect(screen.queryByText('common.sessionNotice.live')).toBeNull();

        cleanup();

        const second = mount(clientWith(active));

        render(second.ui, { wrapper: second.wrapper });

        expect(screen.queryByText('common.sessionNotice.live')).toBeNull();
    });

    it('shows the ended toast and hides the pill on active false', () => {
        const client = clientWith(active);

        const { wrapper, ui } = mount(client);

        render(ui, { wrapper });

        expect(screen.getByText('common.sessionNotice.live')).toBeTruthy();

        act(() => {
            client.setQueryData(sessionKeys.active('c1'), {
                session: null,
                call,
            });
            sync.onChange?.({
                campaignId: 'c1',
                sessionId: active.id,
                active: false,
            });
        });

        expect(screen.queryByText('common.sessionNotice.live')).toBeNull();
        expect(screen.queryByText('common.sessionNotice.ended')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: /close/ }));

        expect(screen.getByText('common.sessionNotice.ended')).toBeTruthy();
    });
});

describe('GameSessionHost call coupling for a player', () => {
    it('the started toast offers Join call and hides the live pill', () => {
        const join = vi.fn();

        const availability = { configured: true, voice: true, video: false };

        const controls: CallControls = {
            availability,
            status: 'idle',
            video: false,
            join,
            leave: vi.fn(),
            toggleMic: vi.fn(),
            toggleCamera: vi.fn(),
        };

        const client = new QueryClient();

        client.setQueryData(sessionKeys.active('c1'), {
            session: active,
            call: availability,
        });

        render(
            <QueryClientProvider client={client}>
                <CallControlsContext.Provider value={controls}>
                    <GameSessionHost campaignId="c1" isDM={false} />
                </CallControlsContext.Provider>
            </QueryClientProvider>
        );

        expect(screen.queryByText('common.sessionNotice.live')).toBeNull();

        act(() => screen.getByRole('button', { name: 'call.join' }).click());

        expect(join).toHaveBeenCalledTimes(1);
    });
});
