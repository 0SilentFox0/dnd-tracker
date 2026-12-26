// @vitest-environment happy-dom
import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BattleCallBlock } from '../BattleCallBlock';

import {
    resetHudVisibility,
    toggleHudAll,
} from '@/lib/hooks/battle/scene/hud/useHudVisibility';
import {
    type CallControls,
    CallControlsContext,
    CallSessionContext,
    useBindCallToolbarSlot,
    useCallDockTarget,
    useHasCallEntryPoint,
} from '@/lib/hooks/call';
import { sessionKeys } from '@/lib/hooks/sessions';

vi.mock('next-intl', () => ({
    useTranslations: () => (k: string) => k,
}));

const controls = (status: CallControls['status']): CallControls => ({
    availability: { configured: true, voice: true, video: false },
    status,
    video: false,
    join: vi.fn(),
    leave: vi.fn(),
    toggleMic: vi.fn(),
    toggleCamera: vi.fn(),
});

function Target() {
    const target = useCallDockTarget();

    const entry = useHasCallEntryPoint();

    return (
        <i
            data-testid="target"
            data-variant={target?.variant ?? ''}
            data-entry={entry}
        />
    );
}

const mount = (
    status: CallControls['status'],
    opts: { session?: boolean; toolbar?: boolean } = {}
) => {
    const client = new QueryClient();

    client.setQueryData(sessionKeys.active('c1'), {
        session: opts.session
            ? { id: 's1', name: 'S', startedAt: '2026-12-17T10:00:00Z' }
            : null,
        call: { configured: true, voice: true, video: false },
    });

    const toolbar = document.createElement('div');

    document.body.append(toolbar);

    const ui = (
        <QueryClientProvider client={client}>
            <CallSessionContext.Provider
                value={{
                    campaignId: 'c1',
                    isDM: true,
                    room: null,
                    bridge: {
                        setPresence: vi.fn(),
                        setStatus: vi.fn(),
                        setCameras: vi.fn(),
                        register: vi.fn(),
                        onDisconnected: vi.fn(),
                    },
                }}
            >
                <CallControlsContext.Provider value={controls(status)}>
                    {opts.toolbar && <Bind el={toolbar} />}
                    <BattleCallBlock />
                    <Target />
                </CallControlsContext.Provider>
            </CallSessionContext.Provider>
        </QueryClientProvider>
    );

    return { ...render(ui), toolbar };
};

function Bind({ el }: { el: HTMLElement }) {
    const bind = useBindCallToolbarSlot();

    useEffect(() => {
        bind(el);

        return () => bind(null);
    }, [bind, el]);

    return null;
}

beforeEach(() => {
    localStorage.clear();
    resetHudVisibility();
});

afterEach(cleanup);

describe('BattleCallBlock', () => {
    it('renders nothing while idle without an active session', () => {
        const { container } = mount('idle');

        expect(container.querySelector('button')).toBeNull();
        expect(screen.getByTestId('target').dataset.variant).toBe('');
    });

    it('shows a join state in the flyout while idle with a session', () => {
        mount('idle', { session: true });

        const button = screen.getByRole('button', { name: 'tile.label' });

        fireEvent.click(button);

        expect(button.getAttribute('aria-expanded')).toBe('true');
        expect(screen.getByRole('button', { name: 'join' })).toBeTruthy();
        expect(screen.getByTestId('target').dataset.variant).toBe('none');
    });

    it('counts as the way into the call, so no pill floats over the turn buttons', () => {
        mount('idle', { session: true });

        expect(screen.getByTestId('target').dataset.entry).toBe('true');

        cleanup();
        mount('idle');

        expect(screen.getByTestId('target').dataset.entry).toBe('false');
    });

    it('marks the corner it takes, so the columns step aside', () => {
        const { container } = mount('connected');

        expect(container.querySelector('[data-call-corner]')).not.toBeNull();

        cleanup();

        const docked = mount('connected', { toolbar: true });

        expect(
            docked.container.querySelector('[data-call-corner]')
        ).toBeNull();
    });

    it('binds the battle dock slot only while the flyout is open', () => {
        mount('connected');

        expect(screen.getByTestId('target').dataset.variant).toBe('none');
        expect(screen.queryByRole('group')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'tile.label' }));

        expect(screen.getByTestId('target').dataset.variant).toBe('battle');

        fireEvent.click(screen.getByRole('button', { name: 'tile.label' }));

        expect(screen.getByTestId('target').dataset.variant).toBe('none');
    });

    it('falls back under the round badge without a toolbar', () => {
        const { container } = mount('connected');

        const cls = container.firstElementChild?.className ?? '';

        expect(cls).toContain('left-3');
        expect(cls).toContain('top-[4.5rem]');
    });

    it('portals into the DM toolbar slot when present', () => {
        const { toolbar } = mount('connected', { toolbar: true });

        expect(toolbar.querySelector('button')).toBeTruthy();
    });

    it('H hides the button together with the rest of the HUD', () => {
        const { container } = mount('connected');

        const outer = () => {
            const el = container.firstElementChild;

            if (!el) throw new Error('nothing rendered');

            return el;
        };

        expect(outer().className).not.toContain('hidden');

        act(() => toggleHudAll());

        expect(outer().className).toContain('hidden');
    });
});
