import { useCallback, useMemo, useState } from 'react';

import { stableStringify } from '@/lib/utils/common/records/stable-stringify';
import type { PlanEvent, PlanTrigger } from '@/types/battle/plan';

const WHEN_DEFAULTS: {
    [K in PlanEvent['type']]: Extract<PlanEvent, { type: K }>;
} = {
    roundStart: { type: 'roundStart', round: 1 },
    roundEnd: { type: 'roundEnd', round: 1 },
    turnStart: { type: 'turnStart', participantId: '' },
    hpCrossBelow: { type: 'hpCrossBelow', who: 'any', percent: 50 },
    down: { type: 'down', who: 'any' },
    dead: { type: 'dead', who: 'any' },
    aliveAtMost: { type: 'aliveAtMost', side: 'enemy', count: 1 },
};

export const newPlanEvent = (kind: PlanEvent['type']): PlanEvent => ({
    ...WHEN_DEFAULTS[kind],
});

export function newPlanTrigger(kind: PlanEvent['type']): PlanTrigger {
    return {
        id: crypto.randomUUID(),
        label: '',
        mode: 'ask',
        repeat: false,
        enabled: true,
        when: newPlanEvent(kind),
        conditions: [],
        actions: [{ type: 'message', text: '', audience: 'dm' }],
    };
}

export interface PlanDraft {
    triggers: PlanTrigger[];
    set: {
        add: (kind: PlanEvent['type']) => void;
        update: (id: string, patch: Partial<PlanTrigger>) => void;
        remove: (id: string) => void;
        move: (id: string, dir: -1 | 1) => void;
    };
    /** the stored triggers the draft was made over */
    over: PlanTrigger[];
    dirty: boolean;
    serverChanged: boolean;
    reset: () => void;
    /** Gives the draft up for the stored plan, whichever arrived last */
    drop: () => void;
    submit: () => void;
    unsubmit: () => void;
    /** A save got through: the draft now stands on what it stored */
    landed: (stored: PlanTrigger[]) => void;
}

type SetTriggers = (
    next: PlanTrigger[] | ((list: PlanTrigger[]) => PlanTrigger[])
) => void;

function usePlanDraftEdits(setTriggers: SetTriggers): PlanDraft['set'] {
    const add = useCallback(
        (kind: PlanEvent['type']) =>
            setTriggers((list) => [...list, newPlanTrigger(kind)]),
        [setTriggers]
    );

    const update = useCallback(
        (id: string, patch: Partial<PlanTrigger>) =>
            setTriggers((list) =>
                list.map((t) => (t.id === id ? { ...t, ...patch } : t))
            ),
        [setTriggers]
    );

    const remove = useCallback(
        (id: string) => setTriggers((list) => list.filter((t) => t.id !== id)),
        [setTriggers]
    );

    const move = useCallback(
        (id: string, dir: -1 | 1) => {
            setTriggers((list) => {
                const from = list.findIndex((t) => t.id === id);

                const to = from + dir;

                if (from < 0 || to < 0 || to >= list.length) return list;

                const next = [...list];

                [next[from], next[to]] = [next[to], next[from]];

                return next;
            });
        },
        [setTriggers]
    );

    return { add, update, remove, move };
}

export function usePlanDraft(initial: PlanTrigger[]): PlanDraft {
    const [state, setState] = useState({
        triggers: initial,
        over: initial,
        seen: stableStringify(initial),
        stale: false,
        submitted: null as string | null,
        saved: null as string | null,
    });

    const baseline = useMemo(() => stableStringify(initial), [initial]);

    const { triggers } = state;

    const setTriggers = useCallback<SetTriggers>(
        (next) =>
            setState((s) => ({
                ...s,
                triggers: typeof next === 'function' ? next(s.triggers) : next,
                submitted: null,
            })),
        []
    );

    if (baseline !== state.seen) {
        const draftJson = stableStringify(state.triggers);

        // the server may normalize what was saved (uploaded urls, defaults), so adopt its version
        const adopt = draftJson === state.seen || draftJson === state.submitted;

        const ours = baseline === state.saved;

        setState({
            triggers: adopt ? initial : state.triggers,
            over: adopt || ours ? initial : state.over,
            seen: baseline,
            stale: !adopt && !ours && draftJson !== baseline,
            submitted: null,
            saved: null,
        });
    }

    const edits = usePlanDraftEdits(setTriggers);

    const reset = useCallback(
        () =>
            setState((s) => ({
                ...s,
                triggers: initial,
                over: initial,
                stale: false,
                submitted: null,
            })),
        [initial]
    );

    const drop = useCallback(
        () =>
            setState((s) => {
                const stored = JSON.parse(s.seen) as PlanTrigger[];

                return {
                    ...s,
                    triggers: stored,
                    over: stored,
                    stale: false,
                    submitted: null,
                };
            }),
        []
    );

    const submit = useCallback(
        () =>
            setState((s) => ({
                ...s,
                submitted: stableStringify(s.triggers),
            })),
        []
    );

    const unsubmit = useCallback(
        () => setState((s) => ({ ...s, submitted: null })),
        []
    );

    const landed = useCallback(
        (stored: PlanTrigger[]) =>
            setState((s) => {
                const json = stableStringify(stored);

                return {
                    ...s,
                    over: stored,
                    stale: s.stale && s.seen !== json,
                    submitted: null,
                    // the refetch of this save may still be on its way
                    saved: s.seen === json ? null : json,
                };
            }),
        []
    );

    const dirty = stableStringify(triggers) !== baseline;

    return {
        triggers,
        set: edits,
        over: state.over,
        dirty,
        serverChanged: state.stale && dirty,
        reset,
        drop,
        submit,
        unsubmit,
        landed,
    };
}
