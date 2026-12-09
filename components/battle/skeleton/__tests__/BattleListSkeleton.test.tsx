// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { BattleListSkeleton } from '../BattleListSkeleton';

afterEach(cleanup);

it('mirrors the battle list: header and card grid', () => {
    const { container } = render(<BattleListSkeleton />);

    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(container.querySelectorAll('[data-slot="skeleton-page-header"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="skeleton-battle-card"]')).toHaveLength(6);
});
