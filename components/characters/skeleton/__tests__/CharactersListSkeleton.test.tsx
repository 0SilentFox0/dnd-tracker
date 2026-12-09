// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { CharactersListSkeleton } from '../CharactersListSkeleton';

afterEach(cleanup);

it('mirrors the characters list: header and cards', () => {
    const { container } = render(<CharactersListSkeleton />);

    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(container.querySelectorAll('[data-slot="skeleton-page-header"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="skeleton-character-card"]')).toHaveLength(6);
});
