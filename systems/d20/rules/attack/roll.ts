import { D20_PROFICIENCY } from '../saves';
import { D20_REACH, d20AttackAbility } from './ability';

import {
    type AttackRollResult,
    type CritPicker,
    critThresholdOf,
    forcedRollMode,
    rollDiceBonuses,
    rollModeReasonsOf,
    type Ruleset,
    type StaticEffect,
    suppressionFilter,
    withSelf,
} from '@/lib/utils/battle/kit';
import { rollDie } from '@/lib/utils/common/dice';
import { pick, rngOf } from '@/lib/utils/common/rng';
import { attackBonusOf, attackDiceOf, type AttackMathSystem, type RollMode } from '@/lib/utils/systems-kit/battle';
import { d20CritCatalog } from '@/systems/d20/rules/crit/catalog';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { CriticalEffect, CritKind } from '@/types/battle/crits';
import type { BattleMapConfig } from '@/types/battle/grid';

export const D20_MATH: AttackMathSystem = {
    abilityOf: (p, attack, participants = [p]) =>
        d20AttackAbility(p, attack, participants),
    training: D20_PROFICIENCY,
    reach: D20_REACH,
};

interface AttackRollOpts {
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

/** The second d20 of advantage or disadvantage: the player's die, else one the server rolls */
function withSecondDie(
    first: number,
    { mode, manual }: { mode: RollMode; manual: boolean },
    entered: { advantage?: number; disadvantage?: number },
    rng: AttackRollOpts['rng']
): { chosen: number; second?: AttackRollResult['secondRoll'] } {
    if (mode === 'normal') return { chosen: first };

    const value = entered[mode] ?? rollDie(20, rng);

    return {
        chosen: (mode === 'advantage' ? Math.max : Math.min)(first, value),
        second: {
            mode,
            value,
            serverRolled: entered[mode] === undefined,
            ...(manual && { manual }),
        },
    };
}

function critEffectOf(
    kind: CritKind,
    actorId: string,
    opts: AttackRollOpts
): CriticalEffect | undefined {
    if (opts.crit)
        return opts.crit({
            source: 'attack',
            kind,
            actorId,
            targetId: opts.targetId ?? '',
        });

    return pick(
        rngOf(opts),
        d20CritCatalog(opts.rules).effects('attack', kind)
    );
}

export type D20AttackRoll = AttackRollResult &
    Required<
        Pick<AttackRollResult, 'isCriticalFail' | 'advantageUsed' | 'chosenD20'>
    >;

export function calculateAttackRoll(
    attacker: BattleParticipant,
    attack: BattleAttack,
    d20Roll: number,
    advantageRoll: number | undefined,
    disadvantageRoll: number | undefined,
    opts: AttackRollOpts
): D20AttackRoll {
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

    const critThreshold = critThresholdOf(
        opts.rules,
        participants,
        attacker.basicInfo.id,
        opts.extra
    );

    const { chosen, second } = withSecondDie(
        d20Roll,
        { mode, manual: !forced.forced },
        { advantage: advantageRoll, disadvantage: disadvantageRoll },
        opts.rng
    );

    const isCriticalFail = c.fumbleOn > 0 && chosen <= c.fumbleOn;

    const isCritical = !isCriticalFail && chosen >= critThreshold;

    const criticalEffect =
        c.effects && (isCritical || isCriticalFail)
            ? critEffectOf(
                  isCritical ? 'success' : 'fail',
                  attacker.basicInfo.id,
                  opts
              )
            : undefined;

    return {
        isHit: !isCriticalFail,
        isCritical,
        isCriticalFail,
        totalAttackValue: chosen + attackBonus + dice.total,
        attackBonus,
        criticalEffect,
        advantageUsed: mode === 'advantage',
        chosenD20: chosen,
        ...(dice.rolls.length > 0 && { bonusDice: dice.rolls }),
        ...(second && { secondRoll: second }),
    };
}
