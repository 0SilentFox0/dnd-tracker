import { ParticipantSourceType } from '@/lib/constants/battle';
import type { BattlePreparationParticipant } from '@/types/battle';

/** How many creatures of the same source stand in the rows above: one unit may fight in several rows, on both sides */
export function instancesAbove(
    setup: readonly Pick<
        BattlePreparationParticipant,
        'id' | 'type' | 'quantity'
    >[]
): number[] {
    const counts = new Map<string, number>();

    return setup.map(({ id, type, quantity }) => {
        const key = `${type}:${id}`;

        const above = counts.get(key) ?? 0;

        counts.set(
            key,
            above +
                (type === ParticipantSourceType.CHARACTER ? 1 : quantity || 1)
        );

        return above;
    });
}
