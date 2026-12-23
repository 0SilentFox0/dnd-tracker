// @vitest-environment happy-dom
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { IntlWrapper } from '@/lib/i18n/test/intl-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

const hold = vi.hoisted(() => vi.fn());

vi.mock('@/lib/hooks/battle', () => ({
    holdFxQueue: hold,
    ...((fn) => ({
        useBattleScene: fn,
        useBattleSceneData: fn,
        useBattleSceneActions: fn,
        useBattleSceneStatus: fn,
        useBattleSceneIntents: fn,
    }))(() => ({
        battle: { currentRound: 1 },
        turn: { current: { basicInfo: { name: 'Freida' } } },
    })),
}));

import {
    BattleStartIntro,
    INTRO_TOTAL_MS,
} from '@/components/battle/scene/intro/BattleStartIntro';

const summary = { title: 'Ambush', allies: 3, enemies: 2 };

function setup() {
    const finish = vi.fn();

    const view = render(
        <IntlWrapper locale="en">
            <div id="scene">
                <BattleStartIntro finish={finish} summary={summary} />
            </div>
        </IntlWrapper>
    );

    return { finish, view };
}

beforeEach(() => vi.useFakeTimers());

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    hold.mockClear();
});

describe('BattleStartIntro', () => {
    it('renders title, sides summary and the round banner; holds the FX queue while mounted', () => {
        const { view } = setup();

        expect(screen.getByText('The battle begins')).toBeTruthy();
        expect(screen.getByText(/Ambush · 3 heroes vs 2 foes/)).toBeTruthy();
        expect(screen.getByText('Round 1 · Turn: Freida')).toBeTruthy();
        expect(hold).toHaveBeenLastCalledWith(true);

        view.unmount();

        expect(hold).toHaveBeenLastCalledWith(false);
    });

    it('click and Esc skip', () => {
        const { finish } = setup();

        fireEvent.click(screen.getByTestId('battle-start-intro'));
        fireEvent.keyDown(window, { key: 'Escape' });

        expect(finish).toHaveBeenCalledTimes(2);
    });

    it('drives the scene stages and finishes after the timeline', () => {
        const { finish } = setup();

        const scene = document.getElementById('scene');

        act(() => vi.advanceTimersByTime(2100));

        expect(scene?.getAttribute('data-intro')).toBe('tokens');

        act(() => vi.advanceTimersByTime(1000));

        expect(scene?.getAttribute('data-intro')).toBe('tokens init');
        expect(finish).not.toHaveBeenCalled();

        act(() => vi.advanceTimersByTime(INTRO_TOTAL_MS));

        expect(finish).toHaveBeenCalledTimes(1);
    });
});
