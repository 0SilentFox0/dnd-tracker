// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { UnitPageSkeleton } from '../UnitPageSkeleton';

afterEach(cleanup);

it('mirrors the unit page: stats, abilities, facts, sections, profile', () => {
    const { container } = render(<UnitPageSkeleton />);

    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(container.querySelectorAll('[data-slot="skeleton-unit-stat"]')).toHaveLength(3);
    expect(container.querySelectorAll('[data-slot="skeleton-unit-ability"]')).toHaveLength(6);
    expect(container.querySelectorAll('[data-slot="skeleton-unit-fact"]')).toHaveLength(6);
    expect(container.querySelectorAll('[data-slot="skeleton-unit-section"]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-slot="skeleton-unit-profile"]')).toHaveLength(1);
});
