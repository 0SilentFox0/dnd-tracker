import type { BattleParticipant } from '@/types/battle';

type Placed = { battleData?: Partial<BattleParticipant['battleData']> };

const POSITION_KEYS = [
    'position',
    'turnStartPosition',
    'facing',
    'litUnseen',
    // how far it went is a hint too
    'movementUsed',
] as const;

/** Everything a participant says about its cell */
export function placeOf({
    battleData,
}: BattleParticipant): Partial<BattleParticipant['battleData']> {
    const { airborne } = battleData;

    return {
        ...Object.fromEntries(
            POSITION_KEYS.filter((key) => battleData[key] !== undefined).map(
                (key) => [key, battleData[key]]
            )
        ),
        ...(airborne?.landAt && { airborne }),
    };
}

export function withoutPosition<T extends Placed>(item: T): T {
    const data = item.battleData;

    if (
        !data ||
        !(POSITION_KEYS.some((key) => key in data) || data.airborne?.landAt)
    )
        return item;

    const rest = { ...data };

    for (const key of POSITION_KEYS) delete rest[key];

    if (rest.airborne?.landAt) {
        const { landAt: _landAt, ...airborne } = rest.airborne;

        rest.airborne = airborne;
    }

    return { ...item, battleData: rest };
}
