import { bonus } from '../characteristics/derive';
import { participantChars } from './participant';

import { isActive } from '@/lib/utils/battle/kit';
import type { BattleParticipant } from '@/types/battle';

export interface MartyrRedirect {
    guardian: BattleParticipant;
    soakBonus: number;
}

/** Martyr (p226): the grant's caster suffers the target's damage, adding Fellowship Bonus to Toughness Bonus */
export function martyrRedirect(
    target: BattleParticipant,
    participants: readonly BattleParticipant[] | undefined,
    exceptId?: string
): MartyrRedirect | undefined {
    if (!participants) return undefined;

    for (const e of target.battleData.activeEffects) {
        const id = e.granted?.casterId;

        if (
            !id ||
            id === target.basicInfo.id ||
            id === exceptId ||
            !e.granted?.abilities.some((a) =>
                a.effects.some((x) => (x.kind as string) === 'wfrpMartyr')
            )
        )
            continue;

        const guardian = participants.find((p) => p.basicInfo.id === id);

        if (guardian && isActive(guardian))
            return {
                guardian,
                soakBonus: bonus(participantChars(guardian), 'fel'),
            };
    }

    return undefined;
}
