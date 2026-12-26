import { counterRequest, forbidden, type ResolvedDeps, stale } from './deps';
import {
    answered,
    closeResolve,
    passOpen,
    settleAnswer,
    withPending,
} from './resolve';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import {
    allAnswered,
    type CounterPending,
} from '@/lib/utils/battle/counter/pending';
import { lineText } from '@/lib/utils/battle/log/lines';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import {
    actorEvent,
    BattleAccessError,
    BattleRuleError,
    systemEvent,
} from '@/lib/utils/battle/store';
import { mulberry32 } from '@/lib/utils/common/rng';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

export const EXPIRE_SKEW_MS = 250;

interface AnswerArgs {
    ctx: BattleMutationContext;
    pending: CounterPending;
    reactor: BattleParticipant;
}

export function closeAll(
    deps: ResolvedDeps,
    ctx: BattleMutationContext,
    pending: CounterPending
) {
    if (!ctx.isDM) throw new BattleAccessError(403, API_ERRORS.DM_ONLY);

    return closeResolve(deps, ctx, pending);
}

export function expire(
    deps: ResolvedDeps,
    ctx: BattleMutationContext,
    pending: CounterPending
) {
    const wait = new Date(pending.shown.deadline).getTime() - deps.now();

    if (wait > EXPIRE_SKEW_MS)
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.COUNTER_WINDOW_OPEN,
            { retryAfterMs: wait }
        );

    return closeResolve(deps, ctx, passOpen(pending), [
        systemEvent(ctx.scene.round, textRef('battleLog.counter.expired')),
    ]);
}

export function answerFor(
    ctx: BattleMutationContext,
    pending: CounterPending,
    reactorId: string
) {
    const offer = pending.shown.offers.find((o) => o.reactorId === reactorId);

    const reactor = findParticipant(ctx.participants, reactorId);

    if (!offer || offer.answer !== undefined || !reactor) throw stale();

    return { offer, reactor };
}

export function passAnswer(
    deps: ResolvedDeps,
    args: AnswerArgs & { dmOffer: boolean; controls: boolean }
) {
    const { ctx, pending, reactor, dmOffer, controls } = args;

    if (!ctx.isDM && !controls) throw forbidden();

    const next = answered(pending, reactor.basicInfo.id, 'pass');

    const events = dmOffer
        ? []
        : [
              actorEvent(
                  ctx.scene.round,
                  reactor,
                  textRef('battleLog.counter.passed', {
                      name: reactor.basicInfo.name,
                  })
              ),
          ];

    return allAnswered(next.shown)
        ? closeResolve(deps, ctx, next, events)
        : withPending(
              {
                  participants: ctx.participants,
                  pending: ctx.pending,
                  events,
              },
              next
          );
}

export function reactAnswer(deps: ResolvedDeps, args: AnswerArgs) {
    const { ctx, pending, reactor } = args;

    const reaction = ruleSystemOf(ctx.meta.rules).magic.tested?.reaction;

    const { hidden } = pending;

    if (!reaction || !hidden.system) throw stale();

    const answer = reaction.answer({
        casterId: pending.shown.actorId,
        participants: ctx.participants,
        rules: ctx.meta.rules,
        map: ctx.meta.map,
        round: ctx.scene.round,
        reactorId: reactor.basicInfo.id,
        data: hidden.system,
        rng: mulberry32(hidden.seed + 1 + hidden.attempts),
    });

    return settleAnswer(deps, {
        ctx,
        pending,
        reactor,
        base: {
            participants: answer.participants,
            pending: ctx.pending,
            events: [
                actorEvent(
                    ctx.scene.round,
                    reactor,
                    lineText(answer.lines, ' | ')
                ),
            ],
        },
        countered: answer.cancelled,
    });
}

export async function castAnswer(
    deps: ResolvedDeps,
    args: AnswerArgs & { offer: CounterWindowOffer; slotLevel?: number }
) {
    const { ctx, pending, reactor, offer } = args;

    const { actorId } = pending.shown;

    const cast = await deps.spellRunner({
        critPause: false,
        skipCounter: true,
        serverRolls: true,
        serverTargets: true,
        rng: mulberry32(pending.hidden.seed + 1 + pending.hidden.attempts),
    })(
        ctx,
        counterRequest({
            offer,
            reactor,
            actorId,
            slotLevelChoice: args.slotLevel,
            rules: ctx.meta.rules,
        })
    );

    return settleAnswer(deps, {
        ctx,
        pending,
        reactor,
        base: {
            participants: cast.participants,
            pending: cast.pending,
            events: cast.events,
        },
        countered: !!(
            cast.response?.interruptedIds as string[] | undefined
        )?.includes(actorId),
    });
}

type CounterWindowOffer = CounterPending['shown']['offers'][number];
