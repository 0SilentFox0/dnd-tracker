// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LevelBookmarks } from '../LevelBookmarks';

vi.mock('@/components/hud', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/components/hud')>()),
    spellLevelMetal: () => '',
}));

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
