import { useMemo } from 'react';

import type {
    BattleSceneData,
    BattleSceneValue,
} from '@/lib/hooks/battle/types';

export function useBattleSceneDataValue(
    value: BattleSceneValue
): BattleSceneData {
    const {
        campaignId,
        battleId,
        battle,
        viewer,
        turn,
        roster,
        awaiting,
        effects,
        dmControl,
        select,
        clickParticipant,
        openParticipant,
        readBattle,
        tileChunks,
        tileVersion,
    } = value;

    return useMemo(
        () => ({
            campaignId,
            battleId,
            battle,
            viewer,
            turn,
            roster,
            awaiting,
            effects,
            dmControl,
            select,
            clickParticipant,
            openParticipant,
            readBattle,
            tileChunks,
            tileVersion,
        }),
        [
            campaignId,
            battleId,
            battle,
            viewer,
            turn,
            roster,
            awaiting,
            effects,
            dmControl,
            select,
            clickParticipant,
            openParticipant,
            readBattle,
            tileChunks,
            tileVersion,
        ]
    );
}
