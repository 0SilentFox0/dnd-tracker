// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TileQuestion } from '@/components/quiz/TileQuestion';

afterEach(cleanup);

const tiles = [
    { id: 'a', label: 'Human' },
    { id: 'b', label: 'Elf' },
];

describe('TileQuestion', () => {
    it('marks the picked tile checked', () => {
        render(
            <TileQuestion
                tiles={tiles}
                value="b"
                onPick={vi.fn()}
                labels={{ empty: 'none' }}
            />
        );
        expect(screen.getByRole('radio', { name: /Elf/ })).toHaveAttribute(
            'aria-checked',
            'true'
        );
        expect(screen.getByRole('radio', { name: /Human/ })).toHaveAttribute(
            'aria-checked',
            'false'
        );
    });

    it('picks on click and Enter', () => {
        const onPick = vi.fn();

        render(
            <TileQuestion
                tiles={tiles}
                value={null}
                onPick={onPick}
                labels={{ empty: 'none' }}
            />
        );
        fireEvent.click(screen.getByRole('radio', { name: /Human/ }));
        fireEvent.keyDown(screen.getByRole('radio', { name: /Elf/ }), {
            key: 'Enter',
        });
        expect(onPick.mock.calls).toEqual([['a'], ['b']]);
    });

    it('moves with arrow keys', () => {
        const onPick = vi.fn();

        render(
            <TileQuestion
                tiles={tiles}
                value="a"
                onPick={onPick}
                labels={{ empty: 'none' }}
            />
        );
        fireEvent.keyDown(screen.getByRole('radio', { name: /Human/ }), {
            key: 'ArrowRight',
        });
        expect(onPick).toHaveBeenCalledWith('b');
    });

    it('renders the empty label without tiles', () => {
        render(
            <TileQuestion
                tiles={[]}
                value={null}
                onPick={vi.fn()}
                labels={{ empty: 'Nothing here' }}
            />
        );
        expect(screen.getByText('Nothing here')).toBeInTheDocument();
        expect(screen.queryByRole('radio')).toBeNull();
    });

    it('arrows step over disabled tiles', () => {
        const onPick = vi.fn();

        render(
            <TileQuestion
                tiles={['a', 'b', 'c'].map((id) => ({
                    id,
                    label: id.toUpperCase(),
                    disabled: id !== 'c',
                }))}
                value={null}
                onPick={onPick}
                labels={{ empty: 'none' }}
            />
        );

        const [a, , c] = screen.getAllByRole('radio');

        expect([a, c].map((el) => el.tabIndex)).toEqual([-1, 0]);

        fireEvent.keyDown(c, { key: 'ArrowRight' });
        expect(onPick).not.toHaveBeenCalled();

        fireEvent.keyDown(a, { key: 'ArrowRight' });
        expect(onPick).toHaveBeenCalledWith('c');
    });

    describe('with several pages', () => {
        const many = Array.from({ length: 10 }, (_, i) => ({
            id: `t${i}`,
            label: `Tile ${i}`,
        }));

        const ui = (value: string | null) => (
            <TileQuestion
                tiles={many}
                value={value}
                onPick={vi.fn()}
                labels={{ empty: 'none', more: 'More' }}
            />
        );

        const tile = (name: string) => screen.queryByRole('radio', { name });

        const more = () =>
            fireEvent.click(screen.getByRole('button', { name: /More/ }));

        it('opens on the page that holds the value', () => {
            render(ui('t8'));

            expect(tile('Tile 8')).toBeChecked();
            expect(tile('Tile 0')).toBeNull();
        });

        it('keeps the page chosen by hand until the value changes', () => {
            const { rerender } = render(ui('t8'));

            more();
            rerender(ui('t8'));
            expect(tile('Tile 0')).not.toBeNull();

            rerender(ui('t9'));
            expect(tile('Tile 9')).toBeChecked();

            rerender(ui('t1'));
            expect(tile('Tile 1')).toBeChecked();
        });
    });
});
