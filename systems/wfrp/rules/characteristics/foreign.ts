import { foreignKeys, type OwnFields } from '../foreign-keys';
import type { Characteristics } from './keys';

const FIELDS: OwnFields<Characteristics> = {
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
    career: true,
    downtime: true,
    corruption: true,
};

/** `next` with the stored keys the base does not know; use it for every whole write of the column */
export const keepForeign = <T extends Characteristics>(
    stored: unknown,
    next: T
): T => ({ ...foreignKeys(stored, FIELDS), ...next });

export const withoutForeign = <T extends object>(characteristics: T): T =>
    Object.fromEntries(
        Object.entries(characteristics).filter(([key]) =>
            Object.hasOwn(FIELDS, key)
        )
    ) as T;
