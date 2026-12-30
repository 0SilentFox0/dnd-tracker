import { API_ERRORS } from '@/lib/constants/api-errors';
import type { SpellRequestData } from '@/lib/schemas/battle/battles';
import { resolvePicks } from '@/lib/server/battles/mutations/spell/cast-pick';
import {
    assertCasterMayCast,
    assertSpellRequestAllowed,
    beginLongCast,
    cancelCast,
    chooseSlot,
    loadCastableSpell,
} from '@/lib/server/battles/mutations/spell/cast-preflight';
import {
    assertTargetsFound,
    prepareCastDice,
    resolveCastTargets,
} from '@/lib/server/battles/mutations/spell/cast-targets';
import type {
    CastPlan,
    Spellcast,
    SpellDefinition,
    SpellMutationDeps,
} from '@/lib/server/battles/mutations/spell/cast-types';
import { requireActor } from '@/lib/utils/battle/common/control';
import { assertMayCast } from '@/lib/utils/battle/common/spell-block';
import { targetGate } from '@/lib/utils/battle/common/targetable';
import { lineText } from '@/lib/utils/battle/log/lines';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { verbalCastBlocked } from '@/lib/utils/battle/spell/cast/steps/spell-failure';
import { splitSaveRolls } from '@/lib/utils/battle/spell/numbers/save-rolls';
import { layerRollDue } from '@/lib/utils/battle/spell/pay/roll';
import { ingredientsGate } from '@/lib/utils/battle/spell/source/ingredients';
import { resolveSpellSource } from '@/lib/utils/battle/spell/source/resolve-source';
import { BattleRuleError, systemEvent } from '@/lib/utils/battle/store';
import { REJECT } from '@/lib/utils/battle/store/reject';
import {
    ALL_SEEN,
    unseenTargetsOf,
} from '@/lib/utils/battle/validation/unseen-targets';
import { rngOf } from '@/lib/utils/common/rng';
import { LAYER_ROLL_SIDES } from '@/lib/utils/rules/magic-layers/defaults';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { assertCastRank } from '@/lib/utils/rules/systems/assert-limits';
import type { BattleParticipant } from '@/types/battle';

export interface CastPlanOptions {
    deps: SpellMutationDeps;
    serverRolls: boolean;
    /** The request was checked when it came first: a resumed, replayed or countered cast */
    repeated: boolean;
    serverTargets: boolean;
}

/** The request ends before the cast: a refusal, a cancelled or a started long cast */
interface EndedEarly {
    result: MutationResult;
}

interface OpenedCast {
    spell: Spellcast;
    caster: BattleParticipant;
    order: BattleParticipant[];
    unseen: ReadonlySet<string>;
}

type CastTerms = Pick<
    CastPlan,
    'source' | 'system' | 'chosen' | 'castLevel' | 'ingredients'
>;

export async function planCast(
    ctx: BattleMutationContext,
    data: SpellRequestData,
    options: CastPlanOptions
): Promise<{ plan: CastPlan } | EndedEarly> {
    const { deps, serverRolls } = options;

    const opened = await openCast(ctx, data, options);

    if ('result' in opened) return opened;

    const { spell, unseen } = opened;

    const terms = await castTerms(ctx, data, opened, options);

    const started = startLongCast(ctx, data, opened, terms);

    if ('result' in started) return started;

    const { caster, order } = started;

    const { source, system, castLevel } = terms;

    assertLayerRoll(
        ctx,
        data,
        caster,
        source,
        castLevel ?? spell.level,
        serverRolls
    );

    const resolution = resolveCastTargets(
        ctx,
        { data, order, caster },
        { spell, source, castLevel, system, unseen }
    );

    const picks = await resolvePicks(
        ctx,
        deps,
        data,
        spell.definition,
        resolution
    );

    const { expected, diceRolls } = prepareCastDice(
        ctx,
        data,
        caster,
        spell,
        castLevel,
        serverRolls,
        resolution.targetIds.length
    );

    return {
        plan: {
            ctx,
            data,
            deps,
            spell,
            caster,
            order,
            ...terms,
            resolution,
            expected,
            diceRolls,
            saves: splitSaveRolls(ctx, order, data.saveRolls),
            serverRolls,
            ...picks,
        },
    };
}

