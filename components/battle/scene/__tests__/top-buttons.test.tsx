// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/hud/fonts', () => ({ hudFontClassName: '' }));

import { BattleLogButton } from '../top/BattleLogButton';
import { BattleSettingsButton } from '../top/BattleSettingsButton';
import { DmReopenButton } from '../top/DmReopenButton';

import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { render } from '@/lib/i18n/test/render-uk';

vi.unmock('next-intl');

const MAP = { cols: 8, rows: 4, background: null, opacity: 0.3 };

beforeEach(() => localStorage.clear());

afterEach(cleanup);

describe('BattleLogButton', () => {
    it('L toggles the log, but not while typing in an input', () => {
        const onToggle = vi.fn();

        render(
            <>
                <BattleLogButton open={false} onToggle={onToggle} />
                <input aria-label="field" />
            </>
        );

        fireEvent.keyDown(window, { code: 'KeyL' });
        expect(onToggle).toHaveBeenCalledTimes(1);

        fireEvent.keyDown(screen.getByLabelText('field'), { code: 'KeyL' });
        expect(onToggle).toHaveBeenCalledTimes(1);
    });

    it('click toggles and exposes the pressed state', () => {
        const onToggle = vi.fn();

        render(<BattleLogButton open onToggle={onToggle} />);

        const button = screen.getByRole('button', { name: 'Журнал' });

        expect(button.getAttribute('aria-pressed')).toBe('true');

        fireEvent.click(button);
        expect(onToggle).toHaveBeenCalled();
    });
});

describe('BattleSettingsButton', () => {
    const open = () =>
        fireEvent.click(screen.getByRole('button', { name: 'Налаштування' }));

    it('shows the reserve item only when there is a reserve and a handler', () => {
        const withReserve = fakeScene({ map: MAP });

        const reserve = withReserve.value.roster.reserve;

        const { value, wrapper } = fakeScene({
            map: MAP,
            reserve: [withReserve.me],
        });

        expect(reserve.length).toBe(0);
        expect(value.roster.reserve.length).toBe(1);

        const onOpenReserve = vi.fn();

        render(<BattleSettingsButton onOpenReserve={onOpenReserve} />, {
            wrapper,
        });
        open();
        fireEvent.click(screen.getByRole('button', { name: /Резерв/ }));
        expect(onOpenReserve).toHaveBeenCalled();

        cleanup();

        render(<BattleSettingsButton onOpenReserve={onOpenReserve} />, {
            wrapper: fakeScene({ map: MAP }).wrapper,
        });
        open();
        expect(screen.queryByRole('button', { name: /Резерв/ })).toBeNull();
    });

    it('a player sees no DM items and the links', () => {
        render(<BattleSettingsButton />, {
            wrapper: fakeScene({ map: MAP }).wrapper,
        });
        open();

        expect(screen.queryByRole('button', { name: /гравця/i })).toBeNull();
        expect(screen.getByRole('link', { name: 'До кампанії' })).toBeTruthy();
        expect(screen.getByRole('link', { name: 'Довідка з бою' })).toBeTruthy();
    });
});

describe('DmReopenButton', () => {
    it('is hidden while the drawer is open and shown once it is closed', () => {
        const { wrapper } = fakeScene({ isDM: true });

        const view = render(<DmReopenButton />, { wrapper });

        expect(view.queryByRole('button')).toBeNull();

        cleanup();
        localStorage.setItem(
            'dm-tools-layout',
            JSON.stringify({ drawerOpen: false })
        );

        render(<DmReopenButton />, { wrapper });

        fireEvent.click(screen.getByRole('button', { name: 'Інструменти ДМ' }));
        expect(localStorage.getItem('dm-tools-layout')).toContain(
            '"drawerOpen":true'
        );
    });

    it('player view hides it and the remembered state returns afterwards', () => {
        localStorage.setItem(
            'dm-tools-layout',
            JSON.stringify({ drawerOpen: false })
        );

        const player = fakeScene({ isDM: true, playerView: true });

        render(<DmReopenButton />, { wrapper: player.wrapper });
        expect(screen.queryByRole('button')).toBeNull();

        cleanup();

        render(<DmReopenButton />, {
            wrapper: fakeScene({ isDM: true }).wrapper,
        });
        expect(
            screen.getByRole('button', { name: 'Інструменти ДМ' })
        ).toBeTruthy();
    });

    it('is never shown to a player', () => {
        localStorage.setItem(
            'dm-tools-layout',
            JSON.stringify({ drawerOpen: false })
        );

        render(<DmReopenButton />, {
            wrapper: fakeScene({ isDM: false }).wrapper,
        });
        expect(screen.queryByRole('button')).toBeNull();
    });
});
