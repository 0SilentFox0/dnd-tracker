// @vitest-environment happy-dom
import { memo, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { BattleSceneContexts } from '@/lib/hooks/battle/scene/context/BattleSceneContexts';
import {
    useBattleSceneActions,
    useBattleSceneChrome,
    useBattleSceneData,
    useBattleSceneIntents,
    useBattleSceneStatus,
} from '@/lib/hooks/battle/scene/context/useBattleScene';
import type {
    BattleSceneActionsSlice,
    BattleSceneStatusSlice,
} from '@/lib/hooks/battle/scene/context/useBattleSceneSlices';
import { useBattleLogHistory } from '@/lib/hooks/battle/scene/sync/useBattleLogHistory';
import type { BattleSceneValue } from '@/lib/hooks/battle/types';
import type { BattleAction } from '@/types/battle/actions';

const renders = {
    data: 0,
    actions: 0,
    status: 0,
    intents: 0,
    chrome: 0,
};

const seen: {
    actions: BattleSceneActionsSlice[];
    status: BattleSceneStatusSlice[];
} = { actions: [], status: [] };

const Data = memo(function Data() {
    useBattleSceneData();
    useEffect(() => {
        renders.data++;
    });

    return null;
});

const Actions = memo(function Actions() {
    const slice = useBattleSceneActions();

    seen.actions.push(slice);
    useEffect(() => {
        renders.actions++;
    });

    return null;
});

const Status = memo(function Status() {
    const slice = useBattleSceneStatus();

    seen.status.push(slice);
    useEffect(() => {
        renders.status++;
    });

    return null;
});

const Chrome = memo(function Chrome() {
    useBattleSceneChrome();
    useEffect(() => {
        renders.chrome++;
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
    openParticipant: () => {},
    readBattle: () => undefined,
};

const INTENT = {};

const PLAYER_VIEW = { available: false, enabled: false, toggle: () => {} };

const LOG_HISTORY = { canLoadEarlier: false, isLoading: false };

const showToast = () => {};

const showResult = () => {};

const showLog = () => {};

const closeLog = () => {};

const setOpen = () => {};

const dismiss = () => {};

const attack = {
    mutate: () => {},
    mutateAsync: () => {},
    isPending: false,
    data: undefined,
    error: null,
    variables: undefined,
};

function scene(
    over: Partial<{
        selectedId: string | null;
        intentAttack: unknown;
        pending: boolean;
        toast: string | null;
        attackFields: Record<string, unknown>;
        systemFields: Record<string, unknown>;
    }> = {}
) {
    return {
        ...data,
        selectedId: over.selectedId ?? null,
        intents: { attack: over.intentAttack ?? null, spellBook: null },
        actions: {
            attack: {
                ...attack,
                ...over.attackFields,
                isPending: over.pending ?? false,
            },
            system: { ...attack, ...over.systemFields },
        },
        toast: { message: over.toast ?? null, show: showToast, dismiss },
        result: { fx: null, show: showResult },
        log: { open: false, focus: null, show: showLog, close: closeLog },
        dialogs: {
            awaitingDm: { open: false, setOpen },
            resultScreen: { open: false, setOpen },
        },
        connection: 'connected',
        playerView: PLAYER_VIEW,
        logHistory: LOG_HISTORY,
        anyPending: over.pending ?? false,
    } as unknown as BattleSceneValue;
}

function tree(value: BattleSceneValue) {
    return (
        <BattleSceneContexts value={value}>
            <Data />
            <Actions />
            <Status />
            <Intents />
            <Chrome />
        </BattleSceneContexts>
    );
}

function resetRenders() {
    Object.keys(renders).forEach(
        (k) => ((renders as Record<string, number>)[k] = 0)
    );
}

describe('BattleSceneContexts slices', () => {
    afterEach(cleanup);

    it('rerenders only the slice whose fields changed', () => {
        const { rerender } = render(tree(scene()));

        const reset = resetRenders;

        reset();

        act(() => rerender(tree(scene({ selectedId: 'x' }))));
        expect(renders).toEqual({
            data: 0,
            actions: 0,
            status: 0,
            intents: 0,
            chrome: 1,
        });

        reset();

        act(() =>
            rerender(tree(scene({ selectedId: 'x', intentAttack: INTENT })))
        );
        expect(renders).toEqual({
            data: 0,
            actions: 0,
            status: 0,
            intents: 1,
            chrome: 0,
        });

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
        expect(renders).toEqual({
            data: 0,
            actions: 0,
            status: 1,
            intents: 0,
            chrome: 0,
        });
    });

    it('toast changes rerender only the chrome slice', () => {
        const { rerender } = render(tree(scene()));

        resetRenders();

        act(() => rerender(tree(scene({ toast: 'hi' }))));
        expect(renders).toEqual({
            data: 0,
            actions: 0,
            status: 0,
            intents: 0,
            chrome: 1,
        });

        resetRenders();

        act(() => rerender(tree(scene({ toast: 'hi', intentAttack: INTENT }))));
        expect(renders.chrome).toBe(0);
        expect(renders.intents).toBe(1);
    });

    it('a provider render with the real log history leaves the chrome slice alone', () => {
        const client = new QueryClient();

        const log = [{ actionIndex: 31 }] as BattleAction[];

        function Page({ intentAttack }: { intentAttack: unknown }) {
            const logHistory = useBattleLogHistory('c', 'b', log);

            return tree({ ...scene({ intentAttack }), logHistory });
        }

        const page = (intentAttack: unknown) => (
            <QueryClientProvider client={client}>
                <Page intentAttack={intentAttack} />
            </QueryClientProvider>
        );

        const { rerender } = render(page(null));

        resetRenders();
        act(() => rerender(page(INTENT)));

        expect(renders.intents).toBe(1);
        expect(renders.chrome).toBe(0);
    });

    it.each([
        ['result object', {}],
        ['data', { data: { ok: 1 } }],
        ['error', { error: new Error('boom'), isError: true }],
        ['variables', { variables: { id: 'x' } }],
    ])('a changed mutation %s keeps the launchers', (_k, attackFields) => {
        const { rerender } = render(tree(scene()));

        const before = seen.actions.at(-1);

        resetRenders();
        act(() => rerender(tree(scene({ pending: true, attackFields }))));
        act(() => rerender(tree(scene({ attackFields }))));

        expect(renders.actions).toBe(0);
        expect(seen.actions.at(-1)).toBe(before);
        expect(before?.actions.attack).toEqual({
            mutate: attack.mutate,
            mutateAsync: attack.mutateAsync,
        });
    });

    it('names the pending and the failed operations', () => {
        const { rerender } = render(tree(scene({ pending: true })));

        expect(seen.status.at(-1)).toMatchObject({
            anyPending: true,
            pending: new Set(['attack']),
            failed: new Set(),
        });

        act(() =>
            rerender(tree(scene({ attackFields: { isError: true } })))
        );
        expect(seen.status.at(-1)).toMatchObject({
            anyPending: false,
            pending: new Set(),
            failed: new Set(['attack']),
        });

        resetRenders();
        act(() =>
            rerender(
                tree(scene({ toast: 'x', attackFields: { isError: true } }))
            )
        );
        expect(renders.status).toBe(0);
    });

    it('names the module action in flight without touching the launchers', () => {
        const { rerender } = render(tree(scene()));

        const launchers = seen.actions.at(-1);

        const variables = { action: 'crit-choice' };

        expect(seen.status.at(-1)?.systemAction).toBeNull();

        act(() =>
            rerender(
                tree(scene({ systemFields: { isPending: true, variables } }))
            )
        );
        expect(seen.status.at(-1)?.systemAction).toBe('crit-choice');
        expect(seen.actions.at(-1)).toBe(launchers);

        act(() => rerender(tree(scene({ systemFields: { variables } }))));
        expect(seen.status.at(-1)?.systemAction).toBeNull();
    });
});
