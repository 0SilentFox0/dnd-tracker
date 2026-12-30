import { joinLines, textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    isActive,
    mergeParticipants,
} from '@/lib/utils/abilities/engine/core/participants';
import { castOfGrantKey } from '@/lib/utils/battle/cast-tags';
import {
    appendHpChanges,
    fire,
    getP,
    put,
    settleDowned,
} from '@/lib/utils/battle/common/action-flow';
import { applyBalanceDamageMultiplier } from '@/lib/utils/battle/damage/balance-multiplier';
import { spendOwnAction } from '@/lib/utils/battle/economy/access';
import { costOfSpell } from '@/lib/utils/battle/economy/costs';
import { lineText } from '@/lib/utils/battle/log/lines';
import { spendKeepingNew } from '@/lib/utils/battle/participant/own-action';
import { diffAppliedEffects } from '@/lib/utils/battle/spell/applied-effects';
import {
    flatEffects,
    isDamageEffect,
    SPELL_ONLY_KINDS,
} from '@/lib/utils/battle/spell/cast/effect-queries';
import {
    actionOf,
    type SpellCastState,
    spellDiceOf,
} from '@/lib/utils/battle/spell/cast/state';
import { castChoice } from '@/lib/utils/battle/spell/pay/choice';
import { healthSpent } from '@/lib/utils/battle/spell/pay/health';
import { paidLines } from '@/lib/utils/battle/spell/pay/lines';
import { ownPayOf } from '@/lib/utils/battle/spell/pay/own-pay';
import { layerOf } from '@/lib/utils/battle/spell/pay/reader';
import { type CastShare, spendShare } from '@/lib/utils/battle/spell/pay/share';
import { spendGrantMove } from '@/lib/utils/battle/spell/source/grant-move';
import type { CastSpellResult } from '@/lib/utils/battle/types/spell-process';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { RuleSystemMagicResource } from '@/lib/utils/rules/systems/types';
import { isUtilitySpell } from '@/lib/utils/spells/model/execution';
import type { SpellDefinition } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant, SpellGrant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export function spendCastEconomy(
    p: BattleParticipant,
    spell: SpellDefinition,
    src: { isDMCast: boolean; isLegendaryCast?: boolean; grant?: SpellGrant },
    rules: Ruleset
): BattleParticipant {
    if (src.isDMCast || src.isLegendaryCast || src.grant?.noAction) return p;

    return spendOwnAction(p, costOfSpell(spell), rules);
}

export function spendCastCost(
    state: SpellCastState,
    cost: {
        resource?: RuleSystemMagicResource;
        slotKey?: string;
        isDMCast: boolean;
        isLegendaryCast?: boolean;
        grant?: SpellGrant;
        share?: CastShare;
    }
): void {
    let caster = getP(state.flow, state.caster.basicInfo.id);

    const { resource } = cost;

    if (resource && cost.share !== 'none') {
        const choice = castChoice(
            state.flow.ctx.rules,
            state.spell,
            cost.slotKey
        );

        const unpaid = caster;

        const spend = (p: BattleParticipant) =>
            cost.share === 'half'
                ? spendShare(
                      state.flow.ctx.rules,
                      p,
                      state.spell,
                      choice,
                      'half'
                  )
                : resource.spend(p, choice);

        caster = spend(unpaid);

        const paid = resource.paidLevel?.(unpaid, caster, choice) ?? null;

        const layered =
            !!layerOf(unpaid) &&
            !ownPayOf(state.flow.ctx.rules, state.spell);

        // a payment with no price still casts at a level
        const level =
            paid?.level ??
            (layered && state.spell.level > 0 ? state.castLevel : 0);

        if (level > 0)
            state.info = {
                ...state.info,
                slotLevel: level,
                slotKey: paid?.key,
            };

        if (state.suppressionRoll?.fired === 'slot')
            caster = spend(caster);

        if (layered) {
            state.healthSpent = healthSpent(unpaid, caster);
            state.flow.messages.push(
                ...paidLines(
                    unpaid,
                    caster,
                    state.spell.name,
                    state.flow.ctx.rules
                )
            );
        }
    }

    const poolKey = cost.grant?.pool;

    if (!cost.isDMCast && poolKey && (cost.grant?.cost ?? 1) > 0) {
        const usage = caster.battleData.abilityUsage?.[poolKey] ?? {
            battle: 0,
            round: 0,
            turn: 0,
        };

        const amount = cost.grant?.cost ?? 1;

        caster = {
            ...caster,
            battleData: {
                ...caster.battleData,
                abilityUsage: {
                    ...caster.battleData.abilityUsage,
                    [poolKey]: {
                        battle: usage.battle + amount,
                        round: usage.round + amount,
                        turn: usage.turn + amount,
                        lastRound: state.flow.ctx.round,
                    },
                },
            },
        };
    }

    caster = spendKeepingNew(
        caster,
        (p) =>
            spendCastEconomy(
                p,
                state.spell.definition,
                cost,
                state.flow.ctx.rules
            ),
        state.caster.battleData.activeEffects
    );

    caster = spendGrantMove(
        caster,
        cost.grant,
        state.flow.ctx.round,
        state.flow.ctx.rules
    );

    put(state.flow, caster);
}

