import {
    type Suppression,
    suppressionOf,
} from '@/lib/utils/abilities/engine/effects/suppression';
import type { SuppressionRoll } from '@/lib/utils/battle/spell/cast/state';
import type { Rng } from '@/lib/utils/common/rng';
import type { RuleSystemMagicResource } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';

const slotsLeft = (p: BattleParticipant) =>
    Object.values(p.spellcasting.spellSlots).reduce(
        (sum, s) => sum + s.current,
        0
    );

/** Level-0 casts, DM casts, grants and slotless systems spend no slot: a second spend then changes nothing, so nobody can pay it. */
function canBurnExtraSlot(
    caster: BattleParticipant,
    resource: RuleSystemMagicResource,
    choice: { level: number; slotKey?: string }
): boolean {
    const first = resource.spend(caster, choice);

    if (slotsLeft(first) >= slotsLeft(caster)) return false;

    return (
        resource.canCast(first, choice).ok &&
        slotsLeft(resource.spend(first, choice)) < slotsLeft(first)
    );
}

/** One coin per suppressed cast: heads weakens the spell, tails burns one more slot of the same level (weakens when none is left). */
export function rollSuppression(input: {
    caster: BattleParticipant;
    participants: BattleParticipant[];
    groupId: string | null;
    level: number;
    cost: { resource?: RuleSystemMagicResource; slotKey?: string };
    rng: Rng;
}): SuppressionRoll | undefined {
    const suppression = suppressionOf(
        input.caster,
        input.participants,
        input.groupId
    );

    if (!suppression) return undefined;

    const tails = input.rng() >= 0.5;

    const { resource, slotKey } = input.cost;

    const burn =
        tails &&
        !!resource &&
        canBurnExtraSlot(input.caster, resource, {
            level: input.level,
            slotKey,
        });

    return { fired: burn ? 'slot' : 'weaker', suppression };
}

export const weakerOf = (roll: SuppressionRoll | undefined): Suppression | null =>
    roll?.fired === 'weaker' ? roll.suppression : null;
