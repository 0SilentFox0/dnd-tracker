// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PlayerCallButton } from '../PlayerCallButton';

import {
    type CallControls,
    CallControlsContext,
    useHasCallEntryPoint,
} from '@/lib/hooks/call';
import { sessionKeys } from '@/lib/hooks/sessions';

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

function Probe() {
    return <span data-testid="entry">{String(useHasCallEntryPoint())}</span>;
}

const setup = (value: CallControls, session: boolean) => {
    const client = new QueryClient();

    client.setQueryData(sessionKeys.active('c1'), {
        session: session ? { id: 's1' } : null,
        call: value.availability,
    });

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>
            <CallControlsContext.Provider value={value}>
                {children}
            </CallControlsContext.Provider>
        </QueryClientProvider>
    );

    return render(
        <>
            <PlayerCallButton campaignId="c1" />
            <Probe />
        </>,
        { wrapper }
    );
};

afterEach(cleanup);

describe('PlayerCallButton', () => {
    it('joins on click and registers as the page call entry', () => {
        const value = controls();

        setup(value, true);
        fireEvent.click(screen.getByRole('button', { name: /tile\.label/ }));

        expect(value.join).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId('entry').textContent).toBe('true');
    });

    it('renders nothing without a live session', () => {
        setup(controls(), false);

        expect(screen.queryByRole('button')).toBeNull();
        expect(screen.getByTestId('entry').textContent).toBe('false');
    });

    it('renders nothing when voice is locked', () => {
        setup(
            controls({
                availability: { configured: true, voice: false, video: false },
            }),
            true
        );

        expect(screen.queryByRole('button')).toBeNull();
        expect(screen.getByTestId('entry').textContent).toBe('false');
    });
});
