// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { CharacterSheetSkeleton } from '../CharacterSheetSkeleton';

afterEach(cleanup);

it('mirrors the sheet: top bar, portrait, vitals, abilities, tabs, panels', () => {
    const { container } = render(<CharacterSheetSkeleton />);

    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(container.querySelectorAll('[data-slot="skeleton-sheet-topbar"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="skeleton-sheet-portrait"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="skeleton-sheet-vitals"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="skeleton-sheet-abilities"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="skeleton-sheet-tabs"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="skeleton-sheet-panel"]')).toHaveLength(2);
});
