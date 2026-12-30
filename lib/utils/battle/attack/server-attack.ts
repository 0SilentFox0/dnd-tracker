import { buildOffTurnAction, type BuildOffTurnParams } from './process/actions';
import { activeEffectIds, consumeAttackEffects } from './consume-effects';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { dynamicTextRef, textRef } from '@/lib/i18n/translate/text-ref';
import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import { applyRollUses } from '@/lib/utils/abilities/engine/core/run/usage';
import { ContentError } from '@/lib/utils/api/content-error';
import type { ServerLabelType } from '@/lib/utils/battle/action-types';
import { actionTypeVocab } from '@/lib/utils/battle/action-types';
import {
    applyCriticalEffect,
    critFlavorOf,
} from '@/lib/utils/battle/attack/crit/critical';
import {
    critDamageRolls,
    critDoublesDice,
} from '@/lib/utils/battle/attack/crit/dice';
import { effectiveAttack } from '@/lib/utils/battle/attack/effective-attack';
import { resolveHit } from '@/lib/utils/battle/attack/process/hit/hit';
import { spendRidersOnMiss } from '@/lib/utils/battle/attack/process/hit/rider';
import {
    type ActionFlow,
    appendHpChanges,
    getP,
    put,
} from '@/lib/utils/battle/common/action-flow';
import {
    attackDamageParts,
    damageDiceSlots,
} from '@/lib/utils/battle/damage/attack-parts';
import type { AttackRollResult } from '@/lib/utils/battle/types/attack';
import { parseDiceLenient, rollGroups } from '@/lib/utils/common/dice';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { ResolveAttackCtx } from '@/lib/utils/rules/systems/types';
import type { BattleAttack } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { TextRef } from '@/types/text';

type CoreLabel = 'readied' | 'legendary';

export type ServerAttackLabel = CoreLabel | ServerLabelType;

const CORE_LABELS: Record<CoreLabel, { title: TextRef; noun: TextRef }> = {
    readied: {
        title: textRef('battleLog.offTurn.titles.readied'),
        noun: textRef('battleLog.offTurn.nouns.readied'),
    },
    legendary: {
        title: textRef('battleLog.offTurn.titles.legendary'),
        noun: textRef('battleLog.offTurn.nouns.legendary'),
    },
};

function labelsOf(label: ServerAttackLabel): { title: TextRef; noun: TextRef } {
    if (label in CORE_LABELS) return CORE_LABELS[label as CoreLabel];

    const keys = actionTypeVocab().find((e) => e.id === label)?.label;

    if (!keys) throw new Error(`no log label for server attack "${label}"`);

    return {
        title: dynamicTextRef(keys.title),
        noun: dynamicTextRef(keys.noun),
    };
}

export interface ServerAttackInput {
    flow: ActionFlow;
    attackerId: string;
    targetId: string;
    attack: BattleAttack;
    currentRound: number;
    battleId: string;
    rng: () => number;
    bonusPercent?: number;
    label: ServerAttackLabel;
    entered?: EnteredStrike;
}

/** What a person rolled for an attack outside the own turn; anything left out is rolled here */
export type EnteredStrike = Pick<
    ResolveAttackCtx,
    'manualRoll' | 'roll' | 'system'
> & { damageRolls?: number[] };

// the client may not know about a crit, so one set of dice is enough and the second is rolled here
function enteredDice(
    rolls: number[],
    slots: readonly number[],
    doubled: boolean
): number[] {
    const sets = rolls.length / slots.length;

    if (
        (sets !== 1 && sets !== 2) ||
        rolls.some((value, i) => value > slots[i % slots.length])
    )
        throw new ContentError(API_ERRORS.CHECK_DICE_INVALID, 400);

    return rolls.slice(0, slots.length * (doubled ? 2 : 1));
}

function rollDamageDice(
    input: ServerAttackInput,
    critical: boolean
): { rolled: number[]; slots: number[] } {
    const { flow, attack, rng, entered } = input;

    const attacker = getP(flow, input.attackerId);

    const { formula } = attackDamageParts(attacker, attack, flow.ctx.rules);

    const slots = damageDiceSlots(attacker, attack, flow.ctx.rules);

    const doubled = critDoublesDice(flow.ctx.rules, critical);

    const sent = slots.length ? entered?.damageRolls : undefined;

    const single = attack.noLevelDice
        ? []
        : sent
          ? enteredDice(sent, slots, doubled)
          : rollGroups(parseDiceLenient(formula).groups, rng);

    return {
        rolled: doubled
            ? critDamageRolls({ formula, rolls: single, rng }).rolls
            : single,
        slots: doubled ? [...slots, ...slots] : slots,
    };
}

