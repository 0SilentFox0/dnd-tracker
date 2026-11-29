import type { AttackType } from '@/lib/constants/battle';
import type { StaticEffect } from '@/types/abilities';

export type ReactionOn = 'hitAgainst' | 'damageTaken';

export interface ReactionTriggerInfo {
    on: ReactionOn;
    attackerId: string;
    targetId: string;
    attackKind?: AttackType;
    spellAttack?: boolean;
    total?: number;
    defense?: number;
    damage?: number;
}

export interface ReactionOption {
    id: string;
    kind: 'spell' | 'ability';
    spellId?: string;
    abilityKey?: string;
    grantKey?: string;
    slotLevels: number[];
    label: string;
}

export type ReactionAnswer = { optionId: string; slotLevel?: number } | 'pass';

export interface ReactionOffer {
    reactorId: string;
    dm: boolean;
    options: ReactionOption[];
    answer?: ReactionAnswer;
}

export interface ShownReaction {
    kind: 'reaction';
    windowId: string;
    actorId: string;
    deadline: string;
    trigger: Omit<ReactionTriggerInfo, 'spellAttack'>;
    offers: ReactionOffer[];
    dmDeciding?: boolean;
}

export interface ChosenReaction {
    reactorId: string;
    optionId: string;
    slotLevel?: number;
}

export interface HiddenReaction {
    action: 'attack' | 'spell';
    request: unknown;
    seed: number;
    serverRolls?: boolean;
    userId: string;
    isDM: boolean;
    key: string;
    reactionChoices: Record<string, ChosenReaction[]>;
    critResume?: {
        choices: Record<string, number>;
        riderChoices?: Record<string, boolean>;
        negateChoices?: Record<string, boolean>;
    };
}

export interface ReactionApplied {
    reacted: string[];
    modifiers: Record<string, StaticEffect[]>;
}
