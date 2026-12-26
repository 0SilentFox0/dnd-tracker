// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { useAbilityPicker } from '@/lib/hooks/battle/attack/useAbilityPicker';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';

afterEach(cleanup);

const strike = resolved({
    trigger: { event: 'bonusAction' },
    effects: [
        {
            kind: 'dealDamage',
            target: 'eventTarget',
            amount: { formula: '3' },
            damageType: 'fire',
        },
    ],
});

const heal = resolved({
    trigger: { event: 'bonusAction' },
    effects: [
        { kind: 'heal', target: 'eventTarget', amount: { formula: '3' } },
    ],
});

const candidatesFor = (ability: typeof strike) => {
    const { wrapper, gob } = fakeScene();

    const { result } = renderHook(
        () =>
            useAbilityPicker(gob, 'bonusAction', {
                onOpenChange: () => undefined,
                onDone: () => undefined,
            }),
        { wrapper }
    );

    act(() => result.current.pick(ability));

    return result.current.aiming.candidates.map((p) => p.basicInfo.id);
};

it('a DM monster in a normal battle targets heroes with harmful abilities and monsters with helpful ones', () => {
    expect(candidatesFor(strike)).toEqual(['me', 'ally']);
    expect(candidatesFor(heal)).toEqual(['gob']);
});

it('with the action spent only a free ability can be picked', () => {
    const surge = resolved({
        id: 'surge',
        trigger: { event: 'action' },
        effects: [
            {
                kind: 'grantAction',
                extraActions: 1,
                free: true,
                target: 'self',
            },
        ],
    });

    const smash = resolved({
        id: 'smash',
        trigger: { event: 'action' },
        effects: [
            {
                kind: 'heal',
                target: 'self',
                amount: { formula: '3' },
            },
        ],
    });

    const { wrapper, me } = fakeScene();

    const spent = {
        ...me,
        actionFlags: { ...me.actionFlags, hasUsedAction: true },
        battleData: { ...me.battleData, resolvedAbilities: [surge, smash] },
    };

    const { result } = renderHook(
        () =>
            useAbilityPicker(spent, 'action', {
                onOpenChange: () => undefined,
                onDone: () => undefined,
            }),
        { wrapper }
    );

    expect(
        result.current.abilities.map((o) => [o.ability.key, o.blocked])
    ).toEqual([
        [surge.key, false],
        [smash.key, true],
    ]);
});
