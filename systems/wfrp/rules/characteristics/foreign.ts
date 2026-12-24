import { foreignKeys, type OwnFields } from '../foreign-keys';
import type { BaseCharacteristics, Characteristics } from './keys';
import { characteristicReaders } from './readers';

const FIELDS: OwnFields<BaseCharacteristics> = {
    base: true,
    advances: true,
    move: true,
    skillAdvances: true,
    fate: true,
    fortune: true,
    extraWounds: true,
    talents: true,
    talentStats: true,
    ledger: true,
    spentArchived: true,
};

const ownFields = (): Record<string, true> => ({
    ...FIELDS,
    ...Object.fromEntries(
        characteristicReaders().map(({ key }) => [key, true as const])
    ),
});

/** `next` with the stored keys the base does not know; use it for every whole write of the column */
export const keepForeign = <T extends Characteristics>(
    stored: unknown,
    next: T
): T => ({ ...foreignKeys(stored, ownFields()), ...next });

export function withoutForeign<T extends object>(characteristics: T): T {
    const own = ownFields();

    return Object.fromEntries(
        Object.entries(characteristics).filter(([key]) =>
            Object.hasOwn(own, key)
        )
    ) as T;
}
