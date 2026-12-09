// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { MapEditorSkeleton } from '../MapEditorSkeleton';

afterEach(cleanup);

it('mirrors the map editor: toolbar and canvas', () => {
    const { container } = render(<MapEditorSkeleton />);

    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(container.querySelectorAll('[data-slot="skeleton-map-toolbar"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="skeleton-map-canvas"]')).toHaveLength(1);
});
