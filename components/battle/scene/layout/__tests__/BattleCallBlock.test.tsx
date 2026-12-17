// @vitest-environment happy-dom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BattleCallBlock } from '../BattleCallBlock';

import {
    resetHudVisibility,
    toggleHudAll,
} from '@/lib/hooks/battle/scene/useHudVisibility';
import {
    type CallControls,
    CallControlsContext,
    useCallDockTarget,
} from '@/lib/hooks/call';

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

    return <i data-testid="target" data-variant={target?.variant ?? ''} />;
}

const mount = (status: CallControls['status']) =>
    render(
        <CallControlsContext.Provider value={controls(status)}>
            <BattleCallBlock />
            <Target />
        </CallControlsContext.Provider>
    );

beforeEach(() => {
    localStorage.clear();
    resetHudVisibility();
});

afterEach(cleanup);

describe('BattleCallBlock', () => {
    it('renders nothing while the call is idle', () => {
        const { container } = mount('idle');

        expect(container.querySelector('[data-hud-block="call"]')).toBeNull();
        expect(screen.getByTestId('target').dataset.variant).toBe('');
    });

    it('registers the battle dock slot while connected', () => {
        const { container } = mount('connected');

        expect(container.querySelector('[data-hud-block="call"]')).toBeTruthy();
        expect(screen.getByTestId('target').dataset.variant).toBe('battle');
    });

    it('H hides the block together with the rest of the HUD', () => {
        const { container } = mount('connected');

        const block = () =>
            container.querySelector<HTMLElement>('[data-hud-block="call"]')!;

        expect(block().hidden).toBe(false);

        act(() => toggleHudAll());

        expect(block().hidden).toBe(true);
    });
});
