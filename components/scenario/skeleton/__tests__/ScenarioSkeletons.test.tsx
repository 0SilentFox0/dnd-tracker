// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { ScenarioIndexSkeleton } from '../ScenarioIndexSkeleton';
import { ScenarioPageSkeleton } from '../ScenarioPageSkeleton';

afterEach(cleanup);

const count = (c: HTMLElement, slot: string) =>
    c.querySelectorAll(`[data-slot="${slot}"]`).length;

it('index mirrors the book index: tools and numbered rows', () => {
    const { container } = render(<ScenarioIndexSkeleton />);

    expect(container.querySelectorAll('.sb-index .sb-tools')).toHaveLength(1);
    expect(count(container, 'skeleton-scenario-row')).toBe(6);
});

it('page mirrors the desk: bar, scenes zone, reader panel, context zone', () => {
    const { container } = render(<ScenarioPageSkeleton />);

    expect(container.querySelectorAll('.sb-bar')).toHaveLength(1);
    expect(container.querySelectorAll('.sd-zone')).toHaveLength(2);
    expect(container.querySelectorAll('.sd-center')).toHaveLength(1);
    expect(count(container, 'skeleton-scenario-toc')).toBe(4);
    expect(count(container, 'skeleton-scenario-section')).toBe(3);
    expect(count(container, 'skeleton-scenario-context')).toBe(2);
});
