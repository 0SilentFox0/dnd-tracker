// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { JournalSkeleton } from '../JournalSkeleton';

afterEach(cleanup);

it('mirrors the journal: header, chips, list aside and details', () => {
    const { container } = render(<JournalSkeleton />);

    expect(container.querySelectorAll('[data-slot="skeleton-page-header"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="skeleton-journal-group"]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-slot="skeleton-journal-details"]')).toHaveLength(1);
});
