// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ActionGrid } from '@/components/battle/turn/ActionGrid';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { MoraleLabel } from '@/systems/morale/ui/battle/MoraleLabel';

enableRealIntl();

const turn = (skipped: boolean, gateResult?: 'extra' | 'skip' | 'none') =>
    ({
        phase: 'acting',
        gateResult,
        status: { actionUsed: false, bonusAvailable: true, skipped },
        strikeAndReturn: { available: false, run: vi.fn() },
        actions: {
            endTurn: vi.fn(),
            afterAction: vi.fn(),
            stay: vi.fn(),
        },
    }) as never;

const props = {
    pending: false,
    available: { magic: true, bonus: true },
    actions: { attack: vi.fn(), magic: vi.fn(), bonus: vi.fn() },
};

describe('ActionGrid', () => {
    afterEach(cleanup);

    it('the hotkey sits in the corner of a tile, the label keeps the whole width', () => {
        render(<ActionGrid turn={turn(false)} {...props} />);

        const tile = screen.getByRole('button', { name: /Атака/ });

        expect(tile.classList).toContain('relative');
        expect(tile.querySelector('kbd')?.classList).toContain('absolute');
    });

    it('після паніки дії недоступні, лишається лише «Завершити хід»', () => {
        render(<ActionGrid turn={turn(true)} {...props} />);

        for (const name of [/Атака/, /Магія/, /Бонус/])
            expect(
                (screen.getByRole('button', { name }) as HTMLButtonElement)
                    .disabled
            ).toBe(true);
        expect(
            (
                screen.getByRole('button', {
                    name: 'Завершити хід',
                }) as HTMLButtonElement
            ).disabled
        ).toBe(false);
    });

    it('після дії «Магія» лишається доступною, якщо є заклинання за бонусну дію', () => {
        const used = (bonusSpellReady: boolean) =>
            ({
                ...(turn(false) as object),
                status: {
                    actionUsed: true,
                    bonusAvailable: true,
                    skipped: false,
                    bonusSpellReady,
                },
            }) as never;

        render(<ActionGrid turn={used(true)} {...props} />);
        expect(
            (screen.getByRole('button', { name: /Магія/ }) as HTMLButtonElement)
                .disabled
        ).toBe(false);
        cleanup();

        render(<ActionGrid turn={used(false)} {...props} />);
        expect(
            (screen.getByRole('button', { name: /Магія/ }) as HTMLButtonElement)
                .disabled
        ).toBe(true);
    });

    it("плитка моралі з'являється лише з результатом і називає його", () => {
        render(
            <ActionGrid
                turn={turn(false, 'extra')}
                gateLabel={<MoraleLabel outcome="extra" />}
                {...props}
            />
        );

        expect(
            (
                screen.getByRole('button', {
                    name: 'Бойовий дух',
                }) as HTMLButtonElement
            ).disabled
        ).toBe(true);
        expect(screen.getByRole('button', { name: /^Атака$/ })).toBeTruthy();
        cleanup();

        render(
            <ActionGrid
                turn={turn(true, 'skip')}
                gateLabel={<MoraleLabel outcome="skip" />}
                {...props}
            />
        );
        expect(screen.getByRole('button', { name: 'Паніка' })).toBeTruthy();
        cleanup();

        render(
            <ActionGrid
                turn={turn(false, 'none')}
                gateLabel={<MoraleLabel outcome="none" />}
                {...props}
            />
        );
        expect(screen.getByRole('button', { name: 'Мораль' })).toBeTruthy();
        cleanup();

        render(<ActionGrid turn={turn(false)} {...props} />);
        expect(
            screen.queryByRole('button', { name: /Мораль|Паніка|Бойовий/ })
        ).toBeNull();
    });

    it('«Повернутися» видно лише коли повернення доступне й він викликає дію', () => {
        const run = vi.fn();

        const t = (available: boolean) =>
            ({
                ...(turn(false) as object),
                strikeAndReturn: { available, run },
            }) as never;

        render(<ActionGrid turn={t(false)} {...props} />);
        expect(
            screen.queryByRole('button', { name: 'Повернутися' })
        ).toBeNull();
        cleanup();

        render(<ActionGrid turn={t(true)} {...props} />);
        fireEvent.click(screen.getByRole('button', { name: 'Повернутися' }));
        expect(run).toHaveBeenCalled();
    });

    it('a free ability keeps its tile after the action, without one it is off', () => {
        const spent = {
            ...(turn(false) as object),
            status: {
                actionUsed: true,
                bonusAvailable: false,
                skipped: false,
            },
        } as never;

        const off = (free: boolean, name: RegExp) => {
            render(
                <ActionGrid
                    turn={spent}
                    pending={false}
                    available={{
                        magic: false,
                        bonus: true,
                        ability: true,
                        freeAbility: free,
                        freeBonus: free,
                    }}
                    actions={{ ...props.actions, ability: vi.fn() }}
                />
            );

            const disabled = (
                screen.getByRole('button', { name }) as HTMLButtonElement
            ).disabled;

            cleanup();

            return disabled;
        };

        for (const name of [/Вміння/, /Бонус/]) {
            expect(off(true, name)).toBe(false);
            expect(off(false, name)).toBe(true);
        }
    });
});
