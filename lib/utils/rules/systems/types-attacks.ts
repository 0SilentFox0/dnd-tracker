import type { EquippedArtifactRow } from '@/lib/utils/battle/participant/extract-artifacts';
import type { ExtractedAttack } from '@/lib/utils/battle/types/participant';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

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
    ready(attacker: BattleParticipant): boolean;
    /** The attack a request for a second one means; undefined when the participant has none */
    pick(
        attacks: readonly BattleAttack[],
        attackId: string | undefined
    ): BattleAttack | undefined;
    /** Throws when the second attack cannot be made now or with this weapon */
    assert(attacker: BattleParticipant, attack: BattleAttack): void;
    /** Records a main attack so that a second one becomes ready */
    arm(attacker: BattleParticipant, attack: BattleAttack): BattleParticipant;
    /** This second attack is made as part of the Attack action; returns the attacker with the free use spent, or null when the bonus action is needed */
    free?(
        attacker: BattleParticipant,
        attack: BattleAttack,
        round: number
    ): BattleParticipant | null;
}
