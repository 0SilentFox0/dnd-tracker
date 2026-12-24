// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ActionGrid } from '@/components/battle/turn/ActionGrid';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

const turn = (status: object) =>
    ({
        phase: 'acting',
        status: {
            actionUsed: false,
            bonusAvailable: true,
            skipped: false,
            ...status,
        },
        strikeAndReturn: { available: false, run: vi.fn() },
        actions: { endTurn: vi.fn() },
    }) as never;

const props = () => ({
    pending: false,
    available: { magic: true, bonus: true },
    actions: { attack: vi.fn(), magic: vi.fn(), bonus: vi.fn() },
});

describe('ActionGrid groups', () => {
    afterEach(cleanup);

    it('shows tiles without group headers or sub-captions', () => {
        render(<ActionGrid turn={turn({})} {...props()} />);

        expect(screen.queryByText('Бонусна дія')).toBeNull();
        expect(screen.queryByText('доступна')).toBeNull();
        expect(screen.queryByText('Удар зброєю')).toBeNull();
        expect(screen.getByRole('button', { name: /^Бонус$/ })).toBeTruthy();
    });

    it('disables the bonus tile once the bonus action is spent', () => {
        render(
            <ActionGrid turn={turn({ bonusAvailable: false })} {...props()} />
        );

        expect(
            screen
                .getByRole('button', { name: /^Бонус$/ })
                .hasAttribute('disabled')
        ).toBe(true);
    });

    it('numbers tiles in order and keeps tiles 1:1', () => {
        render(<ActionGrid turn={turn({})} {...props()} />);

        expect(screen.getAllByRole('button')).toHaveLength(4);
        expect(screen.getByRole('button', { name: /^Атака$/ })).toBeTruthy();
        expect(document.querySelectorAll('kbd')).toHaveLength(3);
        expect(document.querySelector('kbd')?.textContent).toBe('1');
    });

    it('digit hotkey runs the tile when enabled', () => {
        const p = props();

        render(
            <ActionGrid
                turn={turn({})}
                hotkeys={{ enabled: true, close: vi.fn() }}
                {...p}
            />
        );

        fireEvent.keyDown(document.body, { key: '2' });

        expect(p.actions.magic).toHaveBeenCalledTimes(1);
    });

    describe('every tile at once', () => {
        const all = (over: { status?: object; pending?: boolean } = {}) => {
            const run = vi.fn();

            render(
                <ActionGrid
                    turn={
                        {
                            ...(turn(over.status ?? {}) as object),
                            gateResult: 'none',
                            strikeAndReturn: { available: true, run },
                        } as never
                    }
                    channelLabel="Канал"
                    gateLabel="Брама"
                    pending={over.pending ?? false}
                    available={{
                        channel: true,
                        magic: true,
                        bonus: true,
                        ability: true,
                        core: true,
                        gear: true,
                        endTurn: false,
                    }}
                    actions={{
                        ...props().actions,
                        channel: vi.fn(),
                        ability: vi.fn(),
                        core: vi.fn(),
                        gear: vi.fn(),
                    }}
                />
            );

            return { run, tiles: screen.getAllByRole('button') };
        };

        const usedOf = (tiles: HTMLElement[]) =>
            tiles.map((tile) => (tile as HTMLButtonElement).disabled);

        it('keeps the order, the gate result takes no digit', () => {
            const { tiles } = all();

            expect(tiles).toHaveLength(9);
            expect(tiles[2]).toHaveTextContent('Канал');
            expect(tiles[5]).toHaveTextContent('Брама');
            expect(
                tiles.map((tile) => tile.querySelector('kbd')?.textContent)
            ).toEqual(['1', '2', '3', '4', '5', undefined, '6', '7', '8']);
            expect(usedOf(tiles)).toEqual(tiles.map((_, i) => i === 5));
        });

        it('the spent action, the skipped turn and a pending request block their tiles', () => {
            const spent = usedOf(all({ status: { actionUsed: true } }).tiles);

            cleanup();

            const skipped = usedOf(all({ status: { skipped: true } }).tiles);

            cleanup();

            const pending = usedOf(all({ pending: true }).tiles);

            const [open, off] = [false, true];

            expect(spent).toEqual([
                off,
                off,
                off,
                off,
                open,
                off,
                open,
                open,
                open,
            ]);
            expect(skipped).toEqual([...Array(8).fill(off), open]);
            expect(pending).toEqual(Array(9).fill(off));
        });
    });
});
