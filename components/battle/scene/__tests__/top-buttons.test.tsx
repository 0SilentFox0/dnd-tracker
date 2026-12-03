// @vitest-environment happy-dom

import { act, cleanup, fireEvent, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BattleLogButton } from '../top/BattleLogButton';
import { BattleSettingsButton } from '../top/BattleSettingsButton';
import { DmReopenButton } from '../top/DmReopenButton';

import '@/lib/test/install-systems';
import { usePhoneDmDrawer } from '@/lib/hooks/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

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

    it('stays reachable while a side sheet covers the tools and reveals them on click', () => {
        const onReveal = vi.fn();

        const { wrapper } = fakeScene({ isDM: true });

        render(<DmReopenButton covered onReveal={onReveal} />, { wrapper });

        fireEvent.click(screen.getByRole('button', { name: 'Інструменти ДМ' }));
        expect(onReveal).toHaveBeenCalledOnce();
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

describe('DmReopenButton on phone', () => {
    afterEach(() => {
        const { result } = renderHook(() => usePhoneDmDrawer());

        act(() => result.current.setOpen(false));
    });

    it('shows the strip by default and opens the session-local drawer without touching the persisted state', () => {
        localStorage.setItem(
            'dm-tools-layout',
            JSON.stringify({ drawerOpen: true })
        );

        const view = render(<DmReopenButton phone />, {
            wrapper: fakeScene({ isDM: true }).wrapper,
        });

        fireEvent.click(
            screen.getByRole('button', { name: 'Панель ведучого' })
        );

        expect(view.queryByRole('button')).toBeNull();
        expect(localStorage.getItem('dm-tools-layout')).toContain(
            '"drawerOpen":true'
        );
    });
});
