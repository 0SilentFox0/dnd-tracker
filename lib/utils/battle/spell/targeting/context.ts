import type {
    SpellMapContext,
    SpellRef,
} from '@/lib/utils/battle/spell/targeting/types';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

export interface TargetingCtx {
    ps: BattleParticipant[];
    caster: BattleParticipant;
    spell: SpellRef;
    chosenIds: string[];
    mapCtx?: SpellMapContext;
    map: BattleMapConfig | null;
    live: { map: BattleMapConfig; rules: Ruleset } | null;
    picked: BattleParticipant[];
}