function fxMeta(
    def: SpellCastState['spell']['definition'],
    sourceEffects: Array<{ kind: string }>
) {
    const effects = flatEffects(def.effects);

    const damage = effects.find(isDamageEffect) as
        | { damageType?: string }
        | undefined;

    return {
        ...(damage?.damageType && { spellDamageType: damage.damageType }),
        spellTargeting: def.targeting.kind,
        spellEffectKinds: [
            ...new Set([
                ...effects.map((e) => e.kind),
                ...sourceEffects
                    .map((e) => e.kind)
                    .filter((k) => SPELL_ONLY_KINDS.has(k)),
            ]),
        ],
    };
}

function settleAllDowned(
    state: SpellCastState,
    before: BattleParticipant[]
): void {
    const casterId = state.caster.basicInfo.id;

    for (const id of state.touchedIds) {
        const prev = findParticipant(before, id);

        if (prev && isActive(prev))
            settleDowned(state.flow, id, id === casterId ? null : casterId);
    }
}

function hpTotals(
    state: SpellCastState,
    before: BattleParticipant[]
): { dealt: number; healed: number; hits: string[] } {
    let dealt = 0;

    const hits: string[] = [];

    let healed = 0;

    for (const id of state.touchedIds) {
        const prev = findParticipant(before, id);

        const now = findParticipant(state.flow.ps, id);

        if (!prev || !now) continue;

        const delta =
            now.combatStats.currentHp -
            prev.combatStats.currentHp +
            (id === state.caster.basicInfo.id ? (state.healthSpent ?? 0) : 0);

        if (delta < 0) {
            dealt -= delta;
            hits.push(`${now.basicInfo.name} ${-delta}`);
        } else healed += delta;
    }

    return { dealt, healed, hits };
}

/** The states before the cast as if the health price had been paid already */
const withoutPrice = (
    { caster, healthSpent: price }: SpellCastState,
    before: BattleParticipant[]
): BattleParticipant[] =>
    price
        ? before.map((p) =>
              p.basicInfo.id === caster.basicInfo.id
                  ? {
                        ...p,
                        combatStats: {
                            ...p.combatStats,
                            currentHp: p.combatStats.currentHp - price,
                        },
                    }
                  : p
          )
        : before;

/** A repeat of a lasting spell (moving its double) is no new spell for it, unless it strikes */
function fireSpellCast(state: SpellCastState): void {
    const { flow, spell, grant } = state;

    const repeated =
        spell.definition.resolution.kind === 'attack'
            ? undefined
            : castOfGrantKey(grant?.key);

    if (repeated)
        flow.ctx = {
            ...flow.ctx,
            ownCasts: [...(flow.ctx.ownCasts ?? []), repeated],
        };

    fire(flow, {
        type: 'spellCast',
        phase: 'after',
        actorId: state.caster.basicInfo.id,
        targetIds: state.targetIds,
        ...state.info,
    });
}

interface FinishInput {
    before: BattleParticipant[];
    targetsBefore: BattleParticipant[];
    allParticipants: BattleParticipant[];
    battleId: string;
    round: number;
    sourceEffects: Array<{ kind: string }>;
    details?: SystemSlot;
    fizzled?: boolean;
    cancelledBy?: string;
}

