// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DiceRoller } from '../DiceRoller';

import { shortcutBlocked } from '@/lib/hooks/common/shortcut-guard';

vi.mock('@/components/dice/DiceStage', () => ({ DiceStage: () => null }));
vi.mock('@/lib/hooks/account', () => ({
    useDiceStyle: () => ({ style: 'bone' }),
}));

afterEach(cleanup);

const openRoller = () => {
    render(<DiceRoller />);
    fireEvent.click(screen.getByRole('button', { name: 'common.dice.open' }));

    return screen.getByRole('dialog');
};

describe('DiceRoller popover', () => {
    it('leaves single-key shortcuts alive', () => {
        openRoller();

        const event = new KeyboardEvent('keydown', { code: 'KeyN' });

        window.dispatchEvent(event);

        expect(shortcutBlocked(event)).toBe(false);
    });

    it('closes on a press outside, not inside', () => {
        const popover = openRoller();

        fireEvent.pointerDown(popover);
        expect(screen.queryByRole('dialog')).toBeTruthy();

        fireEvent.pointerDown(document.body);
        expect(screen.queryByRole('dialog')).toBeNull();
    });
});
