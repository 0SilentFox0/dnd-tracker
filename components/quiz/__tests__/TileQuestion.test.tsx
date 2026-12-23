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

    it('shows the more tile only with a handler', () => {
        const onMore = vi.fn();

        render(
            <TileQuestion
                tiles={tiles}
                value={null}
                onPick={vi.fn()}
                labels={{ empty: 'none', more: 'More' }}
                onMore={onMore}
            />
        );
        fireEvent.click(screen.getByRole('button', { name: /More/ }));
        expect(onMore).toHaveBeenCalled();
    });
});
