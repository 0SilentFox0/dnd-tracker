import {
    getCachedInterruptSpells,
    getCachedSpells,
    getCachedSummonPool,
} from '@/lib/cache/reference-data';
import { prisma } from '@/lib/db';
import type { SpellRequestData } from '@/lib/schemas/battles';
import {
    counteredResult,
    openCounterIfAny,
} from '@/lib/server/battles/mutations/spell/cast-counter';
import {
    executeCast,
    runsCastTest,
} from '@/lib/server/battles/mutations/spell/cast-execute';
import { planCast } from '@/lib/server/battles/mutations/spell/cast-plan';
import { openCastReactionIfAny } from '@/lib/server/battles/mutations/spell/cast-reaction';
import type {
    CastPlan,
    SpellMutationDeps,
} from '@/lib/server/battles/mutations/spell/cast-types';
import { loadReactionSpells } from '@/lib/server/battles/reactions/load-reaction-spells';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { runWithCritChoice } from '@/lib/utils/battle/crit-choice/run-with-crit-choice';
import type { CritResume } from '@/lib/utils/battle/crit-choice/types';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import {
    runBlind,
    unseenTargetsOf,
} from '@/lib/utils/battle/validation/unseen-targets';
import type { Rng } from '@/lib/utils/common/rng';

const defaultDeps: SpellMutationDeps = {
    loadSpell: (id, campaignId) =>
        prisma.spell.findFirst({ where: { id, campaignId } }),
    loadInterruptSpells: async (campaignId, ids) =>
        (await getCachedInterruptSpells(campaignId)).filter((s) =>
            ids.includes(s.id)
        ),
    loadSpells: async (campaignId, ids) =>
        (await getCachedSpells(campaignId)).filter((s) => ids.includes(s.id)),
    loadPool: getCachedSummonPool,
};

interface SpellMutationOptions {
    serverRolls?: boolean;
    critPause?: boolean;
    skipCounter?: boolean;
    /** The server itself picked the target of the request (a counter answers the open cast) */
    serverTargets?: boolean;
    rng?: Rng;
}

interface CastReplay {
    serverRolls?: boolean;
    seed?: number;
    counteredBy?: string;
}

interface CastAttempt {
    deps: SpellMutationDeps;
    options: SpellMutationOptions;
    repeated: boolean;
    resume?: CritResume;
    replay?: CastReplay;
}

export function createSpellMutation(
    deps: SpellMutationDeps = defaultDeps,
    options: SpellMutationOptions = {}
) {
    return async (
        ctx: BattleMutationContext,
        data: SpellRequestData,
        resume?: CritResume,
        replay?: CastReplay
    ): Promise<MutationResult> => {
        const repeated =
            !!resume ||
            replay?.seed !== undefined ||
            replay?.counteredBy !== undefined;

        const cast = (request: SpellRequestData) =>
            castOnce(ctx, request, { deps, options, repeated, resume, replay });

        const caster = findParticipant(ctx.participants, data.casterId);

        if (repeated || options.serverTargets || !caster) return cast(data);

        const { invisible } = unseenTargetsOf(ctx, ctx.participants, caster);

        return runBlind(data, invisible, cast);
    };
}

async function castOnce(
    ctx: BattleMutationContext,
    data: SpellRequestData,
    { deps, options, repeated, resume, replay }: CastAttempt
): Promise<MutationResult> {
        const planned = await planCast(ctx, data, {
            deps,
            serverRolls: !!options.serverRolls,
            repeated,
            serverTargets: !!options.serverTargets,
        });

        if ('result' in planned) return planned.result;

        const { plan } = planned;

        if (replay?.counteredBy !== undefined) {
            if (!runsCastTest(plan))
                return counteredResult(plan, replay.counteredBy);

            plan.cancelledBy = replay.counteredBy;
        }

        let seed = replay?.seed;

        if (
            !data.preview &&
            !resume &&
            seed === undefined &&
            !options.skipCounter
        ) {
            const reply = await openReplyWindow(plan);

            if ('paused' in reply) return reply.paused;

            seed = reply.seed;
        }

        return runCast(plan, options, { resume, seed });
}

/** Others may answer the cast: it pauses for them, or goes on with the seed it was probed with. */
async function openReplyWindow(
    plan: CastPlan
): Promise<{ paused: MutationResult } | { seed?: number }> {
    const { ctx, deps, data, spell, caster, order, diceRolls } = plan;

    const countered = await openCounterIfAny({
        innate: !!plan.source.grant?.inline,
        ctx,
        deps,
        data,
        spell,
        caster,
        order,
        diceRolls,
        serverRolls: plan.serverRolls,
    });

    if (countered) return { paused: countered };

    const reacted = await openCastReactionIfAny(plan);

    if (!reacted) return {};

    return 'seed' in reacted ? { seed: reacted.seed } : { paused: reacted };
}

async function runCast(
    plan: CastPlan,
    options: SpellMutationOptions,
    { resume, seed }: { resume?: CritResume; seed?: number }
): Promise<MutationResult> {
    const { ctx, data, order } = plan;

    const mayPause = !data.preview && options.critPause !== false;

    return runWithCritChoice(
        options.rng ? { ...ctx, rng: options.rng } : ctx,
        {
            action: 'spell',
            actorId: data.casterId,
            request: { ...data, diceRolls: plan.diceRolls },
            enabled: ctx.meta.critChoiceByDm && mayPause,
            resume,
            seed,
            reactions: mayPause
                ? { spells: await reactionSpells(plan.deps, ctx, order) }
                : undefined,
            run: (rolls) => executeCast(plan, rolls),
        }
    );
}

async function reactionSpells(
    { loadSpells }: SpellMutationDeps,
    ctx: BattleMutationContext,
    order: CastPlan['order']
): Promise<Map<string, CastableSpell>> {
    return loadSpells
        ? loadReactionSpells(order, ctx.meta.rules, (ids) =>
              loadSpells(ctx.scene.campaignId, ids)
          )
        : new Map();
}

export type { SpellMutationDeps } from '@/lib/server/battles/mutations/spell/cast-types';
