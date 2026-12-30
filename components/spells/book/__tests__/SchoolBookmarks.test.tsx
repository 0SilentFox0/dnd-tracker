// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SchoolBookmarks } from '../SchoolBookmarks';

afterEach(cleanup);

const setup = (narrow: boolean) => {
    const onPick = vi.fn();

    render(
        <SchoolBookmarks
            schools={[{ name: 'Evocation', color: '#c33' }]}
            active="Evocation"
            countOf={() => 3}
            onPick={onPick}
            narrow={narrow}
        />
    );

    return onPick;
};

describe('SchoolBookmarks', () => {
    it('names the schools where there is room', () => {
        const onPick = setup(false);

        expect(screen.getByText('Evocation')).toBeTruthy();
        fireEvent.click(screen.getAllByRole('button')[0]);
        expect(onPick).toHaveBeenCalledWith('__all');
    });

    it('keeps the count and the accessible name on a narrow book', () => {
        setup(true);

        expect(screen.queryByText('Evocation')).toBeNull();
        expect(
            screen
                .getByRole('button', { name: 'Evocation 3' })
                .getAttribute('aria-current')
        ).toBe('true');
    });
});
