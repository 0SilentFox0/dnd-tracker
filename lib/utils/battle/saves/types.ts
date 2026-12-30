import type { AbilityKey } from '@/lib/constants/abilities';
import type { BonusDieRoll } from '@/lib/utils/abilities/engine/core/dice-bonus';
import type { RollModUse } from '@/lib/utils/abilities/engine/core/run/usage';
import type { SaveSourceTag } from '@/lib/utils/abilities/schema/kinds';
import type { Degree } from '@/lib/utils/battle/common/degree';
import type { RiderPicker } from '@/lib/utils/battle/crit-choice/types';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { HeroClassRow } from '@/types/characters/hero-classes';
import type { LogLine } from '@/types/text';

export type D20Mode = 'advantage' | 'disadvantage' | 'normal';

export type SaveRollMode = D20Mode;

export interface SaveSource {
    tags?: readonly SaveSourceTag[];
    creatureType: string | null | undefined;
    conditions: readonly string[];
}

export interface SaveRollInput {
    target: BattleParticipant;
    ability: AbilityKey;
    dc?: number;
    participants: BattleParticipant[];
    rules: Ruleset;
    rng: () => number;
    presetRoll?: number;
    vsSpell: boolean;
    source: SaveSource;
    advantage?: boolean;
    disadvantage?: boolean;
    autoFail?: boolean;
    /** Cover between the source and the target: counts for a Dexterity save */
    cover?: number;
    rider?: RiderPicker;
    round?: number;
    map?: BattleMapConfig | null;
}

export interface SaveRollResult {
    roll: number;
    rolls: number[];
    mod: number;
    bonus: number;
    total: number;
    success: boolean;
    mode: SaveRollMode;
    autoFail: boolean;
    riderBonus?: number;
    bonusDice?: BonusDieRoll[];
    uses?: RollModUse[];
    rollModLines?: LogLine[];
}

export interface SaveVerdict {
    success: boolean;
    damageFactor: number;
    degree?: Degree;
    /** Replaces the core's log line of the save */
    line?: LogLine;
}

export interface SaveVerdictInput {
    result: SaveRollResult;
    dc?: number;
    onSuccess: 'none' | 'half' | 'full';
    evasive: boolean;
    /** The target turned a failed save into a success after the roll */
    turned: boolean;
    target: BattleParticipant;
    rules: Ruleset;
}

export interface SaveResolution<T> {
    result: T;
    participant: BattleParticipant;
    message: LogLine | null;
}

export type CheckSubject = { skill: SkillKey } | { ability: AbilityKey };

export interface CheckRollInput {
    actor: BattleParticipant;
    subject: CheckSubject;
    participants: BattleParticipant[];
    rules: Ruleset;
    rng: () => number;
    presetRoll?: number;
    advantage?: boolean;
    round?: number;
    needed?: number;
    map?: BattleMapConfig | null;
}

export interface CheckRollResult {
    roll: number;
    rolls: number[];
    mod: number;
    bonus: number;
    total: number;
    mode: D20Mode;
    bonusDice?: BonusDieRoll[];
    uses?: RollModUse[];
    rollModLines?: LogLine[];
}

export interface SaveEndsEntry {
    effectId: string;
    ability: AbilityKey;
    success: boolean;
    degree?: Degree;
    sourceId?: string;
}

export interface SaveEndsResult {
    participant: BattleParticipant;
    messages: LogLine[];
    /** One entry per rolled end-of-turn save; systems without such saves omit it */
    results?: SaveEndsEntry[];
    /** Limited roll-mod uses owned by others (allies' boons) the caller records on the full list */
    uses?: RollModUse[];
}

export interface EffectEndsResult {
    participant: BattleParticipant;
    messages: LogLine[];
    /** null: the effect has no end-save */
    success: boolean | null;
    degree?: Degree;
    uses?: RollModUse[];
}

/** Saving throws the engine asks of a system: zones, effects, spells, maneuvers */
export interface RuleSystemSaves {
    /** The system has no saving throws: a stored one counts as passed */
    absent?: true;
    /** The ability each of the core's own threats is saved with: a burst around the actor, a swallower letting go */
    threat: Record<'burst' | 'regurgitate', AbilityKey>;
    roll(input: SaveRollInput): SaveRollResult;
    /** Save modifier of each ability before proficiency and bonuses; a system without saves reports zeros */
    modifiers(p: BattleParticipant): Record<AbilityKey, number>;
    /** A failed save the target may still turn into a success (legendary resistance) */
    resolve<T extends { success: boolean }>(
        participant: BattleParticipant,
        result: T
    ): SaveResolution<T>;
    /** Absent: pass or fail by the total, half or nothing as the source says */
    verdict?(input: SaveVerdictInput): SaveVerdict;
    bestAbility(
        target: BattleParticipant,
        pair: [AbilityKey, AbilityKey],
        participants: BattleParticipant[],
        rules: Ruleset,
        cover?: number
    ): AbilityKey;
    evasion: {
        has(
            participants: BattleParticipant[],
            target: BattleParticipant
        ): boolean;
        factor(success: boolean, evasive: boolean): number;
    };
    /** End-of-turn saves of effects that end on a success */
    rollEnds(
        p: BattleParticipant,
        participants: BattleParticipant[],
        rules: Ruleset,
        rng: () => number,
        round?: number,
        map?: BattleMapConfig | null
    ): SaveEndsResult;
    /** One end-save of a single effect, outside the end-of-turn pass; absent: the system has none */
    rollEffectEnds?(
        p: BattleParticipant,
        effectId: string,
        participants: BattleParticipant[],
        rules: Ruleset,
        rng: () => number,
        round?: number
    ): EffectEndsResult;
}

/** Armour/weapon lists a participant is trained in, built from classes and granted flags */
export interface RuleSystemProficiency {
    fromClasses(
        classes: readonly (HeroClassRow | null | undefined)[]
    ): { armor: string[]; weapons: string[] } | undefined;
    withGranted(p: BattleParticipant): BattleParticipant;
    /** Proficiency bonus of a participant; a system without one reports 0 */
    bonus(p: BattleParticipant): number;
    /** Absent means every weapon is trained */
    trains?(
        p: BattleParticipant,
        attack: Pick<BattleAttack, 'weaponCategory' | 'traits'>
    ): boolean;
    /** Armour or a shield it is not trained to wear keeps it from casting */
    armorBlocks?(p: BattleParticipant): boolean;
    /** Why the armour worn puts an attack with this ability at disadvantage */
    armorHindrance?(
        p: BattleParticipant,
        ability: () => AbilityKey
    ): LogLine | null;
}
