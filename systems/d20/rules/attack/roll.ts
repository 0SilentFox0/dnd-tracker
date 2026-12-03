import { D20_PROFICIENCY } from '../saves';
import { D20_REACH, d20AttackAbility } from './ability';

import type { CriticalEffect } from '@/lib/constants/critical-effects';
import { getRandomCriticalEffect } from '@/lib/constants/critical-effects';
import {
    attackBonusOf,
    attackDiceOf,
    type AttackMathSystem,
    forcedRollMode,
    type RollMode,
    rollModeReasonsOf,
} from '@/lib/utils/battle/attack/bonus-math';
import { critThresholdOf } from '@/lib/utils/battle/attack/crit-threshold';
import type { CritPicker } from '@/lib/utils/battle/crit-choice/types';
import {
    rollDiceBonuses,
    type Ruleset,
    type StaticEffect,
    withSelf,
} from '@/lib/utils/battle/kit';
import { suppressionFilter } from '@/lib/utils/battle/spell/suppress';
import type { AttackRollResult } from '@/lib/utils/battle/types/attack';
import { rollDie } from '@/lib/utils/common/dice';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const D20_MATH: AttackMathSystem = {
    abilityOf: (p, attack, participants = [p]) =>
        d20AttackAbility(p, attack, participants),
    proficiencyBonus: D20_PROFICIENCY.bonus,
    reach: D20_REACH,
};

export function calculateAttackRoll(
    attacker: BattleParticipant,
    attack: BattleAttack,
    d20Roll: number,
    advantageRoll: number | undefined,
    disadvantageRoll: number | undefined,
    opts: {
        participants?: BattleParticipant[];
        extra?: StaticEffect[];
        targetId?: string;
        targetExtra?: StaticEffect[];
        rng?: () => number;
        manualMode?: RollMode;
        rules: Ruleset;
        map?: BattleMapConfig | null;
        inspiration?: boolean;
        crit?: CritPicker;
    }
): AttackRollResult {
    const c = opts.rules.criticals;

    const participants = withSelf(opts.participants ?? [], attacker);

    const suppressed = suppressionFilter(
        { map: opts.map, participants, rules: opts.rules },
        attacker
    );

    const attackBonus = attackBonusOf(
        D20_MATH,
        attacker,
        attack,
        participants,
        opts.extra,
        suppressed
    );

    const dice = rollDiceBonuses(
        attackDiceOf(attacker, attack, participants, opts.extra, suppressed),
        opts.rng
    );

    const forced = forcedRollMode(
        rollModeReasonsOf(D20_MATH, attacker, attack, participants, opts)
    );

    // the player's choice applies only when the skills decide nothing
    const mode = forced.forced ? forced.mode : (opts.manualMode ?? 'normal');

    const manual = !forced.forced && mode !== 'normal';

    const critThreshold = critThresholdOf(
        opts.rules,
        participants,
        attacker.basicInfo.id,
        opts.extra
    );

    let finalRoll = d20Roll;

    let advantageUsed = false;

    let secondRoll: AttackRollResult['secondRoll'];

    const rollSecond = () => rollDie(20, opts.rng);

    if (mode === 'advantage') {
        const value = advantageRoll ?? rollSecond();

        secondRoll = {
            mode: 'advantage',
            value,
            serverRolled: advantageRoll === undefined,
            ...(manual && { manual }),
        };
        finalRoll = Math.max(d20Roll, value);
        advantageUsed = true;
    } else if (mode === 'disadvantage') {
        const value = disadvantageRoll ?? rollSecond();

        secondRoll = {
            mode: 'disadvantage',
            value,
            serverRolled: disadvantageRoll === undefined,
            ...(manual && { manual }),
        };
        finalRoll = Math.min(d20Roll, value);
    }

    const totalAttackValue = finalRoll + attackBonus + dice.total;

    const isCriticalFail = c.fumbleOn > 0 && finalRoll <= c.fumbleOn;

    const isCritical = !isCriticalFail && finalRoll >= critThreshold;

    const isHit = !isCriticalFail;

    let criticalEffect: CriticalEffect | undefined;

    if (c.effects && isCritical) {
        criticalEffect = opts.crit
            ? opts.crit({
                  source: 'attack',
                  kind: 'success',
                  actorId: attacker.basicInfo.id,
                  targetId: opts.targetId ?? '',
              })
            : getRandomCriticalEffect('success', opts.rng, c.disabledSuccess);
    } else if (c.effects && isCriticalFail) {
        criticalEffect = opts.crit
            ? opts.crit({
                  source: 'attack',
                  kind: 'fail',
                  actorId: attacker.basicInfo.id,
                  targetId: opts.targetId ?? '',
              })
            : getRandomCriticalEffect('fail', opts.rng, c.disabledFail);
    }

    return {
        isHit,
        isCritical,
        isCriticalFail,
        totalAttackValue,
        attackBonus,
        criticalEffect,
        advantageUsed,
        chosenD20: finalRoll,
        ...(dice.rolls.length > 0 && { bonusDice: dice.rolls }),
        ...(secondRoll && { secondRoll }),
    };
}
