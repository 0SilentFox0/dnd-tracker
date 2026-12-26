import { EXPIRE_SKEW_MS } from './answer';
import { forbidden, type ResolvedDeps, stale } from './deps';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { textRef } from '@/lib/i18n/translate/text-ref';
import type { CounterWindowBody } from '@/lib/schemas/battle/battles';
import type { SpellRequestData } from '@/lib/schemas/battle/battles';
import type { AttackBody } from '@/lib/server/battles/mutations/attack/attack-input';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import type { CritResume } from '@/lib/utils/battle/crit-choice/types';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import type { ReactionPending } from '@/lib/utils/battle/reaction/pending';
import type {
    ChosenReaction,
    ReactionAnswer,
} from '@/lib/utils/battle/reaction/types';
import {
    actorEvent,
    BattleAccessError,
    BattleRuleError,
    systemEvent,
} from '@/lib/utils/battle/store';
import type { NewBattleEvent } from '@/lib/utils/battle/store/types';

const withAnswers = (
    pending: ReactionPending,
    answers: (reactorId: string) => ReactionAnswer | undefined
): ReactionPending => ({
    shown: {
        ...pending.shown,
        offers: pending.shown.offers.map((o) => ({
            ...o,
            answer: o.answer ?? answers(o.reactorId),
        })),
    },
    hidden: pending.hidden,
});

async function replay(
    deps: ResolvedDeps,
    ctx: BattleMutationContext,
    pending: ReactionPending,
    events: NewBattleEvent[]
): Promise<MutationResult> {
    const { hidden, shown } = pending;

    const chosen: ChosenReaction[] = shown.offers.flatMap((o) =>
        o.answer && o.answer !== 'pass'
            ? [{ reactorId: o.reactorId, ...o.answer }]
            : []
    );

    const resume: CritResume = {
        seed: hidden.seed,
        choices: hidden.critResume?.choices ?? {},
        riderChoices: hidden.critResume?.riderChoices,
        negateChoices: hidden.critResume?.negateChoices,
        reactionChoices: { ...hidden.reactionChoices, [hidden.key]: chosen },
        critAnswered: !!hidden.critResume,
    };

    const requester: BattleMutationContext = {
        ...ctx,
        userId: hidden.userId,
        isDM: hidden.isDM,
    };

    const serverRolls = hidden.serverRolls;

    try {
        const replayed =
            hidden.action === 'attack'
                ? await deps.attackRunner(
                      requester,
                      hidden.request as AttackBody,
                      resume,
                      { serverRolls }
                  )
                : await deps.spellRunner({ serverRolls })(
                      requester,
                      hidden.request as SpellRequestData,
                      resume
                  );

        return {
            ...replayed,
            events: [...events, ...replayed.events],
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
            participants: ctx.participants,
            pending: ctx.pending,
            events: [
                ...events,
                systemEvent(
                    ctx.scene.round,
                    textRef('battleLog.reaction.replayFailed')
                ),
            ],
            scene: { pendingChoice: null },
        };
    }
}

export function reactionWindow(
    deps: ResolvedDeps,
    ctx: BattleMutationContext,
    pending: ReactionPending,
    body: CounterWindowBody
): Promise<MutationResult> | MutationResult {
    if (body.action === 'closeAll') {
        if (!ctx.isDM) throw new BattleAccessError(403, API_ERRORS.DM_ONLY);

        return replay(
            deps,
            ctx,
            withAnswers(pending, () => 'pass'),
            []
        );
    }

    if (body.action === 'expire') {
        const wait = Date.parse(pending.shown.deadline) - deps.now();

        if (wait > EXPIRE_SKEW_MS)
            throw new BattleRuleError(
                'action_rejected',
                API_ERRORS.COUNTER_WINDOW_OPEN,
                { retryAfterMs: wait }
            );

        return replay(
            deps,
            ctx,
            withAnswers(pending, () => 'pass'),
            [
                systemEvent(
                    ctx.scene.round,
                    textRef('battleLog.reaction.expired')
                ),
            ]
        );
    }

    if (body.action !== 'pass' && body.action !== 'reaction') throw stale();

    const offer = pending.shown.offers.find(
        (o) => o.reactorId === body.reactorId
    );

    const reactor = findParticipant(ctx.participants, body.reactorId);

    if (!offer || offer.answer !== undefined || !reactor) throw stale();

    const controls = reactor.basicInfo.controlledBy === ctx.userId;

    let answer: ReactionAnswer;

    const events: NewBattleEvent[] = [];

    if (body.action === 'pass') {
        if (!ctx.isDM && !controls) throw forbidden();

        answer = 'pass';

        if (!offer.dm)
            events.push(
                actorEvent(
                    ctx.scene.round,
                    reactor,
                    textRef('battleLog.reaction.passed', {
                        name: reactor.basicInfo.name,
                    })
                )
            );
    } else {
        if (offer.dm ? !ctx.isDM : !controls) throw forbidden();

        const option = offer.options.find((o) => o.id === body.optionId);

        if (!option) throw stale();

        if (
            body.slotLevel !== undefined &&
            !option.slotLevels.includes(body.slotLevel)
        )
            throw new BattleRuleError(
                'action_rejected',
                API_ERRORS.SLOT_MISSING
            );

        answer = {
            optionId: option.id,
            ...(body.slotLevel !== undefined && { slotLevel: body.slotLevel }),
        };
    }

    const next = withAnswers(pending, (id) =>
        id === body.reactorId ? answer : undefined
    );

    if (next.shown.offers.every((o) => o.answer !== undefined))
        return replay(deps, ctx, next, events);

    return {
        participants: ctx.participants,
        pending: ctx.pending,
        events,
        scene: { pendingChoice: next },
    };
}
