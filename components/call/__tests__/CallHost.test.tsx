// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CallHost } from '../CallHost';

import {
    type CallControls,
    CallControlsContext,
    CallSessionContext,
    useCallDockSlot,
    useCallEntryPoint,
} from '@/lib/hooks/call';
import { sessionKeys } from '@/lib/hooks/sessions';
import { PLAN_UPSELL_EVENT } from '@/lib/utils/billing/upsell';

vi.mock('next/dynamic', () => ({
    default: () =>
        function Room() {
            return <div data-testid="room" />;
        },
}));

const controls = (over: Partial<CallControls> = {}): CallControls => ({
    availability: { configured: true, voice: true, video: false },
    status: 'idle',
    video: false,
    join: vi.fn(),
    leave: vi.fn(),
    toggleMic: vi.fn(),
    toggleCamera: vi.fn(),
    ...over,
});

const noopBridge = {
    setPresence: vi.fn(),
    setStatus: vi.fn(),
    setCameras: vi.fn(),
    register: vi.fn(),
    onDisconnected: vi.fn(),
};

function BattleSlot() {
    return <div ref={useCallDockSlot('battle')} />;
}

function BannerEntry() {
    useCallEntryPoint();

    return null;
}

const setup = (opts: {
    value: CallControls;
    isDM?: boolean;
    session?: boolean;
    room?: boolean;
    battle?: boolean;
    entry?: boolean;
}) => {
    const client = new QueryClient();

    client.setQueryData(sessionKeys.active('c1'), {
        session: opts.session === false ? null : { id: 's1' },
        call: opts.value.availability,
    });

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>
            <CallControlsContext.Provider value={opts.value}>
                <CallSessionContext.Provider
                    value={{
                        campaignId: 'c1',
                        isDM: !!opts.isDM,
                        bridge: noopBridge,
                        room: opts.room
                            ? {
                                  token: {
                                      token: 't',
                                      url: 'wss://x',
                                      video: false,
                                      sessionId: 's1',
                                  },
                                  micTrack: null,
                              }
                            : null,
                    }}
                >
                    {opts.battle && <BattleSlot />}
                    {opts.entry && <BannerEntry />}
                    {children}
                </CallSessionContext.Provider>
            </CallControlsContext.Provider>
        </QueryClientProvider>
    );

    return render(<CallHost campaignId="c1" />, { wrapper });
};

afterEach(cleanup);

describe('CallHost', () => {
    it('renders nothing when the call is not configured', () => {
        const { container } = setup({
            value: controls({
                availability: { configured: false, voice: false, video: false },
            }),
        });

        expect(container).toBeEmptyDOMElement();
    });

    it('renders nothing without an active session', () => {
        const { container } = setup({ value: controls(), session: false });

        expect(container).toBeEmptyDOMElement();
    });

    it('shows a join pill that joins on click', () => {
        const value = controls();

        setup({ value });
        fireEvent.click(screen.getByRole('button', { name: 'call.join' }));

        expect(value.join).toHaveBeenCalledTimes(1);
    });

    it('hides the floating pill when the battle slot hosts the join action', () => {
        setup({ value: controls(), battle: true });

        expect(screen.queryByRole('button', { name: 'call.join' })).toBeNull();
    });

    it('hides the floating pill while a page banner provides its own entry', () => {
        setup({ value: controls(), entry: true });

        expect(screen.queryByRole('button', { name: 'call.join' })).toBeNull();
    });

    it('DM sees a locked pill that dispatches the upsell event', () => {
        const value = controls({
            availability: { configured: true, voice: false, video: false },
        });

        const seen: string[] = [];

        const on = (e: Event) => seen.push((e as CustomEvent<string>).detail);

        window.addEventListener(PLAN_UPSELL_EVENT, on);

        setup({ value, isDM: true });
        fireEvent.click(screen.getByRole('button', { name: 'call.join' }));
        window.removeEventListener(PLAN_UPSELL_EVENT, on);

        expect(seen).toEqual(['call.voiceLocked.dm']);
        expect(value.join).not.toHaveBeenCalled();
    });

    it('players see no pill when voice is locked', () => {
        const { container } = setup({
            value: controls({
                availability: { configured: true, voice: false, video: false },
            }),
        });

        expect(screen.queryByRole('button')).toBeNull();
        expect(container.querySelector('video')).toBeNull();
    });

    it('mounts the room only once a join produced one', () => {
        setup({ value: controls({ status: 'connecting' }), room: true });

        expect(screen.getByTestId('room')).toBeTruthy();
    });
});
