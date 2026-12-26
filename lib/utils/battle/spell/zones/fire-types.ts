import type {
    AbilityRunContext,
    Rng,
} from '@/lib/utils/abilities/engine/core/types';
import type { CastTag } from '@/lib/utils/battle/cast-tags';
import type { Ruleset } from '@/lib/utils/rules';
import type { ZoneTrigger } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export type TriggerKind =
    | 'onEnter'
    | 'onTurnStart'
    | 'onExit'
    | 'onTurnEnd'
    | 'onRound'
    | 'onMove';

export interface ZoneCtx {
    map?: BattleMapConfig | null;
    round: number;
    rng: Rng;
    rules: Ruleset;
    ownCasts?: AbilityRunContext['ownCasts'];
}

export interface FireSource {
    casterId: string;
    spellId: string;
    spellName: string;
    dc?: number;
    side: 'enemies' | 'allies' | 'all';
    concentrationOf?: CastTag;
    hitKey: string;
    excludeId?: string;
    attackBonus?: number;
    anchorId?: string;
    dice?: string;
    zoneId?: string;
    /** Where an explosion starts; a standing zone has none, so terrain gives no cover from it */
    origin?: GridPoint[];
}

export interface Fired {
    participants: BattleParticipant[];
    messages: LogLine[];
    failed: boolean;
    map?: BattleMapConfig;
}

export interface ZoneHit {
    src: FireSource;
    trigger: ZoneTrigger;
    target: BattleParticipant;
    owner: BattleParticipant;
    ctx: ZoneCtx;
}

/** Participants and log so far: every check and effect of one firing writes into it. */
export interface ZoneRun {
    participants: BattleParticipant[];
    messages: LogLine[];
}
