// @vitest-environment happy-dom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { AttackType } from '@/lib/constants/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { useCheckRoll } from '@/lib/hooks/battle/turn/useCheckRoll';
import { mechanicAbilities } from '@/lib/utils/abilities/build/mechanics';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import type { PendingCheck } from '@/types/battle/checks';

const check: PendingCheck = {
    id: 'c1',
    ownerId: 'gob',
    abilityKey: 'skill:s1:a',
    effectIndex: 0,
    event: { type: 'turnStart', actorId: 'gob' },
    round: 1,
    depth: 0,
    dice: '1d10',
    bonus: 0,
    atLeast: 5,
};

const render = (status: 'active' | 'completed') => {
    const { wrapper, battle } = fakeScene({ status });

    for (const p of battle.initiativeOrder)
        p.battleData.pendingChecks = [check];

    return renderHook(() => useCheckRoll(), { wrapper }).result.current;
};

describe('useCheckRoll', () => {
    afterEach(cleanup);

    it('offers the own roll and names the others while the battle goes on', () => {
        const { mine, waitingFor } = render('active');

        expect(mine.length).toBeGreaterThan(0);
        expect(waitingFor.length).toBeGreaterThan(0);
    });

    it('names an unnamed ready mechanic by its label, never by its id', () => {
        const label = { message: 'rules.readyMechanics.counterBlow.name' };

        const { wrapper, battle } = fakeScene({ status: 'active' });

        const [first] = battle.initiativeOrder;

        first.battleData.pendingChecks = [
            {
                kind: 'strike',
                id: 's1',
                ownerId: first.basicInfo.id,
                abilityKey: 'mechanic:counter-blow:counterBlow',
                ability: {
                    key: 'mechanic:counter-blow:counterBlow',
                    name: 'counterBlow',
                    label,
                },
                targetId: 'x',
                attackKind: AttackType.MELEE,
                usesReaction: true,
                refundable: true,
                round: 1,
            },
        ];

        const { mine } = renderHook(() => useCheckRoll(), { wrapper }).result
            .current;

        expect(mine[0]?.abilityName).toEqual(label);
    });

    it('labels a check of an unnamed ready mechanic the same way', () => {
        const { wrapper, battle } = fakeScene({ status: 'active' });

        const [first] = battle.initiativeOrder;

        const [ability] = mechanicAbilities(
            {
                customMechanics: {
                    list: [READY_MECHANICS.counterBlow.build(DEFAULT_RULES)],
                },
            },
            'heroes'
        );

        first.battleData.resolvedAbilities = [ability];
        first.battleData.pendingChecks = [
            { ...check, ownerId: first.basicInfo.id, abilityKey: ability.key },
        ];

        const { mine } = renderHook(() => useCheckRoll(), { wrapper }).result
            .current;

        expect(mine[0]?.abilityName).toEqual({
            message: 'rules.readyMechanics.counterBlow.name',
        });
    });

    // a creature's hidden scale is not in a player's rules, so the window is titled by the ability
    it('falls back to the ability name for a scale the rules do not carry', () => {
        const { wrapper, battle } = fakeScene({ status: 'active' });

        const [first] = battle.initiativeOrder;

        first.battleData.resolvedAbilities = mechanicAbilities(
            {
                customMechanics: {
                    list: [READY_MECHANICS.counterBlow.build(DEFAULT_RULES)],
                },
            },
            'heroes'
        );
        first.battleData.pendingChecks = [
            {
                ...check,
                ownerId: first.basicInfo.id,
                abilityKey: first.battleData.resolvedAbilities[0].key,
                scale: 'rage',
            },
        ];

        const { mine } = renderHook(() => useCheckRoll(), { wrapper }).result
            .current;

        expect(mine[0]?.scale).toBeUndefined();
        expect(mine[0]?.abilityName).toEqual({
            message: 'rules.readyMechanics.counterBlow.name',
        });
    });

    it('shows nothing for a queue left in a finished battle', () => {
        const { mine, waitingFor } = render('completed');

        expect(mine).toEqual([]);
        expect(waitingFor).toEqual([]);
    });
});
