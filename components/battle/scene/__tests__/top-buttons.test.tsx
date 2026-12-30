// @vitest-environment happy-dom

import { act, cleanup, fireEvent, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SceneTopButtons } from '../layout/SceneShared';
import { BattleLogButton, useLogHotkey } from '../top/BattleLogButton';
import { BattleSettingsButton } from '../top/BattleSettingsButton';
import { DmReopenButton } from '../top/DmReopenButton';

import '@/lib/test/install-systems';
import { usePhoneDmDrawer } from '@/lib/hooks/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import {
    getHudVisibility,
    resetHudVisibility,
    toggleHudBlock,
} from '@/lib/hooks/battle/scene/hud/useHudVisibility';
import { HudPartsContext } from '@/lib/hooks/battle-interface';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

const MAP = { cols: 8, rows: 4, background: null, opacity: 0.3 };

beforeEach(() => {
    localStorage.clear();
    resetHudVisibility();
});

afterEach(cleanup);

function LogHotkey({ onToggle }: { onToggle(): void }) {
    useLogHotkey(onToggle);

    return null;
}

describe('BattleLogButton', () => {
    it('L toggles the log, but not while typing in an input', () => {
        const onToggle = vi.fn();

        render(
            <>
                <LogHotkey onToggle={onToggle} />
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
    it('is hidden while the open panel is not covered', () => {
        const { wrapper } = fakeScene({ isDM: true });

        const view = render(<DmReopenButton />, { wrapper });

        expect(view.queryByRole('button')).toBeNull();
    });

    it('is the crown of the folded panel and unfolds it on click', () => {
        const { wrapper } = fakeScene({ isDM: true });

        toggleHudBlock('dm');
        render(<DmReopenButton />, { wrapper });

        fireEvent.click(screen.getByRole('button', { name: 'Інструменти ДМ' }));

        expect(getHudVisibility().collapsed.dm).toBe(false);
    });

    it('stays reachable while a side sheet covers the tools and reveals them on click', () => {
        const onReveal = vi.fn();

        const { wrapper } = fakeScene({ isDM: true });

        render(<DmReopenButton covered onReveal={onReveal} />, { wrapper });

        fireEvent.click(screen.getByRole('button', { name: 'Інструменти ДМ' }));
        expect(onReveal).toHaveBeenCalledOnce();
    });

    it('player view hides it', () => {
        render(<DmReopenButton covered />, {
            wrapper: fakeScene({ isDM: true, playerView: true }).wrapper,
        });
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('is never shown to a player', () => {
        render(<DmReopenButton covered />, {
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

        const view = render(<DmReopenButton phone />, {
            wrapper: fakeScene({ isDM: true }).wrapper,
        });

        fireEvent.click(
            screen.getByRole('button', { name: 'Панель ведучого' })
        );

        expect(view.queryByRole('button')).toBeNull();
        expect(localStorage.getItem('dm-tools-layout')).toBeNull();
    });
});

describe('menu content set by the layout', () => {
    const menu = (phone: boolean, toggle = vi.fn()) =>
        render(
            <HudPartsContext
                value={{ menu: { hidden: ['reopen', 'search', 'log'] } }}
            >
                <SceneTopButtons
                    ref={null}
                    className=""
                    phone={phone}
                    settings={{}}
                    drawers={{ toggle, active: null }}
                />
            </HudPartsContext>,
            { wrapper: fakeScene({ isDM: true }).wrapper }
        );

    const button = (name: string | RegExp) =>
        screen.queryByRole('button', { name });

    it('drops hidden buttons and keeps the log hotkey', () => {
        const toggle = vi.fn();

        menu(false, toggle);

        expect(button('Журнал')).toBeNull();
        expect(button('База знань')).toBeNull();
        expect(button('Налаштування')).toBeTruthy();

        fireEvent.keyDown(window, { code: 'KeyL' });

        expect(toggle).toHaveBeenCalledWith('log');
    });

    it('draws the reopen button while the DM panel is folded', () => {
        toggleHudBlock('dm');
        menu(false);

        fireEvent.click(
            screen.getByRole('button', { name: 'Показати панель ведучого' })
        );

        expect(getHudVisibility().collapsed.dm).toBe(false);
        expect(button('Показати панель ведучого')).toBeNull();
    });

    it('names the hidden log button for the tour', () => {
        const view = menu(false);

        expect(
            view.container.querySelector('[data-tour-hidden~="battle.log"]')
        ).toBeTruthy();
    });

    it('keeps the DM drawer button on a phone', () => {
        menu(true);

        expect(button('Панель ведучого')).toBeTruthy();
    });
});
