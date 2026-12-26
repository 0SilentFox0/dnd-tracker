// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DiceRoller } from '../DiceRoller';

import { SideSheet } from '@/components/ui/side-sheet';
import { shortcutBlocked } from '@/lib/hooks/common/input/shortcut-guard';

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

    it('takes the first Escape and leaves the sheet behind it open', () => {
        const onOpenChange = vi.fn();

        render(
            <SideSheet open onOpenChange={onOpenChange} title="p" workbench>
                <DiceRoller />
            </SideSheet>
        );
        fireEvent.click(
            screen.getByRole('button', { name: 'common.dice.open' })
        );

        const escape = () =>
            fireEvent.keyDown(screen.getByRole('button', { name: 'd6' }), {
                key: 'Escape',
            });

        escape();
        expect(
            screen.queryByRole('dialog', { name: 'common.dice.dialog' })
        ).toBeNull();
        expect(onOpenChange).not.toHaveBeenCalled();

        fireEvent.keyDown(document.body, { key: 'Escape' });
        expect(onOpenChange).toHaveBeenCalledWith(false);
    });
});
