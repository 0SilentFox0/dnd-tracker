// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { StrikeRoll } from '../StrikeRoll';

import type { StrikeDice } from '@/lib/utils/battle/checks/strike-dice';

const PLAIN: StrikeDice = { die: 20, second: false, damage: [6] };

const open = (dice: StrikeDice | null) => {
    const onRoll = vi.fn();

    const view = render(
        <StrikeRoll
            target="Orc"
            dice={dice}
            disabled={false}
            onRoll={onRoll}
        />
    );

    return { onRoll, view };
};

const grids = () => screen.queryAllByRole('button', { name: '17' });

const submit = () =>
    screen.getByRole('button', {
        name: 'battle.checkRoll.submit',
    }) as HTMLButtonElement;

const damage = (value: string) =>
    fireEvent.change(screen.getByRole('textbox'), { target: { value } });

afterEach(cleanup);

describe('StrikeRoll', () => {
    it('sends the attack die and the damage', () => {
        const { onRoll } = open(PLAIN);

        fireEvent.click(grids()[0]!);
        damage('4');
        fireEvent.click(submit());

        expect(onRoll).toHaveBeenCalledWith({
            manualRoll: 17,
            damageRolls: [4],
        });
    });

    it('asks for a second die with advantage or disadvantage', () => {
        const { onRoll } = open({ ...PLAIN, second: true });

        fireEvent.click(grids()[0]!);
        damage('4');

        expect(submit().disabled).toBe(true);

        fireEvent.click(screen.getAllByRole('button', { name: '3' })[1]!);
        fireEvent.click(submit());

        expect(onRoll).toHaveBeenCalledWith({
            manualRoll: 17,
            roll: { advantage: 3, disadvantage: 3 },
            damageRolls: [4],
        });
    });

    it('sends no damage for a strike without dice', () => {
        const { onRoll } = open({ ...PLAIN, damage: [] });

        fireEvent.click(grids()[0]!);
        fireEvent.click(submit());

        expect(onRoll).toHaveBeenCalledWith({ manualRoll: 17 });
    });

    it.each(['', '0', '-', '-0'])(
        'does not send with the damage input %j',
        (value) => {
            const { onRoll } = open(PLAIN);

            fireEvent.click(grids()[0]!);
            damage(value);

            expect(submit().disabled).toBe(true);

            fireEvent.click(submit());

            expect(onRoll).not.toHaveBeenCalled();
        }
    );

    it('drops the sign of a negative damage: a die has none', () => {
        const { onRoll } = open(PLAIN);

        fireEvent.click(grids()[0]!);
        damage('-3');
        fireEvent.click(submit());

        expect(onRoll).toHaveBeenCalledWith({
            manualRoll: 17,
            damageRolls: [3],
        });
    });

    it('does not send without the attack die', () => {
        open(PLAIN);
        damage('4');

        expect(submit().disabled).toBe(true);
    });

    it('offers no inputs where only the server can roll', () => {
        open(null);

        expect(screen.queryByRole('button')).toBeNull();
        expect(screen.queryByRole('textbox')).toBeNull();
    });
});
