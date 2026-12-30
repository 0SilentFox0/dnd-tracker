import { useState } from 'react';

import type { PlayerDraftFormOptions } from './usePlayerDraftForm';

import { useQuizLeaveGuard } from '@/lib/hooks/systems-kit';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { DraftInput } from '@/types/characters';

const typed = ({ name, avatar, background, goals }: DraftInput) =>
    !!name.trim() || !!avatar || !!background?.trim() || !!goals?.length;

/** Asks before the player's unsent work is lost; what the form filled in by itself is not work */
export function useDraftLeaveGuard({
    initial,
    values,
    stepIndex,
    saved,
    answered = false,
}: Pick<PlayerDraftFormOptions, 'initial'> & {
    values: DraftInput;
    stepIndex: number;
    saved: boolean;
    /** Story answers that are not in the draft yet */
    answered?: boolean;
}) {
    const [rolled, setRolled] = useState<DraftInput | null>(null);

    if (initial === 'generate' && !rolled && values.name) setRolled(values);

    const stored = typeof initial === 'object';

    const base = stored ? initial : rolled;

    const changed = base ? !jsonEqual(values, base) : typed(values);

    const waitsForRoll = initial === 'generate' && !rolled;

    useQuizLeaveGuard(
        !waitsForRoll &&
            (changed || answered || (!stored && stepIndex > 0)),
        saved
    );
}
