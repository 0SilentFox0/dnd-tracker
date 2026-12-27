import { MagicPoolBar } from './MagicPoolBar';

import { useMagicPool } from '@/lib/hooks/battle';
import type { BattleParticipant } from '@/types/battle';

/** Reads the scene itself, so a closed window around it does not follow every delta */
export function CasterMagicPool({
    participant,
    className,
}: {
    participant: BattleParticipant | null;
    className?: string;
}) {
    const pool = useMagicPool(participant);

    return pool && <MagicPoolBar {...pool} className={className} />;
}
