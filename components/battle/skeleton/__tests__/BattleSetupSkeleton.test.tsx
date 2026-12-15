// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { BattleSetupSkeleton } from '../BattleSetupSkeleton';

import { BATTLE_SETUP_PAGE_CLASS } from '@/components/battle/setup/form/battle-form-tabs';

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

it('shares the page wrapper classes with the form', () => {
    const { container } = render(<BattleSetupSkeleton />);

    const page = container.querySelector('.hud-form-page');

    BATTLE_SETUP_PAGE_CLASS.split(' ').forEach((cls) =>
        expect(page?.classList.contains(cls)).toBe(true)
    );
});

it('keeps tabs at fixed width instead of stretching', () => {
    const { container } = render(<BattleSetupSkeleton />);

    const tab = container.querySelector('[data-slot="skeleton-form-tab"]');

    expect(tab?.className).not.toContain('xl:w-full');
});
