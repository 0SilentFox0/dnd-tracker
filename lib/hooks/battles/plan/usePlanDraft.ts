import { useCallback, useMemo, useState } from 'react';

import type { PlanEvent, PlanTrigger } from '@/types/battle-plan';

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
    dirty: boolean;
    reset: () => void;
}

export function usePlanDraft(initial: PlanTrigger[]): PlanDraft {
    const [triggers, setTriggers] = useState(initial);

    const baseline = useMemo(() => JSON.stringify(initial), [initial]);

    const add = useCallback(
        (kind: PlanEvent['type']) =>
            setTriggers((list) => [...list, newPlanTrigger(kind)]),
        []
    );

    const update = useCallback(
        (id: string, patch: Partial<PlanTrigger>) =>
            setTriggers((list) =>
                list.map((t) => (t.id === id ? { ...t, ...patch } : t))
            ),
        []
    );

    const remove = useCallback(
        (id: string) => setTriggers((list) => list.filter((t) => t.id !== id)),
        []
    );

    const move = useCallback((id: string, dir: -1 | 1) => {
        setTriggers((list) => {
            const from = list.findIndex((t) => t.id === id);

            const to = from + dir;

            if (from < 0 || to < 0 || to >= list.length) return list;

            const next = [...list];

            [next[from], next[to]] = [next[to], next[from]];

            return next;
        });
    }, []);

    const reset = useCallback(() => setTriggers(initial), [initial]);

    return {
        triggers,
        set: { add, update, remove, move },
        dirty: JSON.stringify(triggers) !== baseline,
        reset,
    };
}
