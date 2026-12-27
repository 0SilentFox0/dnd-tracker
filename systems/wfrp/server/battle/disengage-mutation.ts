import { z } from 'zod';

import { skillTarget } from '../../rules/characteristics/derive';
import {
    drilledCovers,
    hasMomentum,
    loseMomentum,
    withMomentum,
} from '../../rules/combat/momentum';
import {
    armourPenaltyFor,
    participantChars,
} from '../../rules/combat/participant';
import { parryTargetOf } from '../../rules/combat/resolve-attack';
import { withBoltExtraMove } from '../../rules/combat/talent-flags';
import {
    movementSlMod,
    selfModes,
    selfSlMod,
    selfTestMod,
} from '../../rules/conditions/test-mod';
import { editionOf } from '../../rules/edition';
import { resolvePercentileTest } from '../../rules/percentile';
import { combatTestEdge } from '../../rules/percentile/test-bonus';
import { assertParticipantMomentum, requireOwnTurnActor } from './preamble';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { EffectMarker } from '@/lib/constants/battle';
import {
    applyMainActionUsed,
    battleActionToEvent,
    type BattleMutationContext,
    BattleRuleError,
    canPay,
    coreTimedKey,
    isActive,
    type LabeledEffectInput,
    logFields,
    type MutationResult,
    newBattleAction,
    REJECT,
    textRef,
    upsertLabeled,
} from '@/lib/utils/battle/kit';
import { rngOf } from '@/lib/utils/common/rng';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import {
    engagedFoes,
    engagementJournal,
    isOutnumbered,
    isSurrounded,
} from '@/systems/wfrp/rules/combat/movement/engagement';

export const disengageSchema = z
    .object({
        participantId: z.string().min(1),
        roll: z.number().int().min(1).max(100).optional(),
        serverRoll: z.boolean().optional(),
    })
    .strict();

export type DisengageBody = z.infer<typeof disengageSchema>;

const reject = (message: string) =>
    new BattleRuleError('action_rejected', message);

const disengagedEffect = (participantId: string): LabeledEffectInput => ({
    timedKey: coreTimedKey('disengage', participantId),
    name: 'Disengage',
    label: textRef('battleCommon.coreActions.disengage'),
    type: 'buff',
    rounds: 1,
    stackable: false,
    effects: [{ type: EffectMarker.DISENGAGED, value: 1 }],
    until: 'turnEnd',
});

type Actor = BattleMutationContext['participants'][number];

type At = { battleId: string; round: number };

function freeDisengage(
    ctx: BattleMutationContext,
    actor: Actor,
    at: At,
    round: number,
    drilled = false
): MutationResult {
    const id = actor.basicInfo.id;

    const free = withBoltExtraMove(
        upsertLabeled(
            drilled ? actor : loseMomentum(actor),
            disengagedEffect(id),
            round
        ),
        ctx.meta.rules
    );

    return {
        participants: ctx.participants.map((p) =>
            p.basicInfo.id === id ? free : p
        ),
        pending: ctx.pending,
        events: [
            battleActionToEvent(
                newBattleAction(
                    actor,
                    'ability',
                    { ...at, targets: [free] },
                    {
                        actionDetails: {},
                        ...logFields(
                            textRef(
                                drilled
                                    ? 'battleWfrp.log.disengageDrilled'
                                    : 'battleWfrp.log.disengageMomentum',
                                { name: actor.basicInfo.name }
                            )
                        ),
                    }
                )
            ),
        ],
    };
}

