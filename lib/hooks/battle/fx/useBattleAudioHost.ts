'use client';

import { useMemo } from 'react';

import { getBattleAudio, sendBattleAudio } from '@/lib/api/battle-audio';
import { BattleStatus } from '@/lib/constants/battle';
import type { AudioHost } from '@/lib/hooks/audio';
import {
    useBattleSceneChrome,
    useBattleSceneData,
} from '@/lib/hooks/battle/scene/context/useBattleScene';
import { battleKeys } from '@/lib/hooks/battles';
import type { BattleAudioCommand } from '@/types/media/audio';

export function useBattleAudioHost(): AudioHost {
    const {
        campaignId,
        battleId,
        battle,
        viewer: { isDM, readOnly },
    } = useBattleSceneData();

    const {
        toast: { show },
        playerView,
    } = useBattleSceneChrome();

    // after a reset the player keeps the last track: the DM's changes no longer reach them until the start
    const waiting =
        !playerView.available && battle.status === BattleStatus.PREPARED;

    return useMemo(
        () => ({
            campaignId,
            isDM,
            readOnly,
            silent: waiting,
            queryKey: battleKeys.audio(campaignId, battleId),
            seed: battle.audio,
            fetch: () => getBattleAudio(campaignId, battleId),
            send: (cmd: BattleAudioCommand) =>
                sendBattleAudio(campaignId, battleId, cmd),
            onFailure: show,
        }),
        [campaignId, battleId, isDM, readOnly, waiting, battle.audio, show]
    );
}
