import { API_ERRORS } from '@/lib/constants/api-errors';
import { textRef } from '@/lib/i18n/text-ref';
import {
    cooldownLeft,
    poolLeft,
    recordUse,
    withinCountLimits,
} from '@/lib/utils/abilities/engine/core/usage';
import { BattleRuleError } from '@/lib/utils/battle/store';
import type { SpellLimits } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export const spellUsageKey = (spellId: string) => `spell:${spellId}`;

export type SpellLimitBlock =
    | { reason: 'recharge'; min: 4 | 5 | 6 }
    | { reason: 'untilTurn' }
    | { reason: 'exhausted' }
    | { reason: 'cooldown'; rounds: number };

export function spellLimitBlock(
    caster: BattleParticipant,
    spellId: string,
    limits: SpellLimits | undefined,
    round: number
): SpellLimitBlock | null {
    if (!limits) return null;

    const key = spellUsageKey(spellId);

    if (limits.recharge && poolLeft(caster, key) === 0)
        return { reason: 'recharge', min: limits.recharge };

    const used = caster.battleData.abilityUsage?.[key];

    if (limits.perTurn !== undefined && (used?.turn ?? 0) >= limits.perTurn)
        return { reason: 'untilTurn' };

    const { perRound, perBattle, cooldownRounds } = limits;

    if (!withinCountLimits(caster, { key, limits: { perRound, perBattle } }))
        return { reason: 'exhausted' };

    const rounds = cooldownLeft(
        caster,
        { key, limits: { cooldownRounds } },
        round
    );

    return rounds > 0 ? { reason: 'cooldown', rounds } : null;
}

/** With `recharge`, the lazily created pool is rolled by `rechargePools` at the owner's turn start (which also resets perBattle) */
export function recordSpellUse(
    caster: BattleParticipant,
    spellId: string,
    limits: SpellLimits | undefined,
    round: number,
    label: string
): BattleParticipant {
    if (!limits) return caster;

    const key = spellUsageKey(spellId);

    const used = recordUse(caster, key, round);

    if (!limits.recharge || used.battleData.pools?.[key]) return used;

    return {
        ...used,
        battleData: {
            ...used.battleData,
            pools: {
                ...used.battleData.pools,
                [key]: {
                    label,
                    max: 1,
                    rest: null,
                    recharge: limits.recharge,
                },
            },
        },
    };
}

export function spellLimitError(block: SpellLimitBlock): BattleRuleError {
    switch (block.reason) {
        case 'recharge':
            return new BattleRuleError(
                'ability_limit',
                API_ERRORS.SPELL_RECHARGING,
                { min: block.min }
            );
        case 'untilTurn':
            return new BattleRuleError(
                'ability_limit',
                API_ERRORS.SPELL_UNTIL_NEXT_TURN
            );
        case 'exhausted':
            return new BattleRuleError(
                'ability_limit',
                API_ERRORS.BATTLE_USES_EXHAUSTED
            );
        case 'cooldown':
            return new BattleRuleError(
                'ability_limit',
                API_ERRORS.ABILITY_COOLDOWN,
                { rounds: block.rounds }
            );
    }
}

export function spellLimitLine(block: SpellLimitBlock): LogLine {
    switch (block.reason) {
        case 'recharge':
            return textRef('battleWizards.spell.book.limit.recharge', {
                min: block.min,
            });
        case 'untilTurn':
            return textRef('battleWizards.spell.book.limit.untilTurn');
        case 'exhausted':
            return textRef('battleWizards.spell.book.limit.exhausted');
        case 'cooldown':
            return textRef('battleWizards.spell.book.limit.cooldown', {
                rounds: block.rounds,
            });
    }
}
