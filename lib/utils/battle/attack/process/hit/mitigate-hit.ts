import { ruleRow, stepRow, totalRow } from '@/lib/utils/battle/damage/rows';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { MitigateResult } from '@/lib/utils/rules/systems/types';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { DamageRow, DamageStep } from '@/types/battle/actions';
import type { BattleMapConfig } from '@/types/battle/grid';

export interface MitigateHitParams {
    attacker: BattleParticipant;
    target: BattleParticipant;
    attack: BattleAttack;
    attackRoll: {
        isCritical: boolean;
        margin?: number;
        location?: string;
        totalAttackValue?: number;
    };
    weapon: number;
    amount: number;
    participants: BattleParticipant[];
    map?: BattleMapConfig | null;
    offTurn?: boolean;
    rules: Ruleset;
    rng?: () => number;
}

export interface MitigatedHit
    extends Pick<
        MitigateResult,
        'amount' | 'afterHit' | 'attackerUpdate' | 'redirectTo'
    > {
    steps: DamageStep[];
    rows: DamageRow[];
}

/** Null when the system does not mitigate: its damage is final after resistances. */
export function mitigateHit(params: MitigateHitParams): MitigatedHit | null {
    const { attack, rules } = params;

    const { isCritical, margin, location, totalAttackValue } =
        params.attackRoll;

    if (margin === undefined) return null;

    const result = ruleSystemOf(rules).combat.damage({
        rules,
        crit: isCritical,
        hit: {
            attacker: params.attacker,
            target: params.target,
            amount: params.amount,
            weapon: params.weapon + (attack.damageBonus ?? 0),
            margin,
            location: location ?? '',
            attackRoll: totalAttackValue,
            attack,
            map: params.map,
            participants: params.participants,
            rng: params.rng ?? Math.random,
            ...(params.offTurn && { offTurn: true }),
        },
    }).mitigated;

    if (!result) return null;

    let running = 0;

    const steps = result.steps.map<DamageStep>((s) => {
        running += s.value;

        return {
            label: s.label,
            side: s.side,
            kind: 'flat',
            value: s.value,
            after: running,
        };
    });

    const rows = [
        ...result.steps.map((s) =>
            stepRow(s.label, s.value > 0 ? `+${s.value}` : s.value)
        ),
        ruleRow(),
        totalRow(result.totalLabel, result.amount),
    ];

    return {
        amount: result.amount,
        steps,
        rows,
        afterHit: result.afterHit,
        attackerUpdate: result.attackerUpdate,
        ...(result.redirectTo && { redirectTo: result.redirectTo }),
    };
}
