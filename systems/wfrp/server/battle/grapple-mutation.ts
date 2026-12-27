import { z } from 'zod';

import { value } from '../../rules/characteristics/derive';
import { MIN_DAMAGE } from '../../rules/combat/constants';
import {
    participantChars,
    participantStats,
} from '../../rules/combat/participant';
import { applyWfrpConditionTo } from '../../rules/conditions/apply';
import { conditionLevel } from '../../rules/conditions/levels';
import { reduceWfrpCondition } from '../../rules/conditions/reduce';
import {
    selfModes,
    selfSlMod,
    selfTestMod,
} from '../../rules/conditions/test-mod';
import { editionOf } from '../../rules/edition';
import { resolvePercentileTest } from '../../rules/percentile';
import { combatTestEdge } from '../../rules/percentile/test-bonus';
import { wfrpState, withWfrpState } from '../../rules/state';
import { isBiggerThan, sizeOpposedStrength } from '../../rules/traits/size';
import {
    applyChanges,
    reject,
    requireCanon,
    requireOwnTurnActor,
} from './preamble';

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    appendHpChanges,
    applyAnsweredDamage,
    applyMainActionUsed,
    battleActionToEvent,
    type BattleMutationContext,
    BattleRuleError,
    canPay,
    findParticipant,
    isActive,
    logFields,
    type MutationResult,
    newBattleAction,
    REJECT,
    replaceParticipant,
    resolveDowned,
    textRef,
} from '@/lib/utils/battle/kit';
import { type Rng, rngOf } from '@/lib/utils/common/rng';
import { loseWounds } from '@/systems/wfrp/rules/combat/damage/direct-damage';
import { hitLocation } from '@/systems/wfrp/rules/combat/damage/location';
import type { BattleParticipant } from '@/types/battle';

export const GRAPPLE_CHOICES = ['damage', 'entangle', 'free'] as const;

export const grappleSchema = z
    .object({
        participantId: z.string().min(1),
        choice: z.enum(GRAPPLE_CHOICES),
        roll: z.number().int().min(1).max(100).optional(),
        serverRoll: z.boolean().optional(),
    })
    .strict();

export type GrappleBody = z.infer<typeof grappleSchema>;

const released = (p: BattleParticipant) =>
    withWfrpState(p, { grapple: undefined });

/** Opposed Strength between the fighters; size can decide it outright (p360) */
function strengthContest(
    ctx: BattleMutationContext,
    actor: BattleParticipant,
    foe: BattleParticipant,
    edition: ReturnType<typeof editionOf>,
    rng: Rng,
    presetRoll?: number
): { won: boolean; sl: number; rawRoll: number } {
    const roll = (p: BattleParticipant, preset?: number) => {
        const edge = combatTestEdge(
            ctx.participants,
            p,
            { characteristic: 's' },
            { map: ctx.meta.map, rules: ctx.meta.rules },
            selfModes(p, 'test', edition)
        );

        return resolvePercentileTest({
            target:
                value(participantChars(p), 's') +
                selfTestMod(p, 'test', edition),
            slModifier: selfSlMod(p, edition) + edge.sl,
            slModel: edition.slModel,
            mode: edge.mode,
            unitsSl: edge.unitsSl,
            rng,
            presetRoll: preset,
        });
    };

    const own = roll(actor, presetRoll);

    const other = roll(foe);

    const net = Math.max(own.sl - other.sl, 0);

    const size = sizeOpposedStrength(actor, foe);

    const bigger = isBiggerThan(actor, foe);

    const higher =
        edition.opposedModel === 'higherSl'
            ? own.sl >= other.sl
            : (own.outcome === 'success' || own.outcome === 'critical') &&
              own.sl > other.sl;

    const rawRoll = own.rawRoll;

    if (size === 'auto') return { won: bigger, sl: net, rawRoll };

    if (size === 'critOnly' && !bigger)
        return { won: own.outcome === 'critical' && higher, sl: net, rawRoll };

    return { won: higher, sl: net, rawRoll };
}

