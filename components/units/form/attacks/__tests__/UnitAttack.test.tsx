// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { UnitAttack } from '@/components/units/form/attacks/UnitAttack';
import { AttackType } from '@/lib/constants/battle';
import type { UnitAttack as UnitAttackValue } from '@/types/content/units';

vi.mock(
    '@/components/ui/select-field',
    () => import('@/components/ui/__tests__/select-field-mock')
);

afterEach(cleanup);

const base: UnitAttackValue = {
    name: 'Claw',
    attackBonus: 5,
    damageType: 'slashing',
    damageDice: '1d6',
};

const setup = (patch: Partial<UnitAttackValue> = {}, index = 0) => {
    const attack = { ...base, ...patch };

    const onChange = vi.fn();

    const onRemove = vi.fn();

    const { container } = render(
        <UnitAttack
            attack={attack}
            index={index}
            onChange={onChange}
            onRemove={onRemove}
            modifiers
        />
    );

    return { attack, onChange, onRemove, container };
};

const field = (key: string) =>
    screen.getByLabelText<HTMLInputElement>(`units.attacks.${key}`);

const share = (number: number) =>
    screen.getByLabelText<HTMLInputElement>(
        `units.attacks.targetN {"number":${number}}`
    );

const type = (el: HTMLElement, value: string) =>
    fireEvent.change(el, { target: { value } });

describe('UnitAttack', () => {
    it('keeps the order of its fields and numbers them by index', () => {
        const { container } = setup({ targetType: 'aoe', maxTargets: 2 }, 3);

        expect(
            [...container.querySelectorAll('[id^="attack-"]')]
                .map((el) => el.id)
                .filter((id) => !id.includes('-trait-'))
        ).toEqual([
            'attack-name-3',
            'attack-type-3',
            'attack-damage-dice-3',
            'attack-damage-type-3',
            'attack-range-3',
            'attack-properties-3',
            'attack-target-type-3',
            'attack-bonus-3',
            'attack-guaranteed-3',
            'attack-max-targets-3',
            'attack-damage-dist-3-0',
            'attack-damage-dist-3-1',
        ]);
        expect(
            screen.getByText('units.attacks.heading {"number":4}')
        ).toBeTruthy();
    });

    it.each([
        ['name', 'name', 'Bite'],
        ['dice', 'damageDice', '2d8+3'],
        ['range', 'range', '30 ft'],
        ['properties', 'properties', 'reach'],
        ['damageType', 'damageType', 'fire'],
    ])('%s writes %s', (label, key, value) => {
        const { attack, onChange } = setup();

        type(field(label), value);
        expect(onChange).toHaveBeenLastCalledWith({ ...attack, [key]: value });
    });

    it.each([
        [undefined, undefined, AttackType.MELEE],
        [undefined, '5 ft', AttackType.MELEE],
        [undefined, '5\u0444\u0442', AttackType.MELEE],
        [undefined, '15 ft', AttackType.RANGED],
        [undefined, '80/320', AttackType.RANGED],
        [AttackType.MELEE, '80/320', AttackType.MELEE],
        [AttackType.RANGED, '5 ft', AttackType.RANGED],
    ])('kind %s with range %s reads as %s', (kind, range, shown) => {
        setup({ type: kind, range });
        expect(field('kind').value).toBe(shown);
    });

    it('writes the kind and the target', () => {
        const { attack, onChange } = setup();

        type(field('kind'), AttackType.RANGED);
        expect(onChange).toHaveBeenLastCalledWith({
            ...attack,
            type: AttackType.RANGED,
        });

        expect(field('target').value).toBe('target');
        type(field('target'), 'aoe');
        expect(onChange).toHaveBeenLastCalledWith({
            ...attack,
            targetType: 'aoe',
        });
    });

    it('falls back to bludgeoning without a damage type', () => {
        setup({ damageType: '' });
        expect(field('damageType').value).toBe('bludgeoning');
    });

    it('reads the numbers, an empty bonus is 0 and empty guaranteed damage is unset', () => {
        const { attack, onChange } = setup({ guaranteedDamage: 4 });

        type(field('bonus'), '7');
        expect(onChange).toHaveBeenLastCalledWith({
            ...attack,
            attackBonus: 7,
        });
        type(field('bonus'), '');
        expect(onChange).toHaveBeenLastCalledWith({
            ...attack,
            attackBonus: 0,
        });
        type(field('guaranteed'), '-3');
        expect(onChange).toHaveBeenLastCalledWith({
            ...attack,
            guaranteedDamage: 0,
        });
        type(field('guaranteed'), '');
        expect(onChange).toHaveBeenLastCalledWith({
            ...attack,
            guaranteedDamage: undefined,
        });
    });

    it('hides targets and shares for a single target', () => {
        setup({ maxTargets: 2, damageDistribution: [50, 50] });
        expect(screen.queryByLabelText('units.attacks.maxTargets')).toBeNull();
        expect(screen.queryByText('units.attacks.distribution')).toBeNull();
    });

    it('clamps the number of targets to 1-20', () => {
        const { attack, onChange } = setup({ targetType: 'aoe' });

        expect(field('maxTargets').value).toBe('3');
        type(field('maxTargets'), '50');
        expect(onChange).toHaveBeenLastCalledWith({
            ...attack,
            maxTargets: 20,
        });
        type(field('maxTargets'), '');
        expect(onChange).toHaveBeenLastCalledWith({ ...attack, maxTargets: 1 });
    });

    it('splits the damage evenly until a share is written', () => {
        const { attack, onChange } = setup({ targetType: 'aoe' });

        expect([1, 2, 3].map((n) => share(n).value)).toEqual([
            '33',
            '33',
            '33',
        ]);
        type(share(2), '150');
        expect(onChange).toHaveBeenLastCalledWith({
            ...attack,
            damageDistribution: [33, 100, 33],
        });
        type(share(2), '');
        expect(onChange).toHaveBeenLastCalledWith({
            ...attack,
            damageDistribution: [33, 0, 33],
        });
    });

    it.each([
        [2, [70], [70, 20]],
        [2, [60, 30, 10], [60, 20]],
    ])(
        'a share of %s targets fits the stored list %j to the count',
        (maxTargets, damageDistribution, expected) => {
            const { attack, onChange } = setup({
                targetType: 'aoe',
                maxTargets,
                damageDistribution,
            });

            type(share(2), '20');
            expect(onChange).toHaveBeenLastCalledWith({
                ...attack,
                damageDistribution: expected,
            });
        }
    );

    it('passes weapon traits and removal through', () => {
        const { attack, onChange, onRemove } = setup();

        fireEvent.click(
            screen.getByRole('checkbox', {
                name: 'gameTerms.weaponTraits.traits.versatile',
            })
        );
        expect(onChange).toHaveBeenLastCalledWith({
            ...attack,
            traits: ['versatile'],
        });
        fireEvent.click(
            screen.getByRole('button', { name: 'common.actions.delete' })
        );
        expect(onRemove).toHaveBeenCalledOnce();
    });
});
