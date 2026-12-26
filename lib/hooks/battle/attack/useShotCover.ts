'use client';

import { useMemo } from 'react';

import { AttackType } from '@/lib/constants/battle';
import { useBattleSceneData } from '@/lib/hooks/battle/scene/context/useBattleScene';
import { useSeenParticipants } from '@/lib/hooks/battle/scene/useSeenParticipants';
import { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
import { shotObstacle } from '@/lib/utils/battle/grid/reach/line-of-fire';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

/** Whether something halves a shot of `attacker`; somebody the viewer does not see is not told of */
export function useShotCover(attacker: BattleParticipant | null) {
    const {
        battle: { map, initiativeOrder: order },
    } = useBattleSceneData();

    const isSeen = useSeenParticipants();

    return useMemo(() => {
        const seen = order.filter((p) => p === attacker || isSeen(p));

        return (attack: BattleAttack, target: BattleParticipant) =>
            !!attacker &&
            attackKindOf(attack.type) === AttackType.RANGED &&
            seen.includes(target) &&
            !!shotObstacle(map, seen, attacker, target);
    }, [map, order, attacker, isSeen]);
}
