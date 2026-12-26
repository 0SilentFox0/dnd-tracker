import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    RESTRICTED_ACTION_KINDS,
    type RestrictedActionKind,
} from '@/lib/utils/abilities/schema/kinds';
import { offMapOf } from '@/lib/utils/battle/participant/presence/off-map';
import { REJECT } from '@/lib/utils/battle/store/reject';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export type ActionUse = RestrictedActionKind | 'spell' | 'ability' | 'other';

export const availableActions = (p: BattleParticipant): number =>
    (p.actionFlags.hasUsedAction ? 0 : 1) +
    (p.battleData.pendingExtraActions ?? 0);

export function restrictedOnly(p: BattleParticipant): boolean {
    const r = p.battleData.restrictedActions;

    const available = availableActions(p);

    return !!r && r.left > 0 && available > 0 && r.left >= available;
}

export function banishedActionBlock(
    p: BattleParticipant,
    use: string
): LogLine | null {
    const off = offMapOf(p);

    return off?.mode === 'banish' && off.escape && use !== 'escape'
        ? textRef(REJECT.banishedOnlyEscape)
        : null;
}

export function restrictedActionBlock(
    p: BattleParticipant,
    use: string
): LogLine | null {
    const banished = banishedActionBlock(p, use);

    if (banished) return banished;

    const r = p.battleData.restrictedActions;

    if (!r || !restrictedOnly(p) || (r.only as string[]).includes(use))
        return null;

    return textRef('battleActions.restricted.only', {
        ...Object.fromEntries(
            RESTRICTED_ACTION_KINDS.map((k) => [
                k,
                r.only.includes(k) ? 'yes' : 'no',
            ])
        ),
    });
}

export function grantRestricted(
    p: BattleParticipant,
    n: number,
    only: RestrictedActionKind[]
): BattleParticipant {
    if (n <= 0 || !only.length) return p;

    const r = p.battleData.restrictedActions;

    return {
        ...p,
        battleData: {
            ...p.battleData,
            restrictedActions: {
                only: [...new Set([...(r?.only ?? []), ...only])],
                left: (r?.left ?? 0) + n,
            },
        },
    };
}
