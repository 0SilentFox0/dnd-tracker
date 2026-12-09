// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { MusicListSkeleton } from '../MusicListSkeleton';

afterEach(cleanup);

it('mirrors the track library: header and track tiles', () => {
    const { container } = render(<MusicListSkeleton />);

    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(container.querySelectorAll('[data-slot="skeleton-track"]')).toHaveLength(8);
});
