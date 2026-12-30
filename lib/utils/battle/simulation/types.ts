import type { Spell } from '@prisma/client';

import type { Ruleset } from '@/lib/utils/rules/schema';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleParticipant } from '@/types/battle';

export interface SimSide {
    rules: Ruleset;
    /** Built, boosted, with auras; the ids are the same on both sides */
    fighters: BattleParticipant[];
    inputs: { attackInput?: SystemSlot; castInput?: SystemSlot };
}

export interface SimPack {
    stored: SimSide;
    /** Null: the draft changes nothing */
    draft: SimSide | null;
    spells: Spell[];
    /** id = basicInfo.id */
    heroes: { id: string; name: string }[];
    enemies: { unitId: string; name: string; quantity: number }[];
}

export interface SimBattle {
    won: boolean;
    finished: boolean;
    rounds: number;
    heroes: { id: string; down: boolean; damage: number; hpShare: number }[];
    /** Set only when a window could not be answered; tests expect none */
    dropped?: number;
}

/** Battles of both sides, played or still arriving; `draft` stays empty without a draft */
export interface SimBattles {
    stored: SimBattle[];
    draft: SimBattle[];
}

export interface SideSummary {
    battles: number;
    unfinished: number;
    winRate: number;
    rounds: number;
    standing: number;
    heroes: { id: string; downRate: number; damage: number; hpShare: number }[];
}

export interface SimReport {
    stored: SideSummary;
    draft: SideSummary | null;
    /** `better` / `worse` speak of wins only; `shorter` / `longer`: wins alike, rounds not */
    verdict:
        'better' | 'worse' | 'shorter' | 'longer' | 'same' | 'untouched' | null;
    stopped: 'time' | 'user' | null;
}

export type MoveKind = 'check' | 'bonus' | 'ability' | 'spell' | 'attack';

export interface SimMove {
    kind: MoveKind;
    body: object;
}

export interface TacticView {
    actor: BattleParticipant;
    order: BattleParticipant[];
    round: number;
    rules: Ruleset;
    spells: ReadonlyMap<string, Spell>;
}
