import type { CharacterResources } from './character-state';

import type { AbilityKey } from '@/lib/constants/abilities';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import type { SystemData } from '@/lib/utils/rules/systems/slot';

export type SheetRollSubject =
    | { kind: 'check'; skill: SkillKey }
    | { kind: 'check'; ability: AbilityKey }
    | { kind: 'save'; ability: AbilityKey }
    | { kind: 'attack'; attackId: string }
    | { kind: 'damage'; attackId: string; crit?: boolean };

export type SheetTestSubject =
    | { kind: 'test'; characteristic: string }
    | { kind: 'test'; skill: string; spec?: string };

export type SheetRollBody =
    | (SheetRollSubject & { useInspiration?: boolean })
    | (SheetTestSubject & { difficulty?: string; extra?: SystemData });

export type SheetRollResult =
    | SheetD20RollResult
    | SheetDamageRollResult
    | SheetSystemRollResult;

/** A sheet test whose result shape belongs to the rule system */
export interface SheetSystemRollResult {
    kind: 'system';
    data: SystemData;
}

export interface SheetDamageRollResult {
    kind: 'damage';
    label: string;
    dice: { sides: number; value: number }[];
    flat: number;
    total: number;
    crit: boolean;
}

export interface SheetD20RollResult {
    kind: 'check';
    label: string;
    /** The die the system rolled */
    sides: number;
    rolls: number[];
    roll: number;
    mod: number;
    bonus: number;
    total: number;
    mode: 'advantage' | 'disadvantage' | 'normal';
    autoFail: boolean;
    inspirationUsed: boolean;
}

export interface HitDieResult {
    die: number;
    roll: number;
    healed: number;
    hpBefore: number;
    hpAfter: number;
    resources: CharacterResources;
}
