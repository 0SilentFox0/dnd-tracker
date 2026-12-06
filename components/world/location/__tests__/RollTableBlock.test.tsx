// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RollTableBlock } from '../inside/RollTableBlock';

describe('RollTableBlock', () => {
    afterEach(cleanup);

    it('adds a table', () => {
        const onChange = vi.fn();

        render(<RollTableBlock tables={[]} onChange={onChange} />);
        fireEvent.click(screen.getByRole('button', { name: /add/i }));

        expect(onChange.mock.calls[0][0]).toMatchObject([
            { title: '', rows: [] },
        ]);
    });

    it('parses one row per line and rolls a visible result', () => {
        const onChange = vi.fn();

        const table = { id: 't', title: 'Loot', rows: ['gold'] };

        render(<RollTableBlock tables={[table]} onChange={onChange} />);
        fireEvent.change(screen.getByLabelText(/rows/i), {
            target: { value: 'gold\n\nsword' },
        });

        expect(onChange).toHaveBeenCalledWith([
            { ...table, rows: ['gold', 'sword'] },
        ]);

        fireEvent.click(screen.getByRole('button', { name: /roll$/i }));

        expect(document.querySelector('p[aria-live]')?.textContent).toBe('gold');
    });

    it('re-seeds the textarea when rows change from outside', () => {
        const table = { id: 't', title: 'Loot', rows: ['gold'] };

        const { rerender } = render(
            <RollTableBlock tables={[table]} onChange={vi.fn()} />
        );

        rerender(
            <RollTableBlock
                tables={[{ ...table, rows: ['gem', 'ring'] }]}
                onChange={vi.fn()}
            />
        );

        expect((screen.getByLabelText(/rows/i) as HTMLTextAreaElement).value).toBe(
            'gem\nring'
        );
    });
});
