'use client';

import { useDmRow } from '@/components/battle/dm/tools/dm-row-store';
import { ParticipantActions } from '@/components/battle/dm/tools/ParticipantActions';
import { useDmToolsMode, useDmToolsUsage } from '@/lib/hooks/battle';
import type { BattleParticipant } from '@/types/battle';

export function BubbleDmActions({
    participant,
}: {
    participant: BattleParticipant;
}) {
    const row = useDmRow();

    const { mode } = useDmToolsMode();

    const inUse = useDmToolsUsage();

    if (!row) return null;

    return (
        <ParticipantActions
            participant={participant}
            handlers={row}
            mode={mode}
            inUse={inUse}
            layout="popover"
        />
    );
}
