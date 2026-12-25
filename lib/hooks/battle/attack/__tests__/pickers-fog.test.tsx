// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import {
    DARK_MAP,
    type FogCase,
    fogScene,
    SEEN_CASES,
} from '@/lib/hooks/battle/__tests__/fog-scene';
import { useAbilityPicker } from '@/lib/hooks/battle/attack/useAbilityPicker';
import { useAttackWizard } from '@/lib/hooks/battle/attack/useAttackWizard';
import {
    useCoreActions,
    useReadiedAttack,
} from '@/lib/hooks/battle/attack/useCoreActions';
import { useQuickAttack } from '@/lib/hooks/battle/attack/useQuickAttack';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    IN_FOG,
    OUT_OF_SIGHT,
} from '@/lib/utils/battle/validation/unseen-place';
import type { LogLine } from '@/types/text';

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

const ids = (list: { basicInfo: { id: string } }[]) =>
    list.map((p) => p.basicInfo.id);

const attackOf = (given: FogCase) => {
    const { me, wrapper } = fogScene(given);

    const { result } = renderHook(
        () => {
            const wizard = useAttackWizard(me);

            return { wizard, quick: useQuickAttack(wizard, me, true) };
        },
        { wrapper }
    );

    act(() => {
        result.current.wizard.actions.open();
        result.current.quick.begin();
    });

    return result.current;
};

const abilityOf = (given: FogCase) => {
    const { me, foe, wrapper, bonusAction } = fogScene(given);

    const { result } = renderHook(
        () =>
            useAbilityPicker(me, 'bonusAction', {
                onOpenChange: () => undefined,
                onDone: () => undefined,
            }),
        { wrapper }
    );

    act(() => result.current.pick(strike));
    act(() => result.current.aiming.choose('gob'));

    return { unseen: result.current.aiming.unseenPlace(foe), bonusAction };
};

const coreOf = (given: FogCase) => {
    const { me, wrapper } = fogScene(given);

    const { result } = renderHook(
        () => ({ core: useCoreActions(me), readied: useReadiedAttack(me) }),
        { wrapper }
    );

    return {
        readied: ids(result.current.readied.targets),
        grapple: ids(result.current.core.targetsFor('grapple')),
        offered: result.current.core.items.find((i) => i.key === 'grapple')?.ok,
    };
};

const HIDDEN_CASES: [string, FogCase, LogLine][] = [
    ['the fog', {}, IN_FOG],
    ['the dark', { fog: 'off', map: DARK_MAP }, OUT_OF_SIGHT],
];

describe.each(HIDDEN_CASES)('an enemy in %s', (_name, given, reason) => {
    it('cannot be taken in the attack list, the reason is shown', () => {
        const { wizard, quick } = attackOf(given);

        expect(ids(wizard.view.targets)).toEqual(['gob']);
        expect(wizard.view.unreachable.get('gob')).toEqual(reason);
        expect(quick.view.targets).toEqual([]);
    });

    it('is skipped by "all enemies"', () => {
        const { me, wrapper } = fogScene(given);

        const { result } = renderHook(() => useAttackWizard(me), { wrapper });

        act(() => result.current.actions.open());
        act(() => result.current.actions.selectAllEnemies());

        expect(result.current.state.targetIds).toEqual([]);
    });

    it('cannot be picked for an ability', () => {
        const { unseen, bonusAction } = abilityOf(given);

        expect(unseen).toEqual(reason);
        expect(bonusAction).not.toHaveBeenCalled();
    });

    it('is not offered by a core action or a readied attack', () => {
        expect(coreOf(given)).toEqual({ readied: [], grapple: [], offered: false });
    });
});

describe.each(SEEN_CASES)('the pickers offer the enemy: %s', (_name, given) => {
    it('attack', () => {
        const { wizard, quick } = attackOf(given);

        expect(wizard.view.unreachable.has('gob')).toBe(false);
        expect(ids(quick.view.targets)).toEqual(['gob']);
    });

    it('ability', () => {
        const { unseen, bonusAction } = abilityOf(given);

        expect(unseen).toBeNull();
        expect(bonusAction).toHaveBeenCalled();
    });

    it('core action and readied attack', () => {
        expect(coreOf(given)).toEqual({
            readied: ['gob'],
            grapple: ['gob'],
            offered: true,
        });
    });
});