function judgeServer(
    flow: ActionFlow,
    input: Pick<
        ServerAttackInput,
        | 'attackerId'
        | 'targetId'
        | 'attack'
        | 'rng'
        | 'label'
        | 'currentRound'
        | 'entered'
    >
): { roll: AttackRollResult; targetAC: number; isHit: boolean } {
    const { attackerId, targetId } = input;

    const r = ruleSystemOf(flow.ctx.rules).combat.resolveAttack({
        attacker: getP(flow, attackerId),
        target: getP(flow, targetId),
        attack: input.attack,
        participants: flow.ps,
        rules: flow.ctx.rules,
        rng: input.rng,
        sceneState: flow.sceneState,
        map: flow.ctx.map,
        crit: flow.ctx.crit,
        round: input.currentRound,
        offTurn: { noun: labelsOf(input.label).noun },
        manualRoll: input.entered?.manualRoll,
        roll: input.entered?.roll,
        system: input.entered?.system,
    });

    if (r.scene) flow.sceneState = r.scene;

    flow.ps = applyRollUses(flow.ps, r.uses, input.currentRound);

    flow.messages.push(...r.lines);

    if (r.attackRoll.isCriticalFail && r.attackRoll.criticalEffect)
        put(
            flow,
            applyCriticalEffect(
                getP(flow, attackerId),
                r.attackRoll.criticalEffect,
                input.currentRound,
                flow.ctx.rules,
                { offTurn: true }
            )
        );

    return {
        roll: r.attackRoll,
        targetAC: r.defenseValue ?? 0,
        isHit: r.isHit,
    };
}

export function resolveServerAttack(raw: ServerAttackInput): {
    battleAction: BattleAction;
    hit: boolean;
    downed: boolean;
} {
    const attack = effectiveAttack(getP(raw.flow, raw.attackerId), raw.attack);

    const input = { ...raw, attack };

    const {
        flow,
        attackerId,
        targetId,
        currentRound: round,
        battleId,
        rng,
        label,
    } = input;

    const before = flow.ps;

    const existedBefore = activeEffectIds(before);

    const { roll, targetAC, isHit } = judgeServer(flow, input);

    let hit: BuildOffTurnParams['hit'] = null;

    if (isHit) {
        const { rolled, slots } = rollDamageDice(input, roll.isCritical);

        const adjusted = ruleSystemOf(
            flow.ctx.rules
        ).combat.attack?.adjustDamageDice?.({
            participants: flow.ps,
            attackerId,
            targetId,
            attack,
            rolls: rolled,
            slots,
            rng,
            round,
            map: flow.ctx.map,
            rules: flow.ctx.rules,
        });

        if (adjusted) {
            flow.messages.push(...adjusted.lines);
            flow.ps = applyRollUses(flow.ps, adjusted.uses, round);
        }

        const damageRolls = adjusted?.rolls ?? rolled;

        const { hitDamage } = resolveHit({
            flow,
            attackerId,
            targetId,
            attack,
            damageRolls,
            attackRoll: roll,
            currentRound: round,
            battleId,
            bonusPercent: input.bonusPercent,
            offTurn: true,
        });

        hit = { damageRolls, hitDamage };
    } else spendRidersOnMiss(flow, { attackerId, attack });

    const crit = roll.isCriticalFail
        ? roll.criticalEffect
        : hit?.hitDamage.criticalEffectApplied;

    const critFlavor = crit
        ? critFlavorOf(
              crit,
              getP(flow, attackerId).basicInfo.name,
              getP(flow, targetId).basicInfo.name,
              { battleId, round, attackerId, targetId, suffix: 'r' }
          )
        : undefined;

    const battleAction = buildOffTurnAction({
        retaliator: getP(flow, attackerId),
        target: getP(flow, targetId),
        attack,
        attackRoll: roll,
        targetAC,
        hit,
        messages: flow.messages,
        battleId,
        currentRound: round,
        critFlavor,
        title: labelsOf(label).title,
        ...(label === 'opportunity' && { type: label }),
        rules: flow.ctx.rules,
    });

    appendHpChanges(battleAction, before, flow.ps);

    flow.ps = consumeAttackEffects(flow.ps, {
        attackerId,
        targetId,
        hit: isHit,
        existedBefore,
    });

    return {
        battleAction,
        hit: isHit,
        downed: !isActive(getP(flow, targetId)),
    };
}
