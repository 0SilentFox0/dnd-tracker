'use client';

import { useMemo } from 'react';

import { getBattleAudio, sendBattleAudio } from '@/lib/api/battle-audio';
import type { AudioHost } from '@/lib/hooks/audio';
import {
    useBattleSceneChrome,
    useBattleSceneData,
} from '@/lib/hooks/battle/scene/useBattleScene';
import { battleKeys } from '@/lib/hooks/battles';
import type { BattleAudioCommand } from '@/types/audio';

export function useBattleAudioHost(): AudioHost {
    const {
        campaignId,
        battleId,
        battle,
        viewer: { isDM, readOnly },
    } = useBattleSceneData();

    const {
        toast: { show },
    } = useBattleSceneChrome();

    return useMemo(
        () => ({
            campaignId,
            isDM,
            readOnly,
            queryKey: battleKeys.audio(campaignId, battleId),
            seed: battle.audio,
            fetch: () => getBattleAudio(campaignId, battleId),
            send: (cmd: BattleAudioCommand) =>
                sendBattleAudio(campaignId, battleId, cmd),
            onFailure: show,
        }),
        [campaignId, battleId, isDM, readOnly, battle.audio, show]
    );
}
