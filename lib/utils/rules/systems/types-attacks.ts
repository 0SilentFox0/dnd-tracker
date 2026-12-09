import type { EquippedArtifactRow } from '@/lib/utils/battle/participant/extract-artifacts';
import type { ExtractedAttack } from '@/lib/utils/battle/types/participant';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleAttack } from '@/types/battle';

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
