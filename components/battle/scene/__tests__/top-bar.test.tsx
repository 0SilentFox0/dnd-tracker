// @vitest-environment happy-dom

import { type ReactNode } from 'react';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

vi.mock('@/components/hud/fonts', () => ({ hudFontClassName: '' }));

const fx = vi.hoisted(() => ({ motionAllowed: true }));

vi.mock('@/lib/hooks/battle/useFxEnabled', () => ({
    useFxEnabled: () => ({
        enabled: fx.motionAllowed,
        userEnabled: true,
        motionAllowed: fx.motionAllowed,
        setEnabled: vi.fn(),
    }),
}));

import { RoundBadge } from '@/components/battle/scene/layout/BattleTopBar';
import { BattleSettingsButton } from '@/components/battle/scene/top/BattleSettingsButton';
import { BattleSceneContext } from '@/lib/hooks/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { usePlayerView } from '@/lib/hooks/common';
import { render } from '@/lib/i18n/test/render-uk';

vi.unmock('next-intl');

const open = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Налаштування' }));

describe('BattleSettingsButton: перемикач анімацій', () => {
    afterEach(cleanup);

    it('«Зменшити рух» у системі: кнопка вимкнена з підказкою', () => {
        fx.motionAllowed = false;

        render(<BattleSettingsButton />, {
            wrapper: fakeScene().wrapper,
        });

        open();

        const toggle = screen.getByRole('button', {
            name: /Анімації дій/,
        }) as HTMLButtonElement;

        expect(toggle.disabled).toBe(true);
        expect(toggle.title).toMatch(/Зменшити рух/);
    });

    it('рух дозволено: кнопка активна без підказки', () => {
        fx.motionAllowed = true;

        render(<BattleSettingsButton />, {
            wrapper: fakeScene().wrapper,
        });

        open();

        const toggle = screen.getByRole('button', {
            name: /Анімації дій/,
        }) as HTMLButtonElement;

        expect(toggle.disabled).toBe(false);
        expect(toggle.title).toBe('');
    });
});

describe('BattleSettingsButton: вигляд гравця', () => {
    afterEach(() => {
        cleanup();
        window.sessionStorage.clear();
    });

    const stateful = (isDM: boolean) => {
        const base = fakeScene({ isDM });

        const Inner = ({ children }: { children: ReactNode }) => {
            const flag = usePlayerView({ kind: 'battle', id: 'b-top' });

            const on = isDM && flag.enabled;

            const value = {
                ...base.value,
                viewer: {
                    ...base.value.viewer,
                    isDM: isDM && !on,
                    readOnly: on,
                },
                playerView: {
                    available: isDM,
                    enabled: on,
                    toggle: flag.toggle,
                },
            };

            return (
                <BattleSceneContext.Provider value={value}>
                    {children}
                </BattleSceneContext.Provider>
            );
        };

        const Wrapper = ({ children }: { children: ReactNode }) => (
            <base.wrapper>
                <Inner>{children}</Inner>
            </base.wrapper>
        );

        return Wrapper;
    };

    it('ДМ бачить перемикач, aria-pressed слідує за станом, перемикач лишається ввімкненим', () => {
        render(<BattleSettingsButton />, {
            wrapper: stateful(true),
        });

        open();

        const btn = () =>
            screen.getByRole('button', {
                name: /Вигляд гравця|Режим гравця|гравця/i,
            });

        expect(btn().getAttribute('aria-pressed')).toBe('false');

        fireEvent.click(btn());

        expect(btn().getAttribute('aria-pressed')).toBe('true');
        expect(window.sessionStorage.getItem('player-view:b-top')).toBe('on');
    });

    it('прапорець у sessionStorage переживає повторне монтування', () => {
        window.sessionStorage.setItem('player-view:b-top', 'on');

        render(<BattleSettingsButton />, {
            wrapper: stateful(true),
        });

        open();

        expect(
            screen
                .getByRole('button', { name: /гравця/i })
                .getAttribute('aria-pressed')
        ).toBe('true');
    });

    it('гравець не бачить перемикача', () => {
        render(<BattleSettingsButton />, {
            wrapper: stateful(false),
        });

        open();

        expect(screen.queryByRole('button', { name: /гравця/i })).toBeNull();
    });
});

describe('RoundBadge', () => {
    afterEach(cleanup);

    it('DM gets the next-turn button that calls nextTurn', () => {
        const scene = fakeScene({ isDM: true });

        render(<RoundBadge />, { wrapper: scene.wrapper });

        const button = screen.getByRole('button', { name: /Завершити хід/ });

        const name = scene.value.turn.current?.basicInfo.name ?? '';

        expect(name).not.toBe('');
        expect(button.getAttribute('aria-label')).toBe(
            `Завершити хід ${name} і передати хід наступному`
        );
        expect(button.title).toBe(button.getAttribute('aria-label'));
        expect(button.textContent).toBe('Наступний хідДалі');

        fireEvent.click(button);

        expect(scene.value.actions.nextTurn.mutate).toHaveBeenCalledWith({});
    });

    it('player has no next-turn button', () => {
        render(<RoundBadge />, { wrapper: fakeScene().wrapper });

        expect(screen.queryByRole('button')).toBeNull();
    });

    it('read-only DM (player view) has no next-turn button', () => {
        render(<RoundBadge />, {
            wrapper: fakeScene({ isDM: true, playerView: true }).wrapper,
        });

        expect(screen.queryByRole('button')).toBeNull();
    });
});
