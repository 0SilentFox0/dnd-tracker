import type { ResolvedDeps } from './deps';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import {
    allAnswered,
    counterDeadline,
    type CounterPending,
} from '@/lib/utils/battle/counter/pending';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import {
    actorEvent,
    BattleAccessError,
    BattleRuleError,
    systemEvent,
} from '@/lib/utils/battle/store';
import type { NewBattleEvent } from '@/lib/utils/battle/store/types';
import type { BattleParticipant } from '@/types/battle';

type Base = Pick<MutationResult, 'participants' | 'pending'> & {
    events: NewBattleEvent[];
    response?: Record<string, unknown>;
};

export const withPending = (
    base: MutationResult,
    pending: CounterPending
): MutationResult => ({
    ...base,
    scene: { ...base.scene, pendingChoice: pending },
});

export const passOpen = (pending: CounterPending): CounterPending => ({
    ...pending,
    shown: {
        ...pending.shown,
        offers: pending.shown.offers.map((o) => ({
            ...o,
            answer: o.answer ?? ('pass' as const),
        })),
    },
});

export const answered = (
    pending: CounterPending,
    reactorId: string,
    answer: 'pass' | 'failed',
    extra: Partial<CounterPending['shown']> = {}
): CounterPending => ({
    shown: {
        ...pending.shown,
        ...extra,
        offers: pending.shown.offers.map((o) =>
            o.reactorId === reactorId ? { ...o, answer } : o
        ),
    },
    hidden: pending.hidden,
});

export async function close(
    deps: ResolvedDeps,
    args: {
        ctx: BattleMutationContext;
        pending: CounterPending;
        base: Base;
        outcome: { countered: string } | { resolve: true };
    }
): Promise<MutationResult> {
    const { ctx, pending, base, outcome } = args;

    const { hidden } = pending;

    const requesterCtx: BattleMutationContext = {
        ...ctx,
        participants: base.participants,
        pending: base.pending,
        userId: hidden.userId,
        isDM: hidden.isDM,
    };

    const run = deps.spellRunner({
        serverRolls: hidden.serverRolls,
        skipCounter: true,
    });

    try {
        const replayed = await run(requesterCtx, hidden.request, undefined, {
            seed: hidden.seed,
            ...('countered' in outcome && { counteredBy: outcome.countered }),
        });

        return {
            ...replayed,
            events: [...base.events, ...replayed.events],
            response: { ...base.response, ...replayed.response },
            scene: {
                ...replayed.scene,
                pendingChoice: replayed.scene?.pendingChoice ?? null,
            },
        };
    } catch (err) {
        if (
            !(
                err instanceof BattleRuleError ||
                err instanceof BattleAccessError
            )
        )
            throw err;

        return {
            participants: base.participants,
            pending: base.pending,
            events: [
                ...base.events,
                systemEvent(
                    ctx.scene.round,
                    textRef('battleLog.counter.castFailed')
                ),
            ],
            response: base.response,
            scene: { pendingChoice: null },
        };
    }
}

export const closeResolve = (
    deps: ResolvedDeps,
    ctx: BattleMutationContext,
    pending: CounterPending,
    events: NewBattleEvent[] = []
) =>
    close(deps, {
        ctx,
        pending,
        base: { participants: ctx.participants, pending: ctx.pending, events },
        outcome: { resolve: true },
    });

export function settleAnswer(
    deps: ResolvedDeps,
    args: {
        ctx: BattleMutationContext;
        pending: CounterPending;
        reactor: BattleParticipant;
        base: Base;
        countered: boolean;
    }
): Promise<MutationResult> | MutationResult {
    const { ctx, pending, reactor, base, countered } = args;

    const { actorId } = pending.shown;

    if (countered)
        return close(deps, {
            ctx,
            pending,
            base: { ...base, response: { countered: true } },
            outcome: { countered: reactor.basicInfo.name },
        });

    const caster = findParticipant(ctx.participants, actorId);

    const next: CounterPending = {
        ...answered(pending, reactor.basicInfo.id, 'failed', {
            deadline: counterDeadline(deps.now()),
        }),
        hidden: {
            ...pending.hidden,
            attempts: pending.hidden.attempts + 1,
        },
    };

    const events = [
        ...base.events,
        actorEvent(
            ctx.scene.round,
            caster ?? reactor,
            textRef('battleLog.counter.saved', {
                caster: caster?.basicInfo.name ?? '',
                reactor: reactor.basicInfo.name,
            })
        ),
    ];

    if (allAnswered(next.shown))
        return close(deps, {
            ctx,
            pending: next,
            base: { ...base, events, response: { countered: false } },
            outcome: { resolve: true },
        });

    return withPending(
        { ...base, events, response: { countered: false } },
        next
    );
}
