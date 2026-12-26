import type { AttackKind, StaticEffect } from '@/lib/utils/abilities/schema';
import type { Rng } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { DamageStep } from '@/types/battle/actions';
import type { LogLine } from '@/types/text';

export interface ResistanceOptions {
    participants?: BattleParticipant[];
    fromSpell?: boolean;
    attackKind?: AttackKind;
    extra?: StaticEffect[];
    school?: string | null;
    rules?: Ruleset;
    rng?: Rng;
    perTurnSpent?: boolean;
    attacker?: BattleParticipant;
}

/** What turns matches into a number needs the rules: without them percents would be summed. */
export type RuledResistanceOptions = ResistanceOptions & { rules: Ruleset };

export interface ResistanceResult {
    finalDamage: number;
    perTurnSpent?: boolean;
    immunityApplied: boolean;
    resistanceApplied: boolean;
    breakdown: LogLine[];
    steps: DamageStep[];
}