export function finishSpellAction(
    state: SpellCastState,
    {
        before,
        targetsBefore,
        allParticipants,
        battleId,
        round,
        sourceEffects,
        details,
        fizzled,
        cancelledBy,
    }: FinishInput
): CastSpellResult {
    const { flow, spell, caster } = state;

    const def = spell.definition;

    const casterId = caster.basicInfo.id;

    settleAllDowned(state, before);

    if (!fizzled) fireSpellCast(state);

    const { dealt, healed, hits } = hpTotals(state, before);

    const parts: LogLine[] = [];

    if (dealt > 0)
        parts.push(
            hits.length > 1
                ? textRef('battleActions.spell.captionDamageHits', {
                      dealt,
                      hits: hits.join(', '),
                  })
                : textRef('battleActions.spell.captionDamage', { dealt })
        );

    if (healed > 0)
        parts.push(textRef('battleActions.spell.captionHeal', { healed }));

    const params = { name: caster.basicInfo.name, spell: spell.name };

    const head =
        fizzled && cancelledBy !== undefined
            ? textRef('battleActions.spell.cancelled', {
                  ...params,
                  by: cancelledBy,
              })
            : fizzled
              ? textRef('battleActions.spell.fizzled', params)
              : isUtilitySpell(def)
                ? textRef('abilityText.log.utilityCast', {
                      caster: params.name,
                      spell: params.spell,
                  })
                : parts.length > 0
                  ? textRef('battleActions.spell.castCaption', {
                        ...params,
                        caption: joinLines(parts, ', '),
                    })
                  : textRef('battleActions.spell.cast', params);

    const action = actionOf(
        getP(flow, casterId),
        spell,
        targetsBefore,
        battleId,
        round,
        lineText([head, ...flow.messages], ' | ')
    );

    const applied = diffAppliedEffects(
        before,
        flow.ps,
        targetsBefore.map((t) => t.basicInfo.id)
    );

    const meta = fxMeta(def, sourceEffects);

    const stamp = {
        ...(meta.spellDamageType && { fxElement: meta.spellDamageType }),
        ...(spell.fx?.aura && { fxAura: spell.fx.aura }),
    };

    if (Object.keys(stamp).length > 0) {
        // only the spell's own effects: one applied by a trigger during the cast keeps its own look
        for (const { id, name, targetId } of applied) {
            if (name !== spell.name) continue;

            const target = findParticipant(flow.ps, targetId);

            if (!target) continue;

            put(flow, {
                ...target,
                battleData: {
                    ...target.battleData,
                    activeEffects: target.battleData.activeEffects.map((e) =>
                        e.id === id ? { ...e, ...stamp } : e
                    ),
                },
            });
        }
    }

    Object.assign(action.actionDetails, {
        ...meta,
        ...(applied.length > 0 && { appliedEffects: applied }),
        spellSlotUsed: state.castLevel,
        ...(details && { system: details }),
        ...(cancelledBy !== undefined && { countered: true as const }),
        ...(state.grant?.key && { spellGrantKey: state.grant.key }),
        ...(state.grant?.label && { spellGrantLabel: state.grant.label }),
        ...(state.chosenCastLevel !== undefined && {
            castLevel: state.chosenCastLevel,
        }),
        ...(dealt > 0 && { totalDamage: dealt }),
        ...(healed > 0 && { totalHealing: healed }),
        ...(state.power.breakdown.length > 0 && {
            damageRows: state.power.breakdown,
        }),
        ...(state.saves.length > 0 && { savingThrows: state.saves }),
        ...(state.attacks.length > 0 && { spellAttacks: state.attacks }),
        ...(Object.keys(state.damageSteps).length > 0 && {
            damageSteps: state.damageSteps,
        }),
    });
    appendHpChanges(action, withoutPrice(state, before), flow.ps);

    const spellDamage = flatEffects(def.effects).some(isDamageEffect)
        ? {
              amount: applyBalanceDamageMultiplier(caster, state.power.damage)
                  .damage,
              type: meta.spellDamageType ?? 'magic',
          }
        : undefined;

    return {
        success: true,
        casterUpdated: getP(flow, casterId),
        allParticipantsUpdated: mergeParticipants(allParticipants, flow.ps),
        battleAction: action,
        summons: [...state.summons, ...flow.summons],
        ...(state.transforms.length > 0 && { transforms: state.transforms }),
        messages: flow.messages,
        ...(spellDamage && { spellDamage }),
        ...(spellDiceOf(state) && { spellDice: spellDiceOf(state) }),
        ...(details && { details }),
        ...(fizzled && { fizzled }),
    };
}
