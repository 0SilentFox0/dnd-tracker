import type { ComputeHitDamageResult } from './compute';

import { textRef } from '@/lib/i18n/translate/text-ref';
import type { DamageRow } from '@/types/battle/actions';
import type { LogLine } from '@/types/text';

/** What the abilities of a hit took from the target on top of the hit itself. */
export interface AbilityHit {
    damage: number;
    rows: DamageRow[];
}

export function withAbilityDamage(
    hitDamage: ComputeHitDamageResult,
    { damage, rows }: AbilityHit
): ComputeHitDamageResult {
    const { damageCalculation } = hitDamage;

    return {
        ...hitDamage,
        physicalDamage: hitDamage.physicalDamage + damage,
        totalFinalDamage: hitDamage.totalFinalDamage + damage,
        damageCalculation: {
            ...damageCalculation,
            totalDamage: damageCalculation.totalDamage + damage,
            breakdown: [...damageCalculation.breakdown, ...rows],
        },
    };
}

const ABILITY_HIT_LINE = /^💥 (.+?): .+ −(\d+) HP$/;

const HIT_KEYS: ReadonlySet<string> = new Set([
    'battleLog.maneuver.damage',
    'abilityText.log.damage',
]);

/** An ability hit on the target from a line: a legacy string, or a ref with `{ ability, target, dealt | amount }`. */
function abilityHitOf(
    line: LogLine,
    targetName: string
): { name: LogLine; amount: number } | null {
    if (typeof line === 'string') {
        const match = ABILITY_HIT_LINE.exec(line);

        return match && line.includes(`${match[1]}: ${targetName} −`)
            ? { name: match[1], amount: Number(match[2]) }
            : null;
    }

    const { params } = line;

    if (!HIT_KEYS.has(line.message) || !params || params.target !== targetName)
        return null;

    const { ability } = params;

    return {
        name: typeof ability === 'number' ? String(ability) : ability,
        amount: Number(params.dealt ?? params.amount),
    };
}

export function abilityDamageRows(
    messages: LogLine[],
    targetName: string,
    total: number
): DamageRow[] {
    const rows = messages.flatMap((m) => {
        const hit = abilityHitOf(m, targetName);

        return hit
            ? [
                  {
                      label: textRef('battleLog.damage.rows.abilityHit', {
                          name: hit.name,
                          amount: hit.amount,
                      }),
                      tone: 'note' as const,
                  },
              ]
            : [];
    });

    return rows.length > 0
        ? rows
        : [
              {
                  label: textRef('battleLog.damage.rows.abilityTotal', {
                      total,
                  }),
                  tone: 'note',
              },
          ];
}
