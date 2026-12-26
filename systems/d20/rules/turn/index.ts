import { d20DropStalePendingCast } from './on-turn-end';

import type { RuleSystemTurn } from '@/lib/utils/rules/systems/types';
import { d20RegenWake } from '@/systems/d20/rules/damage/regen-down';

export const D20_TURN: RuleSystemTurn = {
    onSkippedTurn: [d20RegenWake],
    onTurnEnd: [d20DropStalePendingCast],
};
