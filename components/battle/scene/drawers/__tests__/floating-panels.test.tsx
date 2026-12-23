// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<typeof import('@/lib/hooks/common')>()),
    useMediaQuery: () => true,
}));

import { BattleLogButton } from '../../top/BattleLogButton';
import { BattleDrawer } from '../BattleDrawer';

import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

afterEach(cleanup);

describe('floating panels', () => {
    it('close button closes the panel', () => {
        const onOpenChange = vi.fn();

        render(
            <BattleDrawer
                drawer="log"
                open
                onOpenChange={onOpenChange}
                title="Журнал"
            >
                <p>body</p>
            </BattleDrawer>
        );

        fireEvent.click(screen.getByRole('button', { name: 'Закрити' }));
        expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('Escape inside the panel closes it', () => {
        const onOpenChange = vi.fn();

        render(
            <BattleDrawer
                drawer="log"
                open
                onOpenChange={onOpenChange}
                title="Журнал"
            >
                <p>body</p>
            </BattleDrawer>
        );

        fireEvent.keyDown(screen.getByText('body'), { key: 'Escape' });
        expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it('a collapsed log leaves no panel and the log button brings it back', () => {
        const onToggle = vi.fn();

        const { wrapper } = fakeScene({});

        render(
            <>
                <BattleDrawer
                    drawer="log"
                    open={false}
                    onOpenChange={vi.fn()}
                    title="Журнал"
                >
                    <p>body</p>
                </BattleDrawer>
                <BattleLogButton open={false} onToggle={onToggle} />
            </>,
            { wrapper }
        );

        expect(screen.queryByText('body')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Журнал' }));
        expect(onToggle).toHaveBeenCalled();
    });

    it('keepMounted keeps a closed panel hidden in the DOM', () => {
        render(
            <BattleDrawer
                drawer="reserve"
                open={false}
                onOpenChange={vi.fn()}
                title="Інструменти"
                keepMounted
            >
                <p>body</p>
            </BattleDrawer>
        );

        const panel = screen.getByText('body').closest('section');

        expect(panel?.dataset.state).toBe('closed');
        expect(panel?.inert).toBe(true);
    });
});
