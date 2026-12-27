import type { AbilityKey } from '@/lib/constants/abilities';
import type { AttackType } from '@/lib/constants/battle';
import type { EquippedArtifactRow } from '@/lib/utils/battle/participant/sources/extract-artifacts';
import type { ExtractedAttack } from '@/lib/utils/battle/types/participant';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export type AttacksOf = (input: {
    rows: EquippedArtifactRow[];
    rules?: Ruleset;
    characteristics?: unknown;
}) => ExtractedAttack[];

/** Adjusts the extracted attacks by the character's own abilities, once the abilities are resolved */
export type TuneAttacks = (
    attacks: BattleAttack[],
    abilities: readonly ResolvedAbility[]
) => BattleAttack[];

/** An artifact row, or what a list keeps of it */
export interface SecondHandItem {
    slot: string;
    modifiers?: unknown;
}

export interface SecondaryAttackRules {
    allowed(attacker: BattleParticipant): boolean;
    /** Whether this item may be worn in the shield cell as the second weapon; without the hook only shields go there */
    fits?(item: SecondHandItem): boolean;
    ready(attacker: BattleParticipant, rules: Ruleset): boolean;
    /** The attack a request for a second one means; undefined when the participant has none */
    pick(
        attacks: readonly BattleAttack[],
        attackId: string | undefined
    ): BattleAttack | undefined;
    /** Throws when the second attack cannot be made now or with this weapon */
    assert(
        attacker: BattleParticipant,
        attack: BattleAttack,
        rules: Ruleset
    ): void;
    /** Records a main attack so that a second one becomes ready */
    arm(attacker: BattleParticipant, attack: BattleAttack): BattleParticipant;
    /** This second attack is made as part of the Attack action; returns the attacker with the free use spent, or null when the bonus action is needed */
    free?(
        attacker: BattleParticipant,
        attack: BattleAttack,
        round: number
    ): BattleParticipant | null;
}

export interface AttackAbilityResult {
    key: AbilityKey;
    roll: number;
    damage: number;
}

export interface ReachRules {
    /** Cells a melee attack reaches, before the attack's own `reachCells` */
    meleeCells(p: BattleParticipant, attack: BattleAttack): number;
    /** Ranged attacks of this attacker take range and nearby-enemy penalties, thrown melee counts as ranged, and shooting is never blocked by engagement */
    rangedPenalties(p: BattleParticipant): boolean;
}

export interface DamagePartResult {
    dice?: string;
    flat?: number;
}

/** One contribution to the damage of an attack besides its weapon dice and ability modifier */
export type DamagePart = (
    p: BattleParticipant,
    attack: BattleAttack
) => DamagePartResult | null;

export type DamageScaleKind = AttackType | 'magic';

export interface DamageScale {
    damage: number;
    multiplier: number;
    /** Names the scale in the damage breakdown and in its steps */
    label: LogLine;
    step: LogLine;
}
