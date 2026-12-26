import '@/lib/server/systems/registry';
import { checkRollSchema } from '@/lib/schemas/battle/battles';
import { checkRollMutation } from '@/lib/server/battles/mutations/check-roll/check-roll-mutation';
import { openChecksOf } from '@/lib/utils/battle/checks/queue';
import type { BattleParticipant } from '@/types/battle';

/** The number the courage scale has in battle; 0 when the participant has none */
export const courageOf = (p: BattleParticipant): number =>
    p.battleData.scales?.courage?.value ?? 0;

export const hasOpenCheck = (p: BattleParticipant): boolean =>
    openChecksOf(p).length > 0;

/** Answers every open check with server dice; undefined when there is none */
export function openCheckRolls(participants: readonly BattleParticipant[]) {
    const rolls = participants.flatMap((p) =>
        openChecksOf(p).map((c) => ({
            participantId: p.basicInfo.id,
            checkId: c.id,
            dice: 'auto' as const,
        }))
    );

    return rolls.length ? { rolls } : undefined;
}

// a function, so that loading this module takes no writer: the guard of the script runs first
export function checkRollAction() {
    return {
        access: 'member' as const,
        requireStatus: 'active' as const,
        allowWhileAwaitingDm: true,
        allowWhileCheckPending: true,
        allowWhileCritPending: true,
        schema: checkRollSchema,
        mutate: checkRollMutation,
    };
}
