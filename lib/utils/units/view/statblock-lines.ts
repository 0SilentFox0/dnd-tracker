import { MONSTER_SENSE_KEYS } from '@/lib/constants/content/monster';
import type { UnitSenseKind, UnitStatblock } from '@/types/content/units';

export type MovementKey = 'fly' | 'swim' | 'climb' | 'burrow';

const MOVEMENT_KEYS: readonly MovementKey[] = ['fly', 'swim', 'climb', 'burrow'];

export function statblockSenses(block: UnitStatblock): {
    list: Array<{ key: UnitSenseKind; value: number }>;
    passivePerception: number | null;
} {
    return {
        list: MONSTER_SENSE_KEYS.flatMap((key) => {
            const value = block.senses?.[key];

            return value === undefined ? [] : [{ key, value }];
        }),
        passivePerception: block.senses?.passivePerception ?? null,
    };
}

export function statblockMovement(block: UnitStatblock): {
    list: Array<{ key: MovementKey; value: number }>;
    hover: boolean;
} {
    return {
        list: MOVEMENT_KEYS.flatMap((key) => {
            const value = block.movement?.[key];

            return value === undefined ? [] : [{ key, value }];
        }),
        hover: !!block.movement?.hover,
    };
}
