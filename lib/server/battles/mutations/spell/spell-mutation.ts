import {
    getCachedInterruptSpells,
    getCachedSpells,
    getCachedSummonPool,
} from '@/lib/cache/reference-data';
import { API_ERRORS } from '@/lib/constants/api-errors';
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
import { resolvePicks } from '@/lib/server/battles/mutations/spell/cast-pick';
import {
    assertCasterMayCast,
    assertSpellRequestAllowed,
    beginLongCast,
    cancelCast,
    chooseSlot,
    loadCastableSpell,
} from '@/lib/server/battles/mutations/spell/cast-preflight';
import { openCastReactionIfAny } from '@/lib/server/battles/mutations/spell/cast-reaction';
import {
    assertTargetsFound,
    prepareCastDice,
    resolveCastTargets,
} from '@/lib/server/battles/mutations/spell/cast-targets';
import type {
    CastPlan,
    SpellDefinition,
    SpellMutationDeps,
} from '@/lib/server/battles/mutations/spell/cast-types';
import { loadReactionSpells } from '@/lib/server/battles/reactions/load-reaction-spells';
import { requireActor } from '@/lib/utils/battle/common/control';
import { assertMayCast } from '@/lib/utils/battle/common/spell-block';
import { targetGate } from '@/lib/utils/battle/common/targetable';
import { runWithCritChoice } from '@/lib/utils/battle/crit-choice/run-with-crit-choice';
import type { CritResume } from '@/lib/utils/battle/crit-choice/types';
import { lineText } from '@/lib/utils/battle/log/lines';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { verbalCastBlocked } from '@/lib/utils/battle/spell/cast/spell-failure';
import { ingredientsGate } from '@/lib/utils/battle/spell/ingredients';
import { resolveSpellSource } from '@/lib/utils/battle/spell/resolve-source';
import { splitSaveRolls } from '@/lib/utils/battle/spell/save-rolls';
import { BattleRuleError, systemEvent } from '@/lib/utils/battle/store';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { unseenTargetIds } from '@/lib/utils/battle/validation/unseen-targets';
import { type Rng, rngOf } from '@/lib/utils/common/rng';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

/** Only a creature picked by name can be refused; a template or area hits whoever stands in it */
const PICKED_KINDS = new Set(['ally', 'enemy']);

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

const pickedTargetGate = (
    ctx: BattleMutationContext,
    data: SpellRequestData,
    { targeting }: SpellDefinition,
    unseen: ReadonlySet<string>
) =>
    targetGate({
        participants: ctx.participants,
        actorId: data.casterId,
        targetIds: PICKED_KINDS.has(targeting.kind)
            ? data.targetIds.filter((id) => !unseen.has(id))
            : [],
        rules: ctx.meta.rules,
        map: ctx.meta.map,
        rng: rngOf(ctx),
    });

