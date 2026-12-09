// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { AiSettingsSkeleton } from '../AiSettingsSkeleton';

afterEach(cleanup);

it('mirrors the AI settings panels', () => {
    const { container } = render(<AiSettingsSkeleton />);

    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(container.querySelectorAll('[data-slot="skeleton-ai-panel"]')).toHaveLength(3);
});
