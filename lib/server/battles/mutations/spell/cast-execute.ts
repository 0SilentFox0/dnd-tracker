import { API_ERRORS } from '@/lib/constants/api-errors';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { applyCastToMap } from '@/lib/server/battles/mutations/spell/cast-map';
import { castRefusal } from '@/lib/server/battles/mutations/spell/cast-refusal';
import type { CastPlan } from '@/lib/server/battles/mutations/spell/cast-types';
import {
    findParticipant,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { recordUse } from '@/lib/utils/abilities/engine/core/run/usage';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { lairOf, offTurnActionsOf } from '@/lib/utils/battle/actions/access';
import type { CritPicker } from '@/lib/utils/battle/crit-choice/types';
import { spellDiceRolls } from '@/lib/utils/battle/dice-record';
import { withLines, withPrefix } from '@/lib/utils/battle/log/lines';
import { viewerOf } from '@/lib/utils/battle/pipeline/battle-response';
import { redactionCtxOf } from '@/lib/utils/battle/pipeline/redaction-ctx';
import type { MutationResult } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { castSpell } from '@/lib/utils/battle/spell';
import {
    flatEffects,
    isDamageEffect,
} from '@/lib/utils/battle/spell/cast/effect-queries';
import { laysSecret } from '@/lib/utils/battle/spell/secret-aim';
import {
    spendIngredients,
    spentSummary,
} from '@/lib/utils/battle/spell/source/ingredients';
import { recordSpellUse } from '@/lib/utils/battle/spell/source/limits';
import {
    battleActionToEvent,
    BattleRuleError,
    ruleErrorOf,
} from '@/lib/utils/battle/store';
import { applyAbilitySummons } from '@/lib/utils/battle/summon/ability-summons';
import { applyTransforms } from '@/lib/utils/battle/transform/apply-transforms';
import type { CastSpellResult } from '@/lib/utils/battle/types/spell-process';
import { sanitizeLogEntry } from '@/lib/utils/battle/view';
import { currencyValueOf, ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { LogLine } from '@/types/text';

const healsByDefinition = (effects: Parameters<typeof flatEffects>[0]) => {
    const flat = flatEffects(effects);

    return (
        flat.some((e) => e.kind === 'heal' || e.kind === 'hot') &&
        !flat.some(isDamageEffect)
    );
};

/** The cast is a system Casting test (not a free, legendary or granted cast) */
export const runsCastTest = ({
    ctx,
    source,
}: Pick<CastPlan, 'ctx' | 'source'>) =>
    !source.free &&
    !source.legendaryAbility &&
    !source.grant &&
    !!ruleSystemOf(ctx.meta.rules).magic.tested;

function writeAim(
    { ctx, data, spell, caster, resolution }: CastPlan,
    details: BattleAction['actionDetails']
): void {
    if (!resolution.centre) return;

    details.aimCell = resolution.centre;
    details.secretAim = laysSecret(spell.definition, caster, {
        optionIndex: data.optionIndex,
        dmUserIds: ctx.meta.dmUserIds,
    });
}

/** What the cast would do; nothing is written */
function previewResult(
    { ctx, order, resolution }: CastPlan,
    result: ReturnType<typeof castSpell>
): MutationResult {
    const battleAction = ctx.isDM
        ? result.battleAction
        : sanitizeLogEntry(
              result.battleAction,
              viewerOf({ userId: ctx.userId }, order),
              redactionCtxOf(ctx.meta, order, ctx.userId)
          );

    return {
        participants: ctx.participants,
        pending: ctx.pending,
        events: [],
        response: {
            preview: true,
            battleAction: { ...battleAction, stateBefore: undefined },
            ...(resolution.cells && { cells: resolution.cells }),
        },
    };
}

export async function executeCast(
    plan: CastPlan,
    { rng, crit }: { rng: Rng; crit: CritPicker }
): Promise<MutationResult> {
    const {
        ctx,
        data,
        spell,
        caster,
        order,
        source,
        chosen,
        resolution,
        expected,
        diceRolls,
    } = plan;

    const { trusted, serverRolled } = plan.saves;

    const { legendaryAbility, free, grant } = source;

    const result = castSpell({
        caster,
        spell,
        targetIds: resolution.targetIds,
        allParticipants: order,
        currentRound: ctx.scene.round,
        battleId: ctx.scene.id,
        diceRolls,
        saveRolls: trusted,
        attackRolls: data.attackRolls,
        dice: expected,
        isDMCast: free,
        isLegendaryCast: !!legendaryAbility,
        grant,
        castLevel: plan.castLevel,
        optionIndex: data.optionIndex,
        ...(data.pickedId && { pickedId: data.pickedId }),
        ...(data.pickedIds && { pickedIds: data.pickedIds }),
        ...(plan.pickedSpell && { pickedSpell: plan.pickedSpell }),
        ...(chosen?.ok && { slotKey: data.slotKey }),
        rng,
        crit,
        map: ctx.meta.map,
        ...((resolution.centre ?? resolution.destination) && {
            aim: resolution.centre ?? resolution.destination,
        }),
        ...(resolution.passengerId && { passengerId: resolution.passengerId }),
        rules: ctx.meta.rules,
        ...(data.preview && { dryRun: true }),
        ...(plan.ingredients && { ingredientUsed: true }),
        ...(plan.cancelledBy !== undefined && {
            cancelledBy: plan.cancelledBy,
        }),
        ...(!free &&
            !legendaryAbility &&
            !grant && {
                castTest: {
                    roll: data.castRoll,
                    serverRoll:
                        data.serverRoll ??
                        (plan.serverRolls ? true : undefined),
                    system: plan.system,
                },
            }),
    });

    if (result.reason === 'systemMismatch')
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_SPELL_SYSTEM_MISMATCH
        );

    if (result.reason === 'rollRequired')
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.CAST_ROLL_REQUIRED
        );

    if (!result.success)
        throw ruleErrorOf(
            'action_rejected',
            result.refusal?.shortage
                ? castRefusal(ctx.meta.rules, result.refusal)
                : API_ERRORS.BATTLE_NO_FREE_SLOT
        );

    const groups = spellDiceRolls({
        casterId: caster.basicInfo.id,
        sides: expected.sides,
        rolls: diceRolls,
        heal: healsByDefinition(spell.definition.effects),
        saveSides:
            ruleSystemOf(ctx.meta.rules).magic.saveDice ??
            ruleSystemOf(ctx.meta.rules).combat.dice,
        saves: result.battleAction.actionDetails.savingThrows ?? [],
        presetSaveIds: new Set(trusted.map((s) => s.participantId)),
    });

    if (groups.length > 0 && !result.fizzled)
        result.battleAction.actionDetails.diceRolls = groups;

    writeAim(plan, result.battleAction.actionDetails);

    if (serverRolled.length > 0) {
        result.battleAction = withLines(result.battleAction, [
            textRef('battleLog.spell.serverSaves', {
                names: serverRolled
                    .map(
                        (id) => findParticipant(order, id)?.basicInfo.name ?? id
                    )
                    .join(', '),
            }),
        ]);
    }

    if (data.preview) return previewResult(plan, result);

    return finalizeCast(plan, result, rng);
}

