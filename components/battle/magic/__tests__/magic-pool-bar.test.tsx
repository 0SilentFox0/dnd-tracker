// @vitest-environment happy-dom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { MagicPoolBar } from '@/components/battle/magic/MagicPoolBar';

afterEach(cleanup);

const pips = () => document.querySelectorAll('i.rounded-full');

describe('MagicPoolBar', () => {
    it('shows a pip per point and marks the spent ones', () => {
        render(
            <MagicPoolBar
                current={3}
                max={5}
                name="Mana"
                colour="#4f81bd"
                view="pips"
            />
        );

        expect(screen.getByRole('meter').textContent).toBe('Mana: 3/5');
        expect(pips()).toHaveLength(5);
        expect(document.querySelectorAll('[data-used]')).toHaveLength(2);
    });

    it('turns into a bar above 20 points', () => {
        render(
            <MagicPoolBar
                current={27}
                max={27}
                name="Mana"
                colour="#4f81bd"
                view="pips"
            />
        );

        expect(pips()).toHaveLength(0);
        expect(document.querySelector('[data-bar]')).not.toBeNull();
    });

    it('survives an empty maximum', () => {
        render(
            <MagicPoolBar
                current={0}
                max={0}
                name="Mana"
                colour="#4f81bd"
                view="bar"
            />
        );

        expect(
            document.querySelector<HTMLElement>('[data-bar] i')!.style.width
        ).toBe('0%');
    });
});
