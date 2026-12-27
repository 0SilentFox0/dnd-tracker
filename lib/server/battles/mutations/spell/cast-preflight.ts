import { API_ERRORS } from '@/lib/constants/api-errors';
import { textRef } from '@/lib/i18n/translate/text-ref';
import type { SpellRequestData } from '@/lib/schemas/battle/battles';
import { castRefusal } from '@/lib/server/battles/mutations/spell/cast-refusal';
import type {
    ChosenSlot,
    Spellcast,
    SpellDefinition,
    SpellMutationDeps,
    SpellSource,
} from '@/lib/server/battles/mutations/spell/cast-types';
import { parseSystemInput } from '@/lib/server/battles/system-input';
import {
    replaceParticipant,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { reactionsOf } from '@/lib/utils/battle/actions/access';
import { blockOf } from '@/lib/utils/battle/economy/access';
import { costOfSpell } from '@/lib/utils/battle/economy/costs';
import { economyRefusal } from '@/lib/utils/battle/economy/refusal';
import {
    banishedActionBlock,
    fallsInMain,
    restrictedActionBlock,
} from '@/lib/utils/battle/participant/restricted-actions';
import { hasEffectMarker } from '@/lib/utils/battle/participant/state';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { proficiencyOf } from '@/lib/utils/battle/saves/access';
import { optionInRange } from '@/lib/utils/battle/spell/cast/effect-queries';
import { testedResolutionOk } from '@/lib/utils/battle/spell/cast/steps/tested-resolution';
import { castChoice } from '@/lib/utils/battle/spell/pay/choice';
import { castResourceOf } from '@/lib/utils/battle/spell/pay/resource';
import {
    peekInlineGrant,
    withInlineDefinition,
} from '@/lib/utils/battle/spell/source/inline-grant';
import { prepareLongCast } from '@/lib/utils/battle/spell/source/long-cast';
import { toCastableSpell } from '@/lib/utils/battle/spell/to-castable';
import {
    BattleAccessError,
    BattleRuleError,
    ruleErrorOf,
    systemEvent,
} from '@/lib/utils/battle/store';
import { assertCanAct } from '@/lib/utils/battle/turn';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
export function assertSpellRequestAllowed(
    ctx: BattleMutationContext,
    data: SpellRequestData,
    definition: SpellDefinition
) {
    if (definition.executionMode === 'manual' && !data.cancelCasting)
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_SPELL_CONFIGURE_OR_MANUAL
        );

    if (
        !data.cancelCasting &&
        !optionInRange(definition.effects, data.optionIndex)
    )
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_SPELL_OPTION_REQUIRED
        );

    if (data.legendaryKey && !ctx.isDM)
        throw new BattleAccessError(403, API_ERRORS.BATTLE_LEGENDARY_DM_ONLY);

    if (data.legendaryKey && (data.free || data.slotKey))
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_LEGENDARY_CAST_NO_SLOT
        );
}

export function cancelCast(
    ctx: BattleMutationContext,
    order: BattleParticipant[],
    caster: BattleParticipant
): MutationResult {
    const dropped = ruleSystemOf(ctx.meta.rules).magic.sustain.drop(
        order,
        caster.basicInfo.id,
        textRef('battleLog.concentration.reasons.castCancelled')
    );

    const cleared = updateParticipant(
        dropped.participants,
        caster.basicInfo.id,
        (p) =>
            p.battleData.pendingCast
                ? {
                      ...p,
                      battleData: { ...p.battleData, pendingCast: undefined },
                  }
                : p
    );

    return {
        participants: cleared,
        pending: ctx.pending,
        events: [
            systemEvent(
                ctx.scene.round,
                textRef('battleLog.spell.castCancelled', {
                    name: caster.basicInfo.name,
                })
            ),
        ],
    };
}

export async function assertCasterMayCast(
    ctx: BattleMutationContext,
    data: SpellRequestData,
    caster: BattleParticipant,
    spell: Spellcast,
    source: SpellSource,
    serverRolls: boolean
) {
    const { definition } = spell;

    const { legendaryAbility, free, grant } = source;

    const tested =
        !!ruleSystemOf(ctx.meta.rules).magic.tested &&
        !free &&
        !legendaryAbility &&
        !grant;

    if (
        tested &&
        (!definition.casting?.magic ||
            !testedResolutionOk(
                ruleSystemOf(ctx.meta.rules).magic.tested,
                definition.resolution.kind
            ) ||
            definition.cost === 'long')
    )
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_SPELL_SYSTEM_MISMATCH
        );

    const system = await parseSystemInput(
        ctx.meta.rules,
        'castInput',
        data,
        serverRolls || !!data.serverRoll
    );

    if (system)
        ruleSystemOf(ctx.meta.rules).combat.input?.assert(system, {
            kind: 'cast',
            actor: caster,
            free: !!data.free,
            tested,
        });

    const waived = ruleSystemOf(ctx.meta.rules).combat.assertAction?.({
        kind: 'cast',
        actor: caster,
        magic: definition.casting?.magic,
        rules: ctx.meta.rules,
    });

    if (!data.preview && !legendaryAbility)
        assertActionAvailable(
            ctx,
            caster,
            spell,
            free,
            !!grant?.noAction || !!waived
        );

    if (hasEffectMarker(caster, 'disable_spell_casting')) {
        throw new BattleRuleError(
            'action_rejected',
            API_ERRORS.BATTLE_CASTER_CANNOT_CAST
        );
    }

    const gear = gearRefusal(ctx.meta.rules, caster);

    if (gear) throw new BattleRuleError('action_rejected', gear);

    return system;
}

