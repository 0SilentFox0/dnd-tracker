// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LevelUpAction } from '@/systems/d20/ui/hero/level-up/LevelUpAction';

vi.mock('@/systems/d20/ui/hero/level-up/ClassLevelUpDialog', () => ({
    ClassLevelUpDialog: () => <div data-testid="class-level-up-dialog" />,
}));

const button = () =>
    screen.queryByRole('button', { name: 'characterProfile.levelUp.action' });

describe('LevelUpAction', () => {
    afterEach(cleanup);

    it('is absent at the level cap and present below it', () => {
        const { rerender } = render(
            <LevelUpAction level={20} maxLevel={20} onLevelUp={vi.fn()} />
        );

        expect(button()).toBeNull();
        rerender(
            <LevelUpAction level={19} maxLevel={20} onLevelUp={vi.fn()} />
        );
        expect(button()).toBeTruthy();
    });

    it('raises the plain level without a target and opens the class dialog with one', () => {
        const onLevelUp = vi.fn();

        const props = { level: 3, maxLevel: 20, onLevelUp };

        const { rerender } = render(<LevelUpAction {...props} />);

        fireEvent.click(button()!);
        expect(onLevelUp).toHaveBeenCalledTimes(1);

        rerender(
            <LevelUpAction
                {...props}
                target={{
                    character: { campaignId: 'c1', id: 'h1', entries: [] },
                    onLeveled: vi.fn(),
                }}
            />
        );
        fireEvent.click(button()!);

        expect(onLevelUp).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId('class-level-up-dialog')).toBeTruthy();
    });
});
