import { isRecord } from '@/lib/utils/common/records/is-record';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { SceneStateReset } from '@/lib/utils/rules/systems/types';
import { D20_SCENE } from '@/systems/d20/rules/public';
import type { PendingMoraleCheckPayload } from '@/systems/morale/rules/check/threshold';
import type { LogLine } from '@/types/text';

interface MoraleSceneState {
    pending: PendingMoraleCheckPayload | null;
}

const parseMessage = (raw: unknown): LogLine => {
    if (typeof raw === 'string') return raw;

    return isRecord(raw) && typeof raw.message === 'string'
        ? { ...raw, message: raw.message }
        : '';
};

const parsePayload = (raw: unknown): PendingMoraleCheckPayload | null => {
    if (
        !isRecord(raw) ||
        typeof raw.participantId !== 'string' ||
        !isRecord(raw.moraleResult)
    )
        return null;

    const result = raw.moraleResult;

    return {
        participantId: raw.participantId,
        d10Roll: typeof raw.d10Roll === 'number' ? raw.d10Roll : 0,
        moraleResult: {
            shouldSkipTurn: result.shouldSkipTurn === true,
            hasExtraTurn: result.hasExtraTurn === true,
            moralePositive: result.moralePositive === true,
            message: parseMessage(result.message),
        },
    };
};

export const MORALE_SCENE = D20_SCENE.extend<MoraleSceneState>(
    'morale',
    (raw) =>
        isRecord(raw) && 'pending' in raw
            ? { pending: parsePayload(raw.pending) }
            : undefined
);

export const pendingMoraleOf = (
    slot: SystemSlot | undefined
): PendingMoraleCheckPayload | null => MORALE_SCENE.read(slot)?.pending ?? null;

/** An empty value is never written into a slot that has none */
export function withPendingMorale(
    slot: SystemSlot | undefined,
    pending: PendingMoraleCheckPayload | null
): SystemSlot | undefined {
    if (!pending && !pendingMoraleOf(slot)) return slot;

    return MORALE_SCENE.write({ pending }, slot);
}

export const resetPendingMorale: SceneStateReset = (slot) =>
    withPendingMorale(slot, null);
