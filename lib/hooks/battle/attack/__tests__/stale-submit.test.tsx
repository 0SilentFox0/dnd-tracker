// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { useAttackSubmit } from '@/lib/hooks/battle/attack/useAttackSubmit';
import { useSpellCastSubmit } from '@/lib/hooks/battle/spells/useSpellCastSubmit';
import {
    type AttackFlowState,
    initialAttackFlow,
    initialSpellFlow,
    type SpellFlowState,
} from '@/lib/utils/battle/flows';

afterEach(cleanup);

/** Two requests whose answers the test gives by hand */
const deferredRequests = (mock: unknown) => {
    const rejects: ((e: Error) => void)[] = [];

    vi.mocked(mock as () => Promise<unknown>).mockImplementation(
        () => new Promise((_, reject) => rejects.push(reject))
    );

    return rejects;
};

describe('an answer of an old submit', () => {
    it('does not fail the attack sent from a reopened wizard', async () => {
        const scene = fakeScene();

        const rejects = deferredRequests(scene.mutateAsync);

        const dispatch = vi.fn();

        const sending: AttackFlowState = {
            ...initialAttackFlow,
            step: 'submitting',
            attackId: 'rapier',
            targetIds: ['gob'],
            strikes: [{ targetId: 'gob', d20: 12, damage: [3] }],
        };

        const hook = renderHook(
            (state: AttackFlowState) =>
                useAttackSubmit({
                    attacker: scene.me,
                    attack: null,
                    flow: { state, dispatch },
                }),
            { initialProps: sending, wrapper: scene.wrapper }
        );

        hook.rerender(initialAttackFlow);
        hook.rerender(sending);
        expect(rejects).toHaveLength(2);

        await act(async () => rejects[0](new Error('old')));
        expect(dispatch).not.toHaveBeenCalled();

        await act(async () => rejects[1](new Error('new')));
        expect(dispatch).toHaveBeenCalledWith({ type: 'FAIL', error: 'new' });
    });

    it('does not fail the cast sent from a reopened book', async () => {
        const scene = fakeScene();

        const rejects = deferredRequests(scene.castSpell);

        const dispatch = vi.fn();

        const sending: SpellFlowState = {
            ...initialSpellFlow,
            step: 'submitting',
            spellId: 'ray',
        };

        const hook = renderHook(
            (state: SpellFlowState) =>
                useSpellCastSubmit({
                    caster: scene.me,
                    selected: null,
                    flow: { state, dispatch },
                    cast: { free: false, finishLong: false },
                }),
            { initialProps: sending, wrapper: scene.wrapper }
        );

        hook.rerender(initialSpellFlow);
        hook.rerender(sending);
        expect(rejects).toHaveLength(2);

        await act(async () => rejects[0](new Error('old')));
        expect(dispatch).not.toHaveBeenCalled();

        await act(async () => rejects[1](new Error('new')));
        expect(dispatch).toHaveBeenCalledWith({ type: 'FAIL', error: 'new' });
    });
});