function payIngredients(
    { ctx, caster, ingredients }: CastPlan,
    order: BattleParticipant[]
): { order: BattleParticipant[]; lines: LogLine[] } {
    const stock = caster.battleData.ingredientStock;

    if (!ingredients || !stock) return { order, lines: [] };

    return {
        order: updateParticipant(order, caster.basicInfo.id, (p) =>
            spendIngredients(p, ingredients)
        ),
        lines: [
            textRef('battleLog.spell.ingredientsSpent', {
                name: caster.basicInfo.name,
                list: spentSummary(
                    stock,
                    ingredients,
                    currencyValueOf(ctx.meta.rules)
                ),
            }),
        ],
    };
}

/** A failed cast may still summon: the consequences of the campaign's roll */
async function fizzleResult(
    plan: CastPlan,
    result: CastSpellResult,
    rng: Rng
): Promise<MutationResult> {
    const summoned = result.summons.length
        ? await summonFor(plan, result.summons, result, rng)
        : { order: result.allParticipantsUpdated, messages: [] };

    const paid = payIngredients(plan, summoned.order);

    return {
        participants: paid.order,
        pending: plan.ctx.pending,
        events: [
            battleActionToEvent(
                withLines(result.battleAction, [
                    ...summoned.messages,
                    ...paid.lines,
                ])
            ),
        ],
    };
}

