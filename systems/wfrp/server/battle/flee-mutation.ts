import { z } from 'zod';

import { withMomentum } from '../../rules/combat/momentum';
import { applyWfrpConditionTo } from '../../rules/conditions/apply';
import { editionOf } from '../../rules/edition';
import { wfrpState, withWfrpState } from '../../rules/state';
import { hasTalent } from '../../rules/traits/talents';
import {
    applyChanges,
    reject,
    requireCanon,
    requireOwnTurnActor,
} from './preamble';

import {
    type BattleMutationContext,
    type MutationResult,
    textRef,
} from '@/lib/utils/battle/kit';
import { rngOf } from '@/lib/utils/common/rng';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import {
    engagedFoes,
    engagementJournal,
} from '@/systems/wfrp/rules/combat/movement/engagement';

export const fleeSchema = z
    .object({ participantId: z.string().min(1) })
    .strict();

export type FleeBody = z.infer<typeof fleeSchema>;

/** Flee (p163): a Move that needs no Disengage, even Surrounded; each Engaged foe gains Momentum and the runner takes a Broken level per foe */
export function fleeMutation(
    ctx: BattleMutationContext,
    body: FleeBody
): MutationResult {
    const { rules, map } = ctx.meta;

    requireCanon(ctx);

    const edition = editionOf(rules);

    const actor = requireOwnTurnActor(ctx, body.participantId);

    if (wfrpState(actor).moveMode) throw reject(WFRP_ERRORS.MOVE_MODE_CHOSEN);

    const foes = engagedFoes(
        actor,
        ctx.participants,
        map,
        engagementJournal(rules)
    );

    if (foes.length === 0) throw reject(WFRP_ERRORS.DISENGAGE_NOT_ENGAGED);

    const running = withWfrpState(actor, { moveMode: 'flee', aim: undefined });

    const broken = hasTalent(actor, 'flee')
        ? { participant: running }
        : applyWfrpConditionTo(running, {
              key: 'broken',
              levels: foes.length,
              round: ctx.scene.round,
              edition,
              sourceName: actor.basicInfo.name,
              rng: rngOf(ctx),
          });

    const foeIds = new Set(foes.map((f) => f.basicInfo.id));

    const angered = ctx.participants
        .filter((p) => foeIds.has(p.basicInfo.id))
        .map((p) => withMomentum(p, true, ctx.meta.rules));

    return applyChanges(
        ctx,
        actor,
        [broken.participant, ...angered],
        textRef('battleWfrp.log.fled', {
            name: actor.basicInfo.name,
            foes: foes.length,
        })
    );
}
