import type { ParticipantSide, ParticipantSourceTypeValue } from '@/lib/constants/battle';
import { isReservedSlot } from '@/lib/utils/battle/participant/reserve';
import type { BattlePreparationParticipant } from '@/types/battle';
import type { GridPoint } from '@/types/battle-grid';

export interface StartSlot {
    key: string;
    id: string;
    type: ParticipantSourceTypeValue;
    side: ParticipantSide;
    index: number;
    reserved: boolean;
}

export const slotKey = (
    type: ParticipantSourceTypeValue,
    id: string,
    index: number
): string => `${type}:${id}#${index}`;

export function startSlotsOf(
    setup: BattlePreparationParticipant[]
): StartSlot[] {
    const slots: StartSlot[] = [];

    for (const entry of setup) {
        const count = entry.type === 'character' ? 1 : entry.quantity || 1;

        for (let index = 0; index < count; index++) {
            slots.push({
                key: slotKey(entry.type, entry.id, index),
                id: entry.id,
                type: entry.type,
                side: entry.side,
                index,
                reserved: isReservedSlot(entry, index),
            });
        }
    }

    return slots;
}

export function startsBySlot(
    setup: BattlePreparationParticipant[]
): Record<string, GridPoint | null> {
    const out: Record<string, GridPoint | null> = {};

    for (const slot of startSlotsOf(setup)) {
        const entry = setup.find(
            (e) => e.id === slot.id && e.type === slot.type
        );

        out[slot.key] = entry?.starts?.[slot.index] ?? null;
    }

    return out;
}

export function trimStarts(
    entry: BattlePreparationParticipant
): BattlePreparationParticipant {
    if (!entry.starts) return entry;

    const { starts, ...rest } = entry;

    const trimmed = starts.slice(0, entry.quantity ?? 1);

    return trimmed.length > 0 ? { ...rest, starts: trimmed } : rest;
}
