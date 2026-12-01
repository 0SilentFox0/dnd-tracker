import type { SpellLimitBlock } from './limits';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BattleRuleError } from '@/lib/utils/battle/store';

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
