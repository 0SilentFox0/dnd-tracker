import {
    answerFor,
    castAnswer,
    closeAll,
    expire,
    passAnswer,
    reactAnswer,
} from './answer';
import {
    type CounterWindowDeps,
    forbidden,
    type ResolvedDeps,
    stale,
} from './deps';

import type { CounterWindowBody } from '@/lib/schemas/battle/battles';
import { reactionWindow } from '@/lib/server/battles/mutations/counter-window/reaction-window';
import { counterPendingOf } from '@/lib/utils/battle/counter/pending';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { reactionPendingOf } from '@/lib/utils/battle/reaction/pending';

export type { CounterWindowDeps } from './deps';

export function createCounterWindowMutation(deps: CounterWindowDeps) {
    const resolved: ResolvedDeps = {
        spellRunner: deps.spell,
        attackRunner: deps.attack,
        now: deps.now ?? Date.now,
    };

    return async (
        ctx: BattleMutationContext,
        body: CounterWindowBody
    ): Promise<MutationResult> => {
        const reaction = reactionPendingOf(ctx.scene.pendingChoice);

        if (reaction && reaction.shown.windowId === body.windowId)
            return reactionWindow(resolved, ctx, reaction, body);

        const pending = counterPendingOf(ctx.scene.pendingChoice);

        if (!pending || pending.shown.windowId !== body.windowId) throw stale();

        if (body.action === 'closeAll') return closeAll(resolved, ctx, pending);

        if (body.action === 'expire') return expire(resolved, ctx, pending);

        const { offer, reactor } = answerFor(ctx, pending, body.reactorId);

        const controls = reactor.basicInfo.controlledBy === ctx.userId;

        const answer = { ctx, pending, reactor };

        if (body.action === 'pass')
            return passAnswer(resolved, {
                ...answer,
                dmOffer: !!offer.dm,
                controls,
            });

        if (body.action === 'react' ? !offer.system : offer.system)
            throw stale();

        if (offer.dm ? !ctx.isDM : !controls) throw forbidden();

        if (body.action === 'react') return reactAnswer(resolved, answer);

        return castAnswer(resolved, {
            ...answer,
            offer,
            slotLevel: body.slotLevel,
        });
    };
}
