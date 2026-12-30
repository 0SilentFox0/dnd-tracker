// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LevelBookmarks } from '../LevelBookmarks';

describe('LevelBookmarks', () => {
    afterEach(cleanup);

    it('shows slot counters by default, an unlimited level with a sign', () => {
        render(
            <LevelBookmarks
                level={1}
                slotOf={(level) => (level === 3 ? Infinity : 2)}
                onLevel={vi.fn()}
            />
        );

        const names = screen
            .getAllByRole('button')
            .map((b) => [b.textContent, b.getAttribute('aria-label')].join());

        expect(names[1]).toContain('2');
        expect(names[3]).toContain('∞');
        expect(names.join()).not.toContain('Infinity');
        expect(names[3].match(/∞/g)).toHaveLength(2);
    });

    it('marks the open level and opens a clicked one', () => {
        const onLevel = vi.fn();

        render(
            <LevelBookmarks level={1} slotOf={() => 2} onLevel={onLevel} />
        );

        const buttons = screen.getAllByRole('button');

        expect(buttons[1].getAttribute('aria-current')).toBe('true');
        fireEvent.click(buttons[3]);
        expect(onLevel).toHaveBeenCalledWith(3);
    });

    it('hideSlots drops counters for magic systems', () => {
        render(
            <LevelBookmarks
                level={1}
                slotOf={() => Infinity}
                hideSlots
                onLevel={vi.fn()}
            />
        );
        expect(screen.queryByText('Infinity')).toBeNull();
        expect(screen.queryByText('∞')).toBeNull();
    });
});
