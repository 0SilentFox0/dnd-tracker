// @vitest-environment happy-dom
import { memo, useEffect } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { BattleSceneContexts } from '@/lib/hooks/battle/scene/BattleSceneContexts';
import {
    useBattleScene,
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneIntents,
} from '@/lib/hooks/battle/scene/useBattleScene';
import type { BattleSceneValue } from '@/lib/hooks/battle/types';

const renders = { data: 0, actions: 0, intents: 0, full: 0 };

const Data = memo(function Data() {
    useBattleSceneData();
    useEffect(() => {
        renders.data++;
    });

    return null;
});

const Actions = memo(function Actions() {
    useBattleSceneActions();
    useEffect(() => {
        renders.actions++;
    });

    return null;
});

const Intents = memo(function Intents() {
    useBattleSceneIntents();
    useEffect(() => {
        renders.intents++;
    });

    return null;
});

const Full = memo(function Full() {
    useBattleScene();
    useEffect(() => {
        renders.full++;
    });

    return null;
});

const battle = { id: 'b' };

const data = {
    campaignId: 'c',
    battleId: 'b',
    battle,
    viewer: {},
    turn: {},
    roster: {},
    awaiting: null,
    effects: new Map(),
    dmControl: {},
    select: () => {},
    clickParticipant: () => {},
    readBattle: () => undefined,
};

const INTENT = {};

const attack = { mutate: () => {}, mutateAsync: () => {}, isPending: false };

function scene(
    over: Partial<{
        selectedId: string | null;
        intentAttack: unknown;
        pending: boolean;
    }> = {}
) {
    return {
        ...data,
        selectedId: over.selectedId ?? null,
        intents: { attack: over.intentAttack ?? null, spellBook: null },
        actions: { attack: { ...attack, isPending: over.pending ?? false } },
        anyPending: over.pending ?? false,
    } as unknown as BattleSceneValue;
}

function tree(value: BattleSceneValue) {
    return (
        <BattleSceneContexts value={value}>
            <Data />
            <Actions />
            <Intents />
            <Full />
        </BattleSceneContexts>
    );
}

describe('BattleSceneContexts slices', () => {
    afterEach(cleanup);

    it('rerenders only the slice whose fields changed', () => {
        const { rerender } = render(tree(scene()));

        const reset = () =>
            Object.keys(renders).forEach(
                (k) => ((renders as Record<string, number>)[k] = 0)
            );

        reset();

        act(() => rerender(tree(scene({ selectedId: 'x' }))));
        expect(renders).toEqual({ data: 0, actions: 0, intents: 0, full: 1 });

        reset();

        act(() =>
            rerender(tree(scene({ selectedId: 'x', intentAttack: INTENT })))
        );
        expect(renders).toEqual({ data: 0, actions: 0, intents: 1, full: 1 });

        reset();

        act(() =>
            rerender(
                tree(
                    scene({
                        selectedId: 'x',
                        intentAttack: INTENT,
                        pending: true,
                    })
                )
            )
        );
        expect(renders).toEqual({ data: 0, actions: 1, intents: 0, full: 1 });
    });
});
