import { toReserve } from '@/lib/utils/battle/participant/presence/reserve';
import type { BattleParticipant } from '@/types/battle';

export { isReservedSlot } from '@/lib/utils/battle/participant/presence/reserve';

export function partitionReserve(
    slots: { reserved: boolean }[],
    built: BattleParticipant[]
): { field: BattleParticipant[]; reserve: BattleParticipant[] } {
    const field: BattleParticipant[] = [];

    const reserve: BattleParticipant[] = [];

    built.forEach((p, i) =>
        slots[i]?.reserved ? reserve.push(toReserve(p)) : field.push(p)
    );

    return { field, reserve };
}