export function spendLegendaryCast(
    order: BattleParticipant[],
    { ctx, caster }: Pick<CastPlan, 'ctx' | 'caster'>,
    ability: NonNullable<CastPlan['source']['legendaryAbility']>
): BattleParticipant[] {
    return updateParticipant(order, caster.basicInfo.id, (p) => {
        const used = recordUse(
            p,
            ability.key,
            ctx.scene.round,
            ability.limits?.pool
        );

        return ability.limits?.lair
            ? lairOf(ctx.meta.rules).spend(used, ctx.scene.round, ability.key)
            : offTurnActionsOf(ctx.meta.rules).spend(used, ability);
    });
}

const sceneOf = ({ ctx, deps }: CastPlan) => ({
    campaignId: ctx.scene.campaignId,
    battleId: ctx.scene.id,
    rules: ctx.meta.rules,
    deps,
    round: ctx.scene.round,
});

const summonFor = (
    plan: CastPlan,
    requests: CastSpellResult['summons'],
    result: CastSpellResult,
    rng: Rng
) =>
    applyAbilitySummons(requests, result.allParticipantsUpdated, {
        ...sceneOf(plan),
        rng,
        map: plan.ctx.meta.map,
    });

async function finalizeCast(
    plan: CastPlan,
    result: CastSpellResult,
    rng: Rng
): Promise<MutationResult> {
    if (result.fizzled) return fizzleResult(plan, result, rng);

    const { ctx, resolution } = plan;

    const scene = sceneOf(plan);

    const summoned = await summonFor(
        plan,
        result.summons.map((r) =>
            r.inline && resolution.centre
                ? { ...r, atCell: resolution.centre }
                : r
        ),
        result,
        rng
    );

    const transformed = await applyTransforms(
        summoned.order,
        result.transforms ?? [],
        scene
    );

    const paid = payIngredients(plan, spendUses(plan, transformed.order));

    const onMap = applyCastToMap(plan, result, paid.order, rng);

    const action = withLines(prefixed(plan, result.battleAction), [
        ...summoned.messages,
        ...transformed.messages,
        ...paid.lines,
    ]);

    return {
        participants: onMap.order,
        pending: ctx.pending,
        events: [battleActionToEvent(withLines(action, onMap.lines))],
        ...(onMap.map && { scene: { map: onMap.map } }),
        ...(result.interruptedIds && {
            response: { interruptedIds: result.interruptedIds },
        }),
    };
}

function spendUses(
    plan: CastPlan,
    order: BattleParticipant[]
): BattleParticipant[] {
    const { ctx, spell, caster, source } = plan;

    const spent = source.legendaryAbility
        ? spendLegendaryCast(order, plan, source.legendaryAbility)
        : order;

    if (source.free) return spent;

    return updateParticipant(spent, caster.basicInfo.id, (p) =>
        recordSpellUse(
            p,
            spell.id,
            spell.definition.casting?.limits,
            ctx.scene.round,
            spell.name
        )
    );
}

const prefixed = (
    { source: { legendaryAbility } }: CastPlan,
    action: BattleAction
): BattleAction =>
    legendaryAbility
        ? withPrefix(
              action,
              `${legendaryAbility.limits?.lair ? '🏰' : '👑'} ${legendaryAbility.name} — `
          )
        : action;
