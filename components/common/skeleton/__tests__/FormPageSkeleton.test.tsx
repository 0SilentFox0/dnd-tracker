// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { FormPageSkeleton } from '../FormPageSkeleton';

afterEach(cleanup);

const count = (c: HTMLElement, slot: string) =>
    c.querySelectorAll(`[data-slot="${slot}"]`).length;

it('rail layout: tab rail, panel fields, preview aside', () => {
    const { container } = render(<FormPageSkeleton tabs={{ count: 6 }} chrome={{ back: true, side: true }} />);

    expect(container.querySelector('[role="status"]')?.getAttribute('aria-busy')).toBe('true');
    expect(count(container, 'hud-tabs-list')).toBe(1);
    expect(count(container, 'skeleton-form-tab')).toBe(6);
    expect(count(container, 'skeleton-form-field')).toBe(12);
    expect(container.querySelectorAll('aside.hud-form-side')).toHaveLength(1);
});

it('tabs layout without side: no aside, no rail', () => {
    const { container } = render(<FormPageSkeleton tabs={{ count: 4, layout: 'tabs' }} chrome={{ lead: true }} />);

    expect(count(container, 'hud-tabs-list')).toBe(0);
    expect(count(container, 'skeleton-form-tab')).toBe(4);
    expect(container.querySelectorAll('aside')).toHaveLength(0);
    expect(container.querySelectorAll('.hud-form-lead')).toHaveLength(1);
});

it('narrow width drops the wide grid', () => {
    const { container } = render(<FormPageSkeleton width="narrow" tabs={{ layout: 'tabs' }} />);

    expect(container.querySelectorAll('.hud-form-wide')).toHaveLength(0);
});