function grappleDamage(
    ctx: BattleMutationContext,
    {
        actor,
        foe,
        used,
        contest,
        params,
        rng,
    }: {
        actor: BattleParticipant;
        foe: BattleParticipant;
        used: BattleParticipant;
        contest: ReturnType<typeof strengthContest>;
        params: { name: string; target: string; sl: number };
        rng: ReturnType<typeof rngOf>;
    }
): MutationResult {
    const edition = editionOf(ctx.meta.rules);

    const amount = Math.max(
        MIN_DAMAGE,
        (participantStats(actor)?.sb ?? 0) +
            contest.sl -
            (participantStats(foe)?.tb ?? 0)
    );

    const location = hitLocation(
        contest.rawRoll,
        edition.hitLocationModel === 'side'
    );

    const { round } = ctx.scene;

    let { participants, messages } = loseWounds(
        replaceParticipant(ctx.participants, used),
        foe,
        amount,
        {
            rules: ctx.meta.rules,
            rng,
            round,
            map: ctx.meta.map,
            location,
            applyDamage: applyAnsweredDamage,
            actorId: actor.basicInfo.id,
        }
    );

    const after = findParticipant(participants, foe.basicInfo.id);

    if (after && !isActive(after)) {
        const downed = resolveDowned(
            participants,
            { victimId: foe.basicInfo.id, actorId: actor.basicInfo.id },
            { round, rng, rules: ctx.meta.rules }
        );

        participants = downed.participants;
        messages = [...messages, ...downed.messages];
    }

    const action = newBattleAction(
        actor,
        'ability',
        {
            battleId: ctx.scene.id,
            round,
            targets: [findParticipant(participants, foe.basicInfo.id) ?? foe],
        },
        {
            actionDetails: {},
            ...logFields([
                textRef('battleWfrp.log.grappleDamage', {
                    ...params,
                    damage: amount,
                }),
                ...messages,
            ]),
        }
    );

    appendHpChanges(action, ctx.participants, participants);

    return {
        participants,
        pending: ctx.pending,
        events: [battleActionToEvent(action)],
    };
}

/** The action of a grappler on its turn: Opposed Strength, then wound the foe, tighten the hold or break free (p167) */
export function grappleMutation(
    ctx: BattleMutationContext,
    body: GrappleBody
): MutationResult {
    requireCanon(ctx);

    const edition = editionOf(ctx.meta.rules);

    const actor = requireOwnTurnActor(ctx, body.participantId);

    const held = wfrpState(actor).grapple;

    if (!held) throw reject(API_ERRORS.ABILITY_TARGET_INVALID);

    const foe = findParticipant(ctx.participants, held.with);

    if (!foe || !isActive(foe))
        return applyChanges(
            ctx,
            actor,
            [released(actor)],
            textRef('battleWfrp.log.grappleLost', {
                name: actor.basicInfo.name,
            })
        );

    if (!canPay(actor, { kind: 'main', use: 'action:grapple' }, ctx.meta.rules))
        throw new BattleRuleError('action_used', API_ERRORS.ACTION_USED);

    if (body.roll === undefined && !body.serverRoll)
        throw reject(REJECT.rollsRequired);

    const rng = rngOf(ctx);

    const contest = strengthContest(
        ctx,
        actor,
        foe,
        edition,
        rng,
        body.serverRoll ? undefined : body.roll
    );

    const used = applyMainActionUsed(actor, ctx.meta.rules, 'action:grapple');

    const params = {
        name: actor.basicInfo.name,
        target: foe.basicInfo.name,
        sl: contest.sl,
    };

    if (!contest.won)
        return applyChanges(
            ctx,
            actor,
            [used],
            textRef('battleWfrp.log.grappleFailed', params)
        );

    if (body.choice === 'free') {
        const loosened = reduceWfrpCondition(
            used,
            'entangled',
            1 + Math.max(contest.sl - 1, 0)
        ).participant;

        const clear = conditionLevel(loosened, 'entangled') === 0;

        return applyChanges(
            ctx,
            actor,
            clear ? [released(loosened), released(foe)] : [loosened],
            textRef('battleWfrp.log.grappleFree', params)
        );
    }

    if (body.choice === 'entangle') {
        const tightened = applyWfrpConditionTo(foe, {
            key: 'entangled',
            levels: 1 + Math.max(contest.sl - 1, 0),
            round: ctx.scene.round,
            edition,
            sourceName: actor.basicInfo.name,
            rng,
        }).participant;

        return applyChanges(
            ctx,
            actor,
            [used, tightened],
            textRef('battleWfrp.log.grappleEntangle', params)
        );
    }

    return grappleDamage(ctx, { actor, foe, used, contest, params, rng });
}
