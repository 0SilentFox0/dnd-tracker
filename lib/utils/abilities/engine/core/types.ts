import type { Ability, StaticEffect } from '@/lib/utils/abilities/schema';
import type { Degree } from '@/lib/utils/battle/common/degree';
import type { CritPicker } from '@/lib/utils/battle/crit-choice/types';
import type { ResolvedScaling } from '@/lib/utils/battle/summon/scaling';
import type { Rng } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules';
import type { ResolvedAbility } from '@/types/abilities';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { PendingCheck } from '@/types/battle/checks';
import type {
    AnchoredZoneState,
    BattleMapConfig,
    GridPoint,
} from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export type { Rng };

export interface AbilityRunContext {
    round: number;
    rng: Rng;
    depth?: number;
    map?: BattleMapConfig | null;
    rules: Ruleset;
    crit?: CritPicker;
    aim?: GridPoint;
    /** Set by a zone trigger, so the base can tell its damage from an ability's */
    damageSource?: 'zone';
    /** Casts that are this very action: what they granted waits for the next one */
    ownCasts?: readonly string[];
    /** Preview, simulator and tests only: a check is rolled here instead of queued */
    rollCheck?: (check: PendingCheck) => readonly number[];
    /** Set on the follow-ups of a check branch, so a check cannot ask in a circle */
    inCheckBranch?: true;
    /** Odds only: every rolled check reports how it came out */
    onCheck?(degree: Degree): void;
    /** Only an attack that can be answered passes it: without it an ability that strikes back stays silent */
    onStrikeBack?: (request: StrikeBackRequest) => void;
    /** Only the sites that raise `opportunity` pass it: the free strike is theirs to make */
    onFreeStrike?: (request: FreeStrikeRequest) => void;
}

export type FreeStrikeRequest = Omit<StrikeBackRequest, 'ability'> & {
    ability: Pick<ResolvedAbility, 'key' | 'name' | 'label' | 'limits'>;
};

export interface StrikeBackRequest {
    ownerId: string;
    ability: Pick<
        ResolvedAbility,
        'key' | 'name' | 'label' | 'limits' | 'rolls'
    >;
    usesReaction: boolean;
    /** Striking back is all the ability does, so an unused one costs nothing */
    refundable: boolean;
}

export interface InlineSummon {
    name: string;
    size: 'tiny' | 'small' | 'medium' | 'large' | 'huge';
    ac: number;
    hp: number | null;
    attacks?: Array<{
        name: string;
        attackBonus: number;
        damageDice: string;
        damageType: string;
        range?: string;
    }>;
    multiattack?: number;
    speed?: number;
    abilities?: Ability[];
    zone?: AnchoredZoneState;
    zoneRounds?: number;
}

export interface SummonRequest {
    ownerId: string;
    group?: string;
    tier?: number;
    unitId?: string;
    cloneOf?: string;
    count: number;
    casterLevel?: number;
    spellId?: string;
    inline?: InlineSummon;
    atCell?: GridPoint;
    atTargetId?: string;
    expiresRound?: number;
    concentrationOf?: { casterId: string; castId: string };
    castId?: string;
    scaling?: ResolvedScaling;
    startCondition?: {
        key: string;
        source: ActiveEffect['source'];
        sourceName: LogLine;
    };
    endsWithCaster?: true;
}

export interface AbilityRunResult {
    participants: BattleParticipant[];
    messages: LogLine[];
    actionModifiers: Record<string, StaticEffect[]>;
    fired: string[];
    summons: SummonRequest[];
    /** Unsettled kills of a nested run (depth > 0); the depth-0 caller resolves them. */
    downed?: Downed[];
}

export interface Downed {
    victimId: string;
    actorId: string | null;
}
