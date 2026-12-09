// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { SpellPageSkeleton } from '../SpellPageSkeleton';

afterEach(cleanup);

it('mirrors the spell page: stat columns, description, flow, known-by', () => {
    const { container } = render(<SpellPageSkeleton />);

    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(container.querySelectorAll('[data-slot="skeleton-spell-stat"]')).toHaveLength(4);
    expect(container.querySelectorAll('[data-slot="skeleton-spell-description"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="skeleton-spell-flow"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="skeleton-spell-known-by"]')).toHaveLength(1);
});
