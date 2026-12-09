// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { AcquaintancesSkeleton } from '../AcquaintancesSkeleton';

afterEach(cleanup);

it('mirrors the acquaintances grid', () => {
    const { container } = render(<AcquaintancesSkeleton />);

    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(container.querySelectorAll('[data-slot="skeleton-acquaintance-card"]')).toHaveLength(6);
});
