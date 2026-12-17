// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CallDock } from '../room/CallDock';

import {
    type CallControls,
    CallControlsContext,
    CallSessionContext,
    useCallDockSlot,
} from '@/lib/hooks/call';
import { PLAN_UPSELL_EVENT } from '@/lib/utils/billing/upsell';
import type { CallDockVariant } from '@/types/call';

const mocks = vi.hoisted(() => ({
    tiles: [] as {
        id: string;
        name: string;
        isLocal: boolean;
        speaking: boolean;
        isDM: boolean;
        micMuted: boolean;
        cameraTrack: { attach: () => void; detach: () => void } | null;
        lastSpokeAt: number;
    }[],
    phone: false,
}));

vi.mock('@/lib/hooks/call/room', () => ({
    useCallTiles: () => mocks.tiles,
}));

vi.mock('@/lib/hooks/characters', () => ({
    useCharacters: () => ({
        data: [
            {
                id: 'c0',
                type: 'player',
                controlledBy: 'p0',
                class: 'Wizard',
                race: 'Elf',
            },
        ],
    }),
}));

vi.mock('@livekit/components-react', () => ({
    useMediaDeviceSelect: () => ({
        devices: [],
        activeDeviceId: '',
        setActiveMediaDevice: vi.fn(),
    }),
}));

vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<typeof import('@/lib/hooks/common')>()),
    useIsMobile: () => mocks.phone,
}));

const NOW = new Date('2026-12-18T10:00:00Z');

const tile = (i: number, lastSpokeAt = 0) => ({
    id: `p${i}`,
    name: `P${i}`,
    isLocal: i === 0,
    speaking: false,
    isDM: false,
    micMuted: false,
    cameraTrack: { attach: vi.fn(), detach: vi.fn() },
    lastSpokeAt,
});

const controls: CallControls = {
    availability: { configured: true, voice: true, video: true },
    status: 'connected',
    video: true,
    join: vi.fn(),
    leave: vi.fn(),
    toggleMic: vi.fn(),
    toggleCamera: vi.fn(),
};

function Slot({ variant }: { variant: CallDockVariant }) {
    const ref = useCallDockSlot(variant);

    return <div data-testid="slot" ref={ref} />;
}

const setMode = (variant: CallDockVariant, mode: string) =>
    window.localStorage.setItem(
        'call-dock-mode',
        JSON.stringify({ [variant]: mode })
    );

const renderDock = (slot?: CallDockVariant) =>
    render(
        <CallControlsContext.Provider value={controls}>
            {slot && <Slot variant={slot} />}
            <CallDock />
        </CallControlsContext.Provider>
    );

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(NOW);
    mocks.phone = false;
    mocks.tiles = [tile(0), tile(1), tile(2)];
    window.localStorage.clear();
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe('CallDock', () => {
    it('frames a tile with the accent of its hero class', () => {
        mocks.tiles = [tile(0), tile(1)];

        setMode('page', 'strip');

        const { container } = render(
            <CallControlsContext.Provider value={controls}>
                <CallSessionContext.Provider
                    value={{
                        campaignId: 'c1',
                        isDM: false,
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
                    <CallDock />
                </CallSessionContext.Provider>
            </CallControlsContext.Provider>
        );

        const frames = container.querySelectorAll<HTMLElement>('.call-frame');

        expect(frames[0].dataset.accent).toBe('class');
        expect(frames[1].dataset.accent).toBe('none');
    });

    it('collapsed mode mounts no video', () => {
        renderDock();

        expect(document.querySelectorAll('video')).toHaveLength(0);
    });

    it('speaker mode shows exactly the latest speaker', () => {
        setMode('page', 'speaker');
        mocks.tiles = [tile(0, NOW.getTime() - 5_000), tile(1, NOW.getTime() - 500), tile(2)];

        renderDock();

        expect(document.querySelectorAll('video')).toHaveLength(1);
        expect(screen.getByText('P1')).toBeTruthy();
    });

    it('strip mode caps at six tiles', () => {
        setMode('page', 'strip');
        mocks.tiles = Array.from({ length: 9 }, (_, i) => tile(i));

        renderDock();

        expect(document.querySelectorAll('video')).toHaveLength(6);
    });

    it('floats without a slot and portals into a registered one', () => {
        const { rerender } = renderDock();

        expect(document.querySelector('.fixed')).not.toBeNull();

        rerender(
            <CallControlsContext.Provider value={controls}>
                <Slot variant="battle" />
                <CallDock />
            </CallControlsContext.Provider>
        );

        expect(document.querySelector('.fixed')).toBeNull();
        expect(screen.getByTestId('slot').textContent).toContain('call.participants');
    });

    it('a none slot renders no tiles and no frame', () => {
        setMode('none', 'strip');

        renderDock('none');

        expect(document.querySelectorAll('video')).toHaveLength(0);
        expect(document.querySelector('.fixed')).toBeNull();
    });

    it('phone: closed sheet mounts no video, open sheet shows tiles', () => {
        mocks.phone = true;
        mocks.tiles = [tile(0), tile(1)];

        renderDock();

        expect(document.querySelectorAll('video')).toHaveLength(0);

        act(() => {
            fireEvent.click(
                screen.getByRole('button', { name: /call.participants/ })
            );
        });

        expect(document.querySelectorAll('video').length).toBeGreaterThan(0);
    });

    it('camera lock: player gets a disabled button', () => {
        mocks.phone = false;

        render(
            <CallControlsContext.Provider value={{ ...controls, video: false }}>
                <CallDock />
            </CallControlsContext.Provider>
        );

        expect(
            screen.getByRole('button', { name: 'call.camera.off' })
        ).toBeDisabled();
    });

    it('camera lock: DM click dispatches the upsell event', () => {
        const seen: string[] = [];

        const on = (e: Event) => seen.push((e as CustomEvent<string>).detail);

        window.addEventListener(PLAN_UPSELL_EVENT, on);

        render(
            <CallControlsContext.Provider value={{ ...controls, video: false }}>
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
                    <CallDock />
                </CallSessionContext.Provider>
            </CallControlsContext.Provider>
        );

        fireEvent.click(screen.getByRole('button', { name: 'call.camera.off' }));
        window.removeEventListener(PLAN_UPSELL_EVENT, on);

        expect(seen).toEqual(['call.cameraLocked.dm']);
        expect(controls.toggleCamera).not.toHaveBeenCalled();
    });
});
