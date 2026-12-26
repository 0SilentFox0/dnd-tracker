// @vitest-environment happy-dom

import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ActionDock } from '../ActionDock';
import { DockWaiting } from '../DockWaiting';

import '@/lib/test/install-systems';
import { SceneSlotsContext } from '@/components/battle/scene/layout/SceneSlots';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import {
    resetHudVisibility,
    toggleHudBlock,
} from '@/lib/hooks/battle/scene/hud/useHudVisibility';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { EMPTY_SCENE_SLOTS } from '@/types/battle/scene';

enableRealIntl();

const base = {
    status: {
        actionUsed: false,
        bonusAvailable: true,
        reactionAvailable: true,
        exhausted: false,
    },
    economy: { bonusAction: true, reaction: true },
    on: { actions: vi.fn(), end: vi.fn() },
};

const panel = () => screen.getByText('check body').parentElement;

describe('folded action dock', () => {
    afterEach(() => {
        cleanup();
        resetHudVisibility();
    });

    it('folds the check away, says that it waits and opens it again', () => {
        render(
            <ActionDock {...base} turn={{ phase: 'gate', notice: 'Чекає перевірка' }}>
                <p>check body</p>
            </ActionDock>,
            { wrapper: fakeScene().wrapper }
        );

        expect(panel()?.classList.contains('hidden')).toBe(false);
        expect(screen.queryByRole('button', { name: 'Чекає перевірка' })).toBeNull();

        act(() => toggleHudBlock('dock'));

        expect(panel()?.classList.contains('hidden')).toBe(true);

        fireEvent.click(screen.getByRole('button', { name: 'Чекає перевірка' }));

        expect(panel()?.classList.contains('hidden')).toBe(false);
    });

    it('announces the waiting check from a live region', () => {
        render(
            <ActionDock {...base} turn={{ phase: 'gate', notice: 'Чекає перевірка' }}>
                <p>check body</p>
            </ActionDock>,
            { wrapper: fakeScene().wrapper }
        );

        const live = screen.getByRole('status');

        act(() => toggleHudBlock('dock'));

        const button = screen.getByRole('button', { name: 'Чекає перевірка' });

        expect(live.contains(button)).toBe(true);
        expect(button.getAttribute('aria-expanded')).toBe('false');
    });

    it('keeps the turn restrictions and mode controls in sight when folded', () => {
        render(
            <ActionDock
                {...base}
                turn={{ phase: 'acting', pinned: <p>pinned line</p> }}
            >
                <p>check body</p>
            </ActionDock>,
            { wrapper: fakeScene().wrapper }
        );

        expect(screen.queryByText('pinned line')).toBeNull();

        act(() => toggleHudBlock('dock'));

        expect(
            screen.getByText('pinned line').closest('.hidden')
        ).toBeNull();
    });

    it('never folds away the end-turn countdown', () => {
        act(() => toggleHudBlock('dock'));

        render(
            <ActionDock {...base} turn={{ phase: 'countdown' }}>
                <p>check body</p>
            </ActionDock>,
            { wrapper: fakeScene().wrapper }
        );

        expect(panel()?.classList.contains('hidden')).toBe(false);
    });

    it('shrinks the "whose turn" plate to a button that brings it back', () => {
        const slot = document.body.appendChild(document.createElement('div'));

        render(
            <SceneSlotsContext.Provider
                value={{ ...EMPTY_SCENE_SLOTS, dock: slot }}
            >
                <DockWaiting name="Орк" />
            </SceneSlotsContext.Provider>,
            { wrapper: fakeScene().wrapper }
        );

        act(() => toggleHudBlock('dock'));

        const live = screen.getByRole('status');

        const button = screen.getByRole('button', { name: 'Хід: Орк' });

        expect(live.contains(button)).toBe(true);
        expect(button.getAttribute('aria-expanded')).toBe('false');

        fireEvent.click(button);

        expect(screen.queryByRole('button', { name: 'Хід: Орк' })).toBeNull();
        expect(screen.getByRole('status')).toBe(live);
        expect(live.textContent).toBe('Хід: Орк');
        slot.remove();
    });
});