export function createSpellMutation(
    deps: SpellMutationDeps = defaultDeps,
    options: {
        serverRolls?: boolean;
        critPause?: boolean;
        skipCounter?: boolean;
        /** The server itself picked the target of the request (a counter answers the open cast) */
        serverTargets?: boolean;
        rng?: Rng;
    } = {}
) {
    return async (
        ctx: BattleMutationContext,
        data: SpellRequestData,
        resume?: CritResume,
        replay?: { serverRolls?: boolean; seed?: number; counteredBy?: string }
    ): Promise<MutationResult> => {
        let order = ctx.participants;

        const spell = await loadCastableSpell(deps, ctx, data, order);

        const { definition } = spell;

        assertSpellRequestAllowed(ctx, data, definition);

        let caster = requireActor(ctx, data.casterId, {
            anyTurn: definition.cost === 'reaction',
            missing: REJECT.casterMissing,
            forbidden: REJECT.spellForbidden,
            inactive: {
                code: 'participant_dead',
                message: REJECT.casterInactive,
            },
        });

        if (data.cancelCasting) return cancelCast(ctx, order, caster);

        assertMayCast(caster, order);

        const repeated =
            !!resume ||
            replay?.seed !== undefined ||
            replay?.counteredBy !== undefined;

        const unseen: ReadonlySet<string> =
            repeated || options.serverTargets
                ? new Set()
                : unseenTargetIds(ctx, order, caster);

        // a preview is free, so it must not tell a player who stands in the fog
        if (data.preview && unseen.size > 0)
            order = order.filter((p) => !unseen.has(p.basicInfo.id));

        const blocked =
            data.preview || repeated
                ? undefined
                : pickedTargetGate(ctx, data, definition, unseen);

        if (blocked)
            return {
                participants: blocked.participants,
                pending: ctx.pending,
                events: [
                    systemEvent(ctx.scene.round, lineText(blocked.log, ' | ')),
                ],
            };

        const source = resolveSpellSource(ctx, caster, spell, data);

        const { free, grant } = source;

        assertMayCast(caster, order, {
            level: spell.level,
            granted: !!grant || !!source.legendaryAbility,
        });

        const system = await assertCasterMayCast(
            ctx,
            data,
            caster,
            spell,
            source,
            !!options.serverRolls
        );

        if (
            !source.legendaryAbility &&
            !free &&
            verbalCastBlocked(caster, order, spell)
        )
            throw new BattleRuleError(
                'action_rejected',
                API_ERRORS.BATTLE_VERBAL_CAST_BLOCKED
            );

        const chosen = chooseSlot(ctx, data, caster, spell, source);

        const castLevel =
            (grant ? data.castLevel : undefined) ??
            grant?.castLevel ??
            (chosen?.ok ? chosen.castLevel : undefined);

        const ingredients = ingredientsGate(
            caster,
            spell,
            ctx.meta.rules,
            source,
            {
                optional:
                    ruleSystemOf(ctx.meta.rules).magic.tested?.ingredients ===
                    'avert',
                use: !!data.useIngredient,
            }
        );

        if (definition.cost === 'long' && !free && !data.preview) {
            const long = beginLongCast(ctx, order, caster, spell, data, {
                grantKey: grant?.key,
                castLevel,
                hasGrant: !!grant,
            });

            if ('result' in long) {
                assertTargetsFound(ctx, data, order, caster, spell, unseen);

                return long.result;
            }

            caster = long.caster;
            order = long.order;
        } else if (data.castingRounds !== undefined)
            throw new BattleRuleError(
                'action_rejected',
                API_ERRORS.BATTLE_TIME_ONLY_DURATION_CAST
            );

        const resolution = resolveCastTargets(
            ctx,
            data,
            order,
            caster,
            spell,
            source,
            castLevel,
            { system, unseen }
        );

        const picks = await resolvePicks(
            ctx,
            deps,
            data,
            definition,
            resolution
        );

        const { expected, diceRolls } = prepareCastDice(
            ctx,
            data,
            caster,
            spell,
            castLevel,
            !!options.serverRolls,
            resolution.targetIds.length
        );

        const plan: CastPlan = {
            ctx,
            data,
            deps,
            spell,
            caster,
            order,
            source,
            chosen,
            ingredients,
            castLevel,
            resolution,
            expected,
            diceRolls,
            saves: splitSaveRolls(ctx, order, data.saveRolls),
            serverRolls: !!options.serverRolls,
            system,
            ...picks,
        };

        if (replay?.counteredBy !== undefined) {
            if (!runsCastTest(plan))
                return counteredResult(plan, replay.counteredBy);

            plan.cancelledBy = replay.counteredBy;
        }

        let seed = replay?.seed;

        if (
            !data.preview &&
            !resume &&
            replay?.seed === undefined &&
            !options.skipCounter
        ) {
            const paused = await openCounterIfAny({
                innate: !!grant?.inline,
                ctx,
                deps,
                data,
                spell,
                caster,
                order,
                diceRolls,
                serverRolls: !!options.serverRolls,
            });

            if (paused) return paused;

            const reacted = await openCastReactionIfAny(plan);

            if (reacted && 'seed' in reacted) seed = reacted.seed;
            else if (reacted) return reacted;
        }

        const { loadSpells } = deps;

        const reactions =
            !data.preview && options.critPause !== false
                ? {
                      spells: loadSpells
                          ? await loadReactionSpells(
                                order,
                                ctx.meta.rules,
                                (ids) => loadSpells(ctx.scene.campaignId, ids)
                            )
                          : new Map(),
                  }
                : undefined;

        return runWithCritChoice(
            options.rng ? { ...ctx, rng: options.rng } : ctx,
            {
                action: 'spell',
                actorId: data.casterId,
                request: { ...data, diceRolls },
                enabled:
                    ctx.meta.critChoiceByDm &&
                    !data.preview &&
                    options.critPause !== false,
                resume,
                seed,
                reactions,
                run: (rolls) => executeCast(plan, rolls),
            }
        );
    };
}

export type { SpellMutationDeps } from '@/lib/server/battles/mutations/spell/cast-types';
