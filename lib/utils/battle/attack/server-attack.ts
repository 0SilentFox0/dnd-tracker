import { buildOffTurnAction, type BuildOffTurnParams } from './process/actions';
import { activeEffectIds, consumeAttackEffects } from './consume-effects';

import { dynamicTextRef, textRef } from '@/lib/i18n/translate/text-ref';
import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import { applyRollUses } from '@/lib/utils/abilities/engine/core/run/usage';
import type { ServerLabelType } from '@/lib/utils/battle/action-types';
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
import { moduleVocab } from '@/lib/utils/rules/systems/vocab';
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

    const keys = moduleVocab('actionTypes').find((e) => e.id === label)?.label;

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
}

function judgeServer(
    flow: ActionFlow,
    input: Pick<
        ServerAttackInput,
        'attackerId' | 'targetId' | 'attack' | 'rng' | 'label' | 'currentRound'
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
        const formula = attackDamageParts(
            getP(flow, attackerId),
            attack,
            flow.ctx.rules
        ).formula;

        const single = attack.noLevelDice
            ? []
            : rollGroups(parseDiceLenient(formula).groups, rng);

        const doubled = critDoublesDice(flow.ctx.rules, roll.isCritical);

        const rolled = doubled
            ? critDamageRolls({ formula, rolls: single, rng }).rolls
            : single;

        const slots = damageDiceSlots(
            getP(flow, attackerId),
            attack,
            flow.ctx.rules
        );

        const adjusted = ruleSystemOf(
            flow.ctx.rules
        ).combat.attack?.adjustDamageDice?.({
            participants: flow.ps,
            attackerId,
            targetId,
            attack,
            rolls: rolled,
            slots: doubled ? [...slots, ...slots] : slots,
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
