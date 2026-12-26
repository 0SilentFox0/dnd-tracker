// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { useConditionTestPanel } from '@/systems/wfrp/hooks/useConditionTestPanel';
import { withConditionRule } from '@/systems/wfrp/rules/conditions/condition-rules';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { withWfrpState } from '@/systems/wfrp/rules/state';

const setup = (rule?: Parameters<typeof withConditionRule>[2]) => {
    const scene = fakeScene({ system: 'wfrp' });

    scene.battle.rules = { ...WFRP_RULES, edition: { preset: 'canon5e' } };

    const [hero] = ruleSystemOf(scene.battle.rules).conditions!.apply(
        [withWfrpState(scene.me, { fortune: 2 })],
        'me',
        { key: 'stunned', levels: 1, round: 1, sourceName: 'dm' }
    ).participants;

    const { result } = renderHook(
        () =>
            useConditionTestPanel(
                rule ? withConditionRule(hero!, 'stunned', rule) : hero!
            ),
        { wrapper: scene.wrapper }
    );

    return result.current;
};

describe('useConditionTestPanel', () => {
    it('offers the test and Fortune on an open condition', () => {
        expect(setup()?.items).toMatchObject([
            { key: 'stunned', testable: true, fortune: true },
        ]);
    });

    it('offers neither on a locked condition, as the server refuses both', () => {
        expect(setup({ lock: true })).toBeNull();
    });
});
