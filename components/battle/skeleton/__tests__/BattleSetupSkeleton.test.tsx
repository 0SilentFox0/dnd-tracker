// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { BattleSetupSkeleton } from '../BattleSetupSkeleton';

afterEach(cleanup);

const bones = (c: HTMLElement, slot: string) =>
    c.querySelectorAll(`[data-slot="${slot}"]`).length;

it('mirrors the setup form: four tabs, back link', () => {
    const { container } = render(<BattleSetupSkeleton />);

    expect(bones(container, 'skeleton-form-tab')).toBe(4);
    expect(container.querySelector('a[href="#"]')).not.toBeNull();
});

it('has one action less when editing', () => {
    const create = render(<BattleSetupSkeleton />).container.querySelectorAll('.h-9.w-28').length;

    cleanup();

    const edit = render(<BattleSetupSkeleton edit />).container.querySelectorAll('.h-9.w-28').length;

    expect(create - edit).toBe(1);
});
