import { CombatStatus } from '@/lib/constants/battle';
import { findParticipant } from '@/lib/utils/battle/kit';
import { wfrpState } from '@/systems/wfrp/rules/state';
import type { BattleParticipant } from '@/types/battle';

/** An ally, alive, not carrying another, other than the rider, and not itself ridden by the rider's own mount chain */
export function canCarry(
    all: BattleParticipant[],
    rider: BattleParticipant,
    mount: BattleParticipant
): boolean {
    if (
        mount.basicInfo.id === rider.basicInfo.id ||
        mount.basicInfo.side !== rider.basicInfo.side ||
        mount.combatStats.status === CombatStatus.DEAD ||
        mount.combatStats.currentHp <= 0 ||
        all.some(
            (p) =>
                p.basicInfo.id !== rider.basicInfo.id &&
                p.combatStats.status !== CombatStatus.DEAD &&
                wfrpState(p).mounted?.mountId === mount.basicInfo.id
        )
    )
        return false;

    const seen = new Set<string>();

    for (
        let id = wfrpState(mount).mounted?.mountId;
        id && !seen.has(id);
        id = wfrpState(findParticipant(all, id) ?? mount).mounted?.mountId
    ) {
        if (id === rider.basicInfo.id) return false;

        seen.add(id);
    }

    return true;
}

export const mountCandidates = (
    all: BattleParticipant[],
    rider: BattleParticipant
): BattleParticipant[] => all.filter((p) => canCarry(all, rider, p));
