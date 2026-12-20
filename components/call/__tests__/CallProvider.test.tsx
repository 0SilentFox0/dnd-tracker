// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CallProvider } from '../CallProvider';

import type { CallControls } from '@/lib/hooks/call';

const mocks = vi.hoisted(() => ({
    status: 'connected' as CallControls['status'],
    toggleMic: vi.fn(),
    leave: vi.fn(),
    onLeave: null as null | ((r: 'alone' | 'silence') => void),
}));

vi.mock('next-intl', () => ({
    useTranslations: () => (k: string) => `call.${k}`,
}));

vi.mock('@/lib/hooks/sessions', () => ({
    useActiveSession: () => ({ data: null }),
}));

vi.mock('@/components/common/shell/ToastHost', () => ({
    ToastHost: ({
        toasts,
        onDismiss,
    }: {
        toasts: { id: string; text: string }[];
        onDismiss: (id: string) => void;
    }) => (
        <ul>
            {toasts.map((t) => (
                <li key={t.id}>
                    {t.text}
                    <button onClick={() => onDismiss(t.id)}>close</button>
                </li>
            ))}
        </ul>
    ),
}));

vi.mock('@/lib/hooks/call', async (orig) => ({
    ...(await orig<typeof import('@/lib/hooks/call')>()),
    useCallController: () => ({
        controls: {
            availability: { configured: true, voice: true, video: false },
            status: mocks.status,
            video: false,
            join: vi.fn(),
            leave: mocks.leave,
            toggleMic: mocks.toggleMic,
            toggleCamera: vi.fn(),
        },
        presence: {
            participants: 1,
            speaking: false,
            micOn: true,
            cameraOn: false,
            lastSpeechAt: 0,
        },
        room: null,
        bridge: {},
    }),
    useCallAutoLeave: (
        _input: unknown,
        onLeave: (r: 'alone' | 'silence') => void
    ) => {
        mocks.onLeave = onLeave;
    },
}));

beforeEach(() => {
    mocks.status = 'connected';
    mocks.toggleMic.mockClear();
    mocks.leave.mockClear();
});

afterEach(cleanup);

const mount = () =>
    render(
        <CallProvider campaignId="c1" isDM={false}>
            <div />
        </CallProvider>
    );

describe('CallProvider', () => {
    it('auto-leave leaves the call and toasts the reason', () => {
        mount();

        act(() => mocks.onLeave?.('alone'));

        expect(mocks.leave).toHaveBeenCalledWith();
        expect(screen.getByText('call.leftAlone')).toBeTruthy();

        act(() => mocks.onLeave?.('silence'));

        expect(screen.queryByText('call.leftSilence')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: /close/ }));

        expect(mocks.leave).toHaveBeenCalledWith();
        expect(screen.getByText('call.leftSilence')).toBeTruthy();
    });

    it('M toggles the mic only while connected', () => {
        mount();

        fireEvent.keyDown(window, { code: 'KeyM' });
        expect(mocks.toggleMic).toHaveBeenCalledOnce();

        cleanup();
        mocks.status = 'connecting';
        mount();

        fireEvent.keyDown(window, { code: 'KeyM' });
        expect(mocks.toggleMic).toHaveBeenCalledOnce();
    });
});