/** Refused before any window opens, where the replay could no longer ask for the die */
function assertLayerRoll(
    ctx: BattleMutationContext,
    data: SpellRequestData,
    caster: BattleParticipant,
    { free, grant, legendaryAbility }: CastPlan['source'],
    level: number,
    serverRolls: boolean
): void {
    const roll = layerRollDue(ctx.meta.rules, caster, level, {
        isDMCast: free,
        isLegendaryCast: !!legendaryAbility,
        grant,
    });

    if (
        roll?.rolls === 'player' &&
        !data.preview &&
        !serverRolls &&
        !data.serverRoll &&
        (data.castRoll === undefined || data.castRoll > LAYER_ROLL_SIDES)
    )
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.CAST_ROLL_REQUIRED
        );
}

/** Who casts what, and whether the named targets may be targeted at all. */
async function openCast(
    ctx: BattleMutationContext,
    data: SpellRequestData,
    { deps, repeated, serverTargets }: CastPlanOptions
): Promise<OpenedCast | EndedEarly> {
    const order = ctx.participants;

    const spell = await loadCastableSpell(deps, ctx, data, order);

    const { definition } = spell;

    assertSpellRequestAllowed(ctx, data, definition);

    const caster = requireActor(ctx, data.casterId, {
        anyTurn: definition.cost === 'reaction',
        missing: REJECT.casterMissing,
        forbidden: REJECT.spellForbidden,
        inactive: {
            code: 'participant_dead',
            message: REJECT.casterInactive,
        },
    });

    if (data.cancelCasting) return { result: cancelCast(ctx, order, caster) };

    assertMayCast(caster, order);

    const { unseen, invisible } =
        repeated || serverTargets
            ? ALL_SEEN
            : unseenTargetsOf(ctx, order, caster);

    const blocked =
        data.preview || repeated
            ? undefined
            : pickedTargetGate(ctx, data, definition, unseen);

    if (blocked)
        return {
            result: {
                participants: blocked.participants,
                pending: ctx.pending,
                events: [
                    systemEvent(ctx.scene.round, lineText(blocked.log, ' | ')),
                ],
            },
        };

    return {
        spell,
        caster,
        // a preview is free, so an invisible enemy could be sought with it as well
        order: data.preview
            ? order.filter(
                  ({ basicInfo: { id } }) =>
                      !unseen.has(id) && !invisible.has(id)
              )
            : order,
        unseen,
    };
}

/** Only a creature picked by name can be refused; a template or area hits whoever stands in it */
const PICKED_KINDS = new Set(['ally', 'enemy']);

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

/** What pays for the cast: its source, the system input, the slot, the level and the ingredients. */
async function castTerms(
    ctx: BattleMutationContext,
    data: SpellRequestData,
    { spell, caster, order }: OpenedCast,
    { serverRolls, deps }: CastPlanOptions
): Promise<CastTerms> {
    const { rules } = ctx.meta;

    const source = resolveSpellSource(ctx, caster, spell, data);

    const { free, grant, legendaryAbility } = source;

    assertMayCast(caster, order, {
        level: spell.level,
        granted: !!grant || !!legendaryAbility,
    });

    const system = await assertCasterMayCast(
        ctx,
        data,
        caster,
        spell,
        source,
        serverRolls,
        deps.parseInput
    );

    if (!legendaryAbility && !free && verbalCastBlocked(caster, order, spell))
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_VERBAL_CAST_BLOCKED
        );

    assertCastRank(ctx.meta.rules, data, spell.level);

    const chosen = chooseSlot(ctx, data, caster, spell, source);

    const castLevel =
        (grant ? data.castLevel : undefined) ??
        grant?.castLevel ??
        (chosen?.ok ? chosen.castLevel : undefined);

    const ingredients = ingredientsGate(caster, spell, rules, source, {
        optional: ruleSystemOf(rules).magic.tested?.ingredients === 'avert',
        use: !!data.useIngredient,
    });

    return { source, system, chosen, castLevel, ingredients };
}

/** A cast of several turns either begins here (and ends the request) or has just been completed. */
function startLongCast(
    ctx: BattleMutationContext,
    data: SpellRequestData,
    { spell, caster, order, unseen }: OpenedCast,
    { source: { free, grant }, castLevel }: CastTerms
): Pick<OpenedCast, 'caster' | 'order'> | EndedEarly {
    if (spell.definition.cost === 'long' && !free && !data.preview) {
        const long = beginLongCast(ctx, order, caster, spell, data, {
            grantKey: grant?.key,
            castLevel,
            hasGrant: !!grant,
        });

        if ('result' in long)
            assertTargetsFound(ctx, data, order, caster, spell, unseen);

        return long;
    }

    if (data.castingRounds !== undefined)
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_TIME_ONLY_DURATION_CAST
        );

    return { caster, order };
}
