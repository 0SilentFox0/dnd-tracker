'use client';

import { useText } from '@/lib/i18n/use-text';
import type { BattleParticipant } from '@/types/battle';
import type { TextRef } from '@/types/text';

export function HpFigure({
    participant,
    prefix,
}: {
    participant: BattleParticipant;
    prefix: TextRef | null;
}) {
    const text = useText();

    const { currentHp, maxHp } = participant.combatStats;

    return (
        <>
            {prefix && `${text(prefix)} `}
            {currentHp} / {maxHp}
        </>
    );
}
