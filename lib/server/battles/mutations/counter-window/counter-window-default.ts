import { createCounterWindowMutation } from './counter-window-mutation';
import type { CounterWindowDeps } from './deps';

import { serverAttackMutation } from '@/lib/server/battles/mutations/attack/attack-default';
import { serverSpellMutation } from '@/lib/server/battles/mutations/spell/spell-default';

export const serverCounterWindowMutation = (
    deps: Partial<CounterWindowDeps> = {}
) => {
    const mutate = createCounterWindowMutation({
        spell: (options) => serverSpellMutation(undefined, options),
        attack: (ctx, body, resume, replay) =>
            serverAttackMutation(undefined, replay)(ctx, body, resume),
        ...deps,
    });

    // Declared here so route-guards sees the replayed cast and attack behind this operation
    return (...args: Parameters<typeof mutate>) => mutate(...args);
};
