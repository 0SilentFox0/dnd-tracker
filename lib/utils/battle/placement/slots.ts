import {
    type ParticipantSide,
    ParticipantSourceType,
    type ParticipantSourceTypeValue,
} from '@/lib/constants/battle';
import { isReservedSlot } from '@/lib/utils/battle/participant/presence/reserve';
import { instancesAbove } from '@/lib/utils/battle/participant/presence/setup-instances';
import type { BattlePreparationParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle/grid';

export interface StartSlot {
    key: string;
    id: string;
    type: ParticipantSourceTypeValue;
    side: ParticipantSide;
    row: number;
    /** Place in its own row */
    index: number;
    /** Instance number in the battle, counted from 1 over all rows of the source */
    number: number;
    reserved: boolean;
}

export const slotKey = (
    type: ParticipantSourceTypeValue,
    id: string,
    index: number
): string => `${type}:${id}#${index}`;

const slotCount = (entry: BattlePreparationParticipant): number =>
    entry.type === ParticipantSourceType.CHARACTER ? 1 : entry.quantity || 1;

const placeableCount = (entry: BattlePreparationParticipant): number => {
    const count = slotCount(entry);

    let placeable = 0;

    while (placeable < count && !isReservedSlot({ ...entry, quantity: count }, placeable)) placeable++;

    return placeable;
};

export function startSlotsOf(
    setup: BattlePreparationParticipant[]
): StartSlot[] {
    const slots: StartSlot[] = [];

    const above = instancesAbove(setup);

    for (const [row, entry] of setup.entries()) {
        const count = slotCount(entry);

        for (let index = 0; index < count; index++) {
            slots.push({
                key: slotKey(entry.type, entry.id, above[row] + index),
                id: entry.id,
                type: entry.type,
                side: entry.side,
                row,
                index,
                number: above[row] + index + 1,
                reserved: isReservedSlot({ ...entry, quantity: count }, index),
            });
        }
    }

    return slots;
}

export function startsBySlot(
    setup: BattlePreparationParticipant[]
): Record<string, GridPoint | null> {
    return Object.fromEntries(
        startSlotsOf(setup).map(({ key, row, index }) => [
            key,
            setup[row].starts?.[index] ?? null,
        ])
    );
}

export function trimStarts(
    entry: BattlePreparationParticipant
): BattlePreparationParticipant {
    if (!entry.starts) return entry;

    const { starts, ...rest } = entry;

    const trimmed = starts.slice(0, placeableCount(entry));

    return trimmed.length > 0 ? { ...rest, starts: trimmed } : rest;
}