/** What the caster wears forbids casting, in a battle and from the sheet alike */
export const gearRefusal = (rules: Ruleset, caster: BattleParticipant) =>
    proficiencyOf(rules).armorBlocks?.(caster)
        ? API_ERRORS.BATTLE_CASTER_ARMOR_NOT_PROFICIENT
        : null;

export function chooseSlot(
    ctx: BattleMutationContext,
    data: SpellRequestData,
    caster: BattleParticipant,
    spell: Spellcast,
    source: SpellSource
): ChosenSlot {
    const { legendaryAbility, free, grant } = source;

    const resource = castResourceOf(ctx.meta.rules, caster);

    const chosen =
        resource &&
        !free &&
        !legendaryAbility &&
        !grant &&
        data.slotKey &&
        resource.picksSlot(caster)
            ? resource.canCast(
                  caster,
                  castChoice(ctx.meta.rules, spell, data.slotKey)
              )
            : null;

    if (chosen && !chosen.ok)
        throw ruleErrorOf(
            'action_rejected',
            castRefusal(ctx.meta.rules, chosen)
        );

    return chosen;
}

export async function loadCastableSpell(
    deps: SpellMutationDeps,
    ctx: BattleMutationContext,
    data: SpellRequestData,
    order: BattleParticipant[]
): Promise<Spellcast> {
    const spellRow = await deps.loadSpell(data.spellId, ctx.scene.campaignId);

    if (!spellRow || spellRow.campaignId !== ctx.scene.campaignId)
        throw new BattleAccessError(404, API_ERRORS.BATTLE_SPELL_NOT_FOUND);

    const inlineGrant = peekInlineGrant(order, data.casterId, data);

    const base = toCastableSpell(spellRow);

    return inlineGrant ? withInlineDefinition(base, inlineGrant) : base;
}

function assertActionAvailable(
    ctx: BattleMutationContext,
    caster: BattleParticipant,
    spell: Spellcast,
    free: boolean,
    noAction = false
): void {
    const { definition } = spell;

    if (definition.cost === 'reaction' && !free) {
        const blocker = reactionsOf(ctx.meta.rules).blocker(
            caster,
            ctx.meta.rules
        );

        if (blocker) throw ruleErrorOf('action_rejected', blocker);
    } else assertCanAct(ctx, caster.basicInfo.id, { skipGate: free });

    // attack and spell share one turn action; a DM free cast does not spend it
    const cost = costOfSpell(definition);

    const block =
        !free && !noAction && cost.kind !== 'reaction'
            ? blockOf(caster, cost, ctx.meta.rules)
            : null;

    if (block)
        throw ruleErrorOf(
            'action_used',
            economyRefusal(
                block,
                cost.kind === 'minor'
                    ? API_ERRORS.BONUS_ACTION_USED
                    : API_ERRORS.ACTION_USED,
                cost,
                ctx.meta.rules
            )
        );

    const restricted = free
        ? null
        : !noAction &&
            fallsInMain(cost, ctx.meta.rules, definition.cost === 'action')
          ? restrictedActionBlock(caster, 'spell', ctx.meta.rules, cost)
          : banishedActionBlock(caster, 'spell');

    if (restricted) throw ruleErrorOf('action_rejected', restricted);
}

export function beginLongCast(
    ctx: BattleMutationContext,
    order: BattleParticipant[],
    caster: BattleParticipant,
    spell: Spellcast,
    data: SpellRequestData,
    opts: {
        grantKey: string | undefined;
        castLevel: number | undefined;
        hasGrant: boolean;
    }
):
    | { result: MutationResult }
    | { caster: BattleParticipant; order: BattleParticipant[] } {
    const resource = castResourceOf(ctx.meta.rules, caster);

    const gate =
        opts.hasGrant || !resource
            ? null
            : resource.canCast(
                  caster,
                  castChoice(
                      ctx.meta.rules,
                      spell,
                      resource.picksSlot(caster) ? data.slotKey : undefined
                  )
              );

    if (gate && !gate.ok)
        throw ruleErrorOf(
            'action_rejected',
            gate.shortage
                ? castRefusal(ctx.meta.rules, gate)
                : API_ERRORS.BATTLE_NO_FREE_SLOT_TO_CAST
        );

    const prepared = prepareLongCast(
        { ...ctx, participants: order },
        caster,
        spell,
        {
            grantKey: opts.grantKey,
            slotKey: data.slotKey,
            castLevel: opts.castLevel,
        },
        data.castingRounds
    );

    if (!prepared.ready)
        return {
            result: {
                participants: prepared.participants,
                pending: ctx.pending,
                events: [prepared.event],
            },
        };

    return {
        caster: prepared.caster,
        order: replaceParticipant(prepared.participants, prepared.caster),
    };
}
