// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { SpellsListSkeleton } from '../SpellsListSkeleton';

afterEach(cleanup);

it('mirrors the spells list: header, rail, a group with level blocks of cards', () => {
    const { container } = render(<SpellsListSkeleton />);

    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(container.querySelectorAll('[data-slot="skeleton-rail-row"]')).toHaveLength(8);
    expect(container.querySelectorAll('[data-slot="skeleton-spell-group"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="skeleton-spell-level"]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-slot="skeleton-spell-card"]')).toHaveLength(4);
});
