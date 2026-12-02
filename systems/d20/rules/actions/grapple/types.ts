import type { Ruleset } from '@/lib/utils/battle/kit';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

export type RollInput = {
    participants: BattleParticipant[];
    rules: Ruleset;
    rng: () => number;
};

export interface GrappleActionInput extends RollInput {
    actor: BattleParticipant;
    targetId: string;
    map: BattleMapConfig | null;
    round: number;
}

export interface GrappleActionResult {
    participants: BattleParticipant[];
    message: LogLine;
}
