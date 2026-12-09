// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { UnitsListSkeleton } from '../UnitsListSkeleton';

afterEach(cleanup);

it('mirrors the units list: header, rail, groups of cards', () => {
    const { container } = render(<UnitsListSkeleton />);

    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(container.querySelectorAll('[data-slot="skeleton-page-header"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="skeleton-rail-row"]')).toHaveLength(8);
    expect(container.querySelectorAll('[data-slot="skeleton-unit-group"]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-slot="skeleton-group-header"]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-slot="skeleton-unit-card"]')).toHaveLength(5);
});