function rollDisengage(
    ctx: BattleMutationContext,
    actor: Actor,
    foes: Actor[],
    body: DisengageBody,
    {
        edition,
        journal,
    }: {
        edition: ReturnType<typeof editionOf>;
        journal: ReturnType<typeof engagementJournal>;
    }
) {
    const map = ctx.meta.map;

    const chars = participantChars(actor);

    const targets = [
        { key: 'dodge', skill: skillTarget(chars, 'dodge') },
        {
            key: 'performance',
            skill: skillTarget(chars, 'performance', 'acrobatics'),
        },
    ].flatMap((t) => (t.skill ? [{ key: t.key, target: t.skill.target }] : []));

    if (targets.length === 0) throw reject(WFRP_ERRORS.DISENGAGE_SKILL_MISSING);

    const chosen = targets.reduce((a, b) => (b.target > a.target ? b : a));

    const base = chosen.target;

    const modes = selfModes(actor, 'test', edition);

    const geo = { map, rules: ctx.meta.rules };

    const outnumbered = isOutnumbered(
        actor,
        foes,
        ctx.participants,
        map,
        edition.sizeModel === 'canon',
        journal
    );

    const edge = combatTestEdge(
        ctx.participants,
        actor,
        {
            skill: chosen.key,
            ...(chosen.key === 'performance' && { spec: 'acrobatics' }),
            characteristic: 'ag',
        },
        geo,
        {
            ...modes,
            disadvantage: (modes.disadvantage ?? 0) + (outnumbered ? 1 : 0),
        }
    );

    const rng = rngOf(ctx);

    const own = resolvePercentileTest({
        target: base + selfTestMod(actor, 'test', edition),
        slModifier:
            selfSlMod(actor, edition) +
            movementSlMod(actor, edition) +
            armourPenaltyFor(actor, chosen.key) +
            edge.sl,
        slModel: edition.slModel,
        mode: edge.mode,
        unitsSl: edge.unitsSl,
        rng,
        presetRoll: body.serverRoll ? undefined : body.roll,
    });

    const best = foes.reduce((a, b) =>
        parryTargetOf(b, edition) > parryTargetOf(a, edition) ? b : a
    );

    const foeEdge = combatTestEdge(
        ctx.participants,
        best,
        {
            skill: 'melee',
            characteristic: 'ws',
            opponentId: actor.basicInfo.id,
        },
        geo
    );

    const foe = resolvePercentileTest({
        target:
            parryTargetOf(best, edition) + selfTestMod(best, 'test', edition),
        slModifier: selfSlMod(best, edition) + foeEdge.sl,
        slModel: edition.slModel,
        mode: foeEdge.mode,
        unitsSl: foeEdge.unitsSl,
        rng,
    });

    const succeeded = own.outcome === 'success' || own.outcome === 'critical';

    const escaped =
        edition.opposedModel === 'higherSl'
            ? own.sl >= foe.sl
            : succeeded && own.sl > foe.sl;

    return { own, foe, escaped };
}

export function disengageMutation(
    ctx: BattleMutationContext,
    body: DisengageBody
): MutationResult {
    const edition = editionOf(ctx.meta.rules);

    assertParticipantMomentum(ctx);

    const actor = requireOwnTurnActor(ctx, body.participantId);

    const map = ctx.meta.map;

    const journal = engagementJournal(ctx.meta.rules);

    const foes = engagedFoes(actor, ctx.participants, map, journal);

    if (foes.length === 0) throw reject(WFRP_ERRORS.DISENGAGE_NOT_ENGAGED);

    if (isSurrounded(foes)) throw reject(WFRP_ERRORS.DISENGAGE_SURROUNDED);

    const id = actor.basicInfo.id;

    const round = ctx.scene.round;

    const at = { battleId: ctx.scene.id, round };

    if (drilledCovers(actor, foes, ctx.participants, map, ctx.meta.rules))
        return freeDisengage(ctx, actor, at, round, true);

    if (hasMomentum(actor)) return freeDisengage(ctx, actor, at, round);

    if (
        !canPay(
            actor,
            { kind: 'main', use: 'action:disengage' },
            ctx.meta.rules
        )
    )
        throw new BattleRuleError('action_used', API_ERRORS.ACTION_USED);

    if (body.roll === undefined && !body.serverRoll)
        throw reject(REJECT.rollsRequired);

    const { own, foe, escaped } = rollDisengage(ctx, actor, foes, body, {
        edition,
        journal,
    });

    const used = applyMainActionUsed(actor, ctx.meta.rules, 'action:disengage');

    const next = escaped
        ? withBoltExtraMove(
              upsertLabeled(used, disengagedEffect(id), round),
              ctx.meta.rules
          )
        : used;

    const foeIds = new Set(foes.filter(isActive).map((f) => f.basicInfo.id));

    const participants = ctx.participants.map((p) => {
        if (p.basicInfo.id === id) return next;

        return !escaped && foeIds.has(p.basicInfo.id)
            ? withMomentum(p, true, ctx.meta.rules)
            : p;
    });

    const line = textRef(
        escaped
            ? 'battleWfrp.log.disengageSuccess'
            : 'battleWfrp.log.disengageFailed',
        { name: actor.basicInfo.name, sl: own.sl, foeSl: foe.sl }
    );

    return {
        participants,
        pending: ctx.pending,
        events: [
            battleActionToEvent(
                newBattleAction(
                    actor,
                    'ability',
                    { ...at, targets: [next] },
                    { actionDetails: {}, ...logFields(line) }
                )
            ),
        ],
    };
}
