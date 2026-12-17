// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CallToolTile } from '../CallToolTile';

import {
    type CallControls,
    CallControlsContext,
    CallPresenceContext,
    EMPTY_PRESENCE,
} from '@/lib/hooks/call';

const mocks = vi.hoisted(() => ({ phone: false }));

vi.mock('next-intl', () => ({
    useTranslations: () => (k: string) => k,
}));

vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<typeof import('@/lib/hooks/common')>()),
    useIsMobile: () => mocks.phone,
}));

afterEach(() => {
    cleanup();
    mocks.phone = false;
});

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

const mount = (value: CallControls, participants = 0) =>
    render(
        <CallControlsContext.Provider value={value}>
            <CallPresenceContext.Provider
                value={{ ...EMPTY_PRESENCE, participants }}
            >
                <CallToolTile variant="battle" />
            </CallPresenceContext.Provider>
        </CallControlsContext.Provider>
    );

describe('CallToolTile', () => {
    it('renders nothing without voice availability', () => {
        const { container } = mount(controls({ availability: null }));

        expect(container.firstChild).toBeNull();

        cleanup();

        const locked = mount(
            controls({
                availability: { configured: true, voice: false, video: false },
            })
        );

        expect(locked.container.firstChild).toBeNull();
    });

    it('joins on click while idle', () => {
        const value = controls();

        mount(value);

        fireEvent.click(screen.getByRole('button'));

        expect(value.join).toHaveBeenCalledOnce();
    });

    it('is disabled while connecting', () => {
        mount(controls({ status: 'connecting' }));

        expect(
            (screen.getByRole('button') as HTMLButtonElement).disabled
        ).toBe(true);
    });

    it('shows the participant count when connected', () => {
        mount(controls({ status: 'connected' }), 3);

        expect(screen.getByText('3')).toBeTruthy();
    });

    it('does not join again when connected', () => {
        const value = controls({ status: 'connected' });

        mount(value);

        fireEvent.click(screen.getByRole('button'));

        expect(value.join).not.toHaveBeenCalled();
    });
});
