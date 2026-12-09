// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { DeckEditorSkeleton } from '../DeckEditorSkeleton';
import { ShowStageSkeleton } from '../ShowStageSkeleton';

afterEach(cleanup);

it('stage fills the viewport with one stage block', () => {
    const { container } = render(<ShowStageSkeleton />);

    expect(container.querySelectorAll('[data-slot="skeleton-show-stage"]')).toHaveLength(1);
});

it('deck editor shows a slide grid inside a form page', () => {
    const { container } = render(<DeckEditorSkeleton />);

    expect(container.querySelectorAll('.hud-form-page')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="skeleton-slide"]')).toHaveLength(6);
});
